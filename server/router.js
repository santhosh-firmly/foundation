/* eslint-disable no-console */
/* eslint-disable no-restricted-syntax */
import { Router as IttyRouter } from 'itty-router';
import { create } from 'superstruct';
import { RouteNotFound, Unexpected } from '../errors.js';

let totalRequests = 0;

async function parseRequestBody(request) {
    try {
        const { headers } = request;
        const contentType = headers.get('content-type') || '';

        if (contentType.startsWith('application/json')) {
            return await request.json();
        }

        if (contentType.startsWith('application/text')) {
            return await request.text();
        }

        if (contentType.startsWith('text/html')) {
            return await request.text();
        }

        if (contentType.includes('form')) {
            const formData = await request.formData();
            /* eslint-disable no-param-reassign */
            return formData.entries().reduce((body, [key, value]) => {
                body[key] = value;
                return body;
            }, {});
            /* eslint-enable no-param-reassign */
        }

        // Perhaps some other type of data was submitted in the form
        // like an image, or some other binary data.
        // TODO: Throw unsupported content type error.
        return await request.text();
    } catch (e) {
        throw {
            code: 422,
            error: 'InvalidInputBody',
            description: 'The body is not processable',
        };
    }
}

async function createContext(request, env, ctx) {
    return {
        request,
        req: {
            body: await parseRequestBody(request),
            params: request.params || {},
            query: request.query || {},
            headers: Object.fromEntries(request.headers),
        },
        res: {
            headers: {},
        },
        env,
        ctx,
    };
}

async function formatResponse(context) {
    const { res } = context;
    let body;
    let headers;
    if (typeof res.body === 'object') {
        body = JSON.stringify(res.body);
        headers = {
            'content-type': 'application/json;charset=UTF-8',
            'x-firmly-count': totalRequests,
            ...res.headers,
        };
    } else {
        body = res.body;
        headers = res.headers;
    }

    return new Response(body, { status: res.status, headers });
}

function validateSchema(schema, value, errorType) {
    try {
        return create(value, schema);
    } catch (e) {
        throw {
            code: 400,
            error: errorType,
            description: e.message,
            details: e,
        };
    }
}

function validateInput(context, schema) {
    if (schema) {
        const { req } = context;
        if (req) {
            const { params, query, body } = req;
            if (schema.params) {
                req.params = validateSchema(schema.params, params, 'InvalidInputParams');
            }
            if (schema.query) {
                req.query = validateSchema(schema.query, query, 'InvalidInputQuery');
            }
            if (schema.body) {
                req.body = validateSchema(schema.body, body, 'InvalidInputBody');
            }
        }
    }
}

function validateOutputSchema(schema, value) {
    const [errors, validatedValue] = schema.validate(value);
    if (errors) {
        // error(scope, '_validateOutputSchema', {
        //     message: 'API response schema error',
        //     error: errorType,
        //     description: errorDescription,
        //     details: errors,
        // });
        // TODO: After cleaning all schema errors. Enable the following line.
        // throw Errors.Unexpected;
        return value;
    }

    return validatedValue;
}

function validateOutput(context, schema, returnValue) {
    if (schema) {
        const { res } = context;
        if (returnValue && schema.body) {
            res.body = validateOutputSchema(schema.body, returnValue, 'InvalidReturnValue');
        }
        if (res && !(res.status < 200 || res.status >= 300)) {
            const { body } = res;
            if (schema.body) {
                res.body = validateOutputSchema(schema.body, body, 'InvalidOutputBody');
            }
        }
    }
}

async function getFromCache(context, alwaysCache) {
    if (alwaysCache) {
        const cache = caches.default;
        const matchedResponse = await cache.match(context.request);
        if (matchedResponse) {
            const newResponse = new Response(matchedResponse.body, matchedResponse);
            newResponse.headers.set('x-firmly-cache', 'HIT');
            return newResponse;
        }

        context.res.headers['x-firmly-cache'] = 'MISS';
        context.res.headers['Cache-Control'] = `s-maxage=${alwaysCache}`;
    }

    return null;
}

async function saveToCache(context, alwaysCache, request, response) {
    if (alwaysCache) {
        const cache = caches.default;
        context.ctx.waitUntil(cache.put(request, response.clone()));
    }
}

function replySuccess(context, result, statusCode, headers = {}) {
    context.res = {
        body: result,
        status: statusCode || (result ? 200 : 204), // If the response has no body, reply with "204 - No Content"
        headers: { ...context.res.headers, ...headers },
    };
}

function processRequest(route, handler) {
    return async (request, env, ctx) => {
        totalRequests++;
        const context = await createContext(request, env, ctx);
        try {
            let response = await getFromCache(context, route.alwaysCache);
            if (!response) {
                await route?.auth?.(context);
                await validateInput(context, route.schema?.input);
                const returnValue = await handler(context);
                await replySuccess(context, returnValue);
                await validateOutput(context, route.schema?.output, returnValue);
                response = await formatResponse(context);
                await saveToCache(context, route.alwaysCache, context.request, response);
            }
            return response;
        } catch (e) {
            console.log(e);
            // If it is not one of our  wrapped  exceptions, replace with the generic 500.
            if (!(e.error && e.description && e.code)) {
                context.res = {
                    body: Unexpected,
                    status: Unexpected.code,
                };
            } else {
                context.res = {
                    body: e,
                    status: e.code,
                };
            }
            return formatResponse(context);
        }
    };
}

export default class Router {
    constructor() {
        this.router = IttyRouter();
    }

    registerRoutes(routes) {
        if (this.router.routes.length === 0) {
            for (const route of routes) {
                for (const method of route.methods) {
                    this.router[method](route.path, processRequest(route, route.handler));
                }
            }

            this.router.all('*', (context) => {
                context.res = {
                    status: 404,
                    body: RouteNotFound,
                };

                return formatResponse(context);
            });
        }
    }

    getRoutes() {
        return this.router.routes.slice(0, -1);
    }

    async handle(request, env, ctx) {
        try {
            return await this.router.handle(request, env, ctx);
        } catch (err) {
            let body;
            if (err instanceof Error) {
                body = JSON.stringify(err, Object.getOwnPropertyNames(err));
            } else {
                body = JSON.stringify(err);
            }
            return new Response(body, { status: err.code || 500, headers: { 'content-type': 'application/json;charset=UTF-8' } });
        }
    }
}
