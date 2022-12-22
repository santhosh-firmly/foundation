/* eslint-disable no-console */
import { Router as IttyRouter } from 'itty-router';
import { create } from 'superstruct';
import cacheWrapper from './cache.js';
import { RouteNotFound, Unexpected } from '../errors.js';
import { createContext, formatResponse } from './cloudflare.js';

function validateSchema(schema, value, errorType, logOnly = false) {
    try {
        return create(value, schema);
    } catch (e) {
        if (!logOnly) {
            throw {
                code: 400,
                error: errorType,
                description: e.message,
                details: e,
            };
        }

        console.error('validateSchema', {
            message: 'API response schema error',
            error: errorType,
            description: e.description,
            details: e,
        });

        return value;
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

function validateOutput(context, schema, value) {
    if (schema) {
        const { res } = context;
        if (value && schema.body) {
            res.body = validateSchema(schema.body, value, 'InvalidReturnValue', true);
        }
    }
}

function replySuccess(context, result, statusCode, headers = {}) {
    context.res = {
        body: result,
        status: statusCode || (result ? 200 : 204), // If the response has no body, reply with "204 - No Content"
        headers: { ...context.res.headers, ...headers },
    };
}

function processRequest(route, handler, appVersion) {
    return async (request, env, ctx) => {
        const context = await createContext(request, env, ctx, appVersion);
        try {
            await route?.auth?.(context);
            const response = cacheWrapper(context, route.cacheTtl, async () => {
                await validateInput(context, route.schema?.input);
                const returnValue = await handler(context);
                await replySuccess(context, returnValue);
                await validateOutput(context, route.schema?.output, returnValue);
                return formatResponse(context);
            });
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
    constructor(appVersion) {
        this.router = IttyRouter();
        this.appVersion = appVersion;
    }

    registerRoutes(routes) {
        // Only register the routes once
        if (this.router.routes.length === 0) {
            for (const route of routes) {
                for (const method of route.methods) {
                    this.router[method](route.path, processRequest(route, route.handler, this.appVersion));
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
        return this.router.routes.slice(0, -1); // Do not return the catch all 404 route.
    }

    async handle(request, env, ctx) {
        try {
            return await this.router.handle(request, env, ctx);
        } catch (err) {
            let body;
            // TODO: Remove this in order to not expose the internal errors.
            if (err instanceof Error) {
                body = JSON.stringify(err, Object.getOwnPropertyNames(err));
            } else {
                body = JSON.stringify(err);
            }
            return new Response(body, { status: err.code || 500, headers: { 'content-type': 'application/json;charset=UTF-8' } });
        }
    }
}
