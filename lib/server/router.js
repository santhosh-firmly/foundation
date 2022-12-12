/* eslint-disable no-console */
/* eslint-disable no-restricted-syntax */
import { Router as IttyRouter } from 'itty-router';
import BaseObject from '../base-object.js';
import AuthChecker from '../auth/auth-checker.js';
import { Unexpected } from '../errors.js';
import Metrics from '../utils/metrics.js';

const scope = 'Router';

export default class Router extends BaseObject {
    constructor(config, env, context) {
        super(config, env, context);
        this.router = IttyRouter();

        // For CloudFlare, we need to assemble the "process" Node.js structure
        globalThis.process = globalThis.process || { env: {} };
        Object.assign(process.env, this.env);
    }

    async _parseRequestBody(request) {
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

    _formatResponse() {
        const { res } = this.context;
        let body;
        let headers;
        if (typeof res.body === 'object') {
            body = JSON.stringify(res.body);
            headers = { 'content-type': 'application/json;charset=UTF-8', ...res.headers };
        } else {
            body = res.body;
            headers = res.headers;
        }

        return new Response(body, { status: res.status, headers });
    }

    async _createContext(request) {
        return {
            req: {
                body: await this._parseRequestBody(request),
                params: request.params || {},
                query: request.query || {},
            },
            res: {},
            headers: Object.fromEntries(request.headers),
            debug: console.log,
            info: console.log,
            warn: console.log,
            error: console.error,
        };
    }

    async _authCheck(route) {
        // This can be made extensible later
        if (route.auth && route.auth[0]) {
            // Only supporting one single auth methods right now.
            // Will extend to support failover and others later.
            await AuthChecker.auth(route.auth[0], this.context);
        }
    }

    _validateSchema(schema, value, errorType, errorDescription = errorType) {
        const [errors, validatedOutput] = schema.validate(value);
        if (errors) {
            throw {
                code: 400,
                error: errorType,
                description: errorDescription,
                details: errors,
            };
        }
        return validatedOutput;
    }

    _validateOutputSchema(schema, value, errorType, errorDescription = errorType) {
        const [errors, validatedValue] = schema.validate(value);
        if (errors) {
            this.error(scope, '_validateOutputSchema', {
                message: 'API response schema error',
                error: errorType,
                description: errorDescription,
                details: errors,
            });
            // TODO: After cleaning all schema errors. Enable the following line.
            // throw Errors.Unexpected;
            return value;
        }

        return validatedValue;
    }

    _validateInput(route) {
        if (route.schema?.input) {
            const { req } = this.context;
            const schema = route.schema.input;
            if (req) {
                const { params, query, body } = req;
                if (schema.params) {
                    req.params = this._validateSchema(schema.params, params, 'InvalidInputParams');
                }
                if (schema.query) {
                    req.query = this._validateSchema(schema.query, query, 'InvalidInputQuery');
                }
                if (schema.body) {
                    req.body = this._validateSchema(schema.body, body, 'InvalidInputBody');
                }
            }
        }
    }

    _validateOutput(route, returnValue) {
        if (route.schema?.output) {
            const { res } = this.context;
            const schema = route.schema.output;
            if (returnValue && schema.body) {
                res.body = this._validateOutputSchema(schema.body, returnValue, 'InvalidReturnValue');
            }
            if (res && !(res.status < 200 || res.status >= 300)) {
                const { body } = res;
                if (schema.body) {
                    res.body = this._validateOutputSchema(schema.body, body, 'InvalidOutputBody');
                }
            }
        }
    }

    async _preHooks(route) {
        await this._authCheck(route);
        this._validateInput(route);
    }

    _postHooks(route, returnValue) {
        this._validateOutput(route, returnValue);
    }

    async _getFromCache(cacheStrategy, request) {
        if (cacheStrategy === 'always') {
            const cache = caches.default;
            return cache.match(request);
        }

        return undefined;
    }

    async _saveToCache(cacheStrategy, request, response) {
        if (cacheStrategy === 'always') {
            const cache = caches.default;
            this.context.waitUntil(cache.put(request, response));
        }
    }

    registerRoutes(routes) {
        const me = this;
        // eslint-disable no-restricted-syntax
        for (const route of routes) {
            for (const verb of route.methods) {
                const method = verb.toLowerCase();
                me.router[method](route.path, async (request, env, context) =>
                    Metrics.getInstance().wrapIncomingHttpRequest(context, async () => {
                        try {
                            let response = await me._getFromCache(route.cache, request);
                            if (!response) {
                                me.context = await me._createContext(request);
                                await me._preHooks(route);
                                const returnValue = await route.handler(me.context.req.body);
                                me._replySuccess(returnValue);
                                me._postHooks(route, returnValue);
                                response = me._formatResponse();
                                me._saveToCache(route.cache, request, response);
                            }
                            return response;
                        } catch (e) {
                            // If it is not one of our  wrapped  exceptions, replace with the generic 500.
                            if (!(e.error && e.description && e.code)) {
                                me.error(scope, 'registerRoutes', e.toString());
                                // eslint-disable-next-line no-ex-assign
                                e = Unexpected;
                            }
                            if (this.context?.res) {
                                this.context.res = {
                                    body: e,
                                    status: e.code,
                                };
                            } else {
                                throw e;
                            }

                            return me._formatResponse();
                        }
                    }),
                );
            }
        }
        // eslint-enable no-restricted-syntax

        this.router.all('*', (request, env, context) => {
            context.res = {
                status: 404,
                body: {
                    code: 404,
                    error: 'NotFound',
                    description: 'This route was not found in this server.',
                },
            };
        });
    }

    _replySuccess(result, statusCode, headers = {}) {
        this.context.res = {
            body: result,
            status: statusCode || (result ? 200 : 204), // If the response has no body, reply with "204 - No Content"
            headers: { ...this.context.res.headers, ...headers, 'Content-Type': 'application/json' },
        };
    }

    async handle(request) {
        try {
            return await this.router.handle(request, this.env, this.context);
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
