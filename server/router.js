/* eslint-disable no-console */
import { Router as IttyRouter } from 'itty-router';
import { create } from 'superstruct';
import { RouteNotFound, Unexpected } from '../errors.js';
import { getInstanceId } from '../platforms/cloudflare/common.js';
import { createContext, formatResponse } from '../platforms/cloudflare/router.js';
import { getLogger } from '../utils/log.js';
import wrapRequest from './metrics.js';

const logger = getLogger('Router');

function validateSchema(schema, value, errorType, logOnly = false) {
    try {
        return create(value, schema);
    } catch (e) {
        logger.error('validateSchema', {
            message: 'API response schema error',
            error: errorType,
            description: e.description,
            details: e,
        });

        if (!logOnly) {
            throw {
                code: 400,
                error: errorType,
                description: e.message,
            };
        }

        return value;
    }
}

async function validateInput(context, schema) {
    if (schema) {
        const { req } = context;
        if (req) {
            const { params, query } = req;
            const body = await req.getBody();
            if (schema.params) {
                req.params = validateSchema(schema.params, params, 'InvalidInputParams');
            }
            if (schema.query) {
                req.query = validateSchema(schema.query, query, 'InvalidInputQuery');
            }
            if (schema.body) {
                req.body = validateSchema(schema.body, body || {}, 'InvalidInputBody');
            }
        }
    }
}

function validateOutput(context, schema, value) {
    if (schema) {
        const { res } = context;
        if (value && schema.body) {
            res.body = validateSchema(schema.body, value, 'InvalidReturnValue', !context.env?.VALIDATE_OUTPUT_SCHEMA);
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

function wrapConsole(context, logFunc) {
    const original = console[logFunc];
    return (...args) => {
        original(...args);
        context.tracer.log(args);
    };
}

function addLogTracer(context) {
    if (context.tracer?.log) {
        console.log = wrapConsole(context, 'log');
        console.info = wrapConsole(context, 'info');
        console.debug = wrapConsole(context, 'debug');
        console.warn = wrapConsole(context, 'warn');
        console.error = wrapConsole(context, 'error');
    }
}

function addFetch(context) {
    context.fetch = context.tracer?.fetch ? context.tracer.fetch.bind(context.tracer) : fetch;
}

function processRequest(route, handler, appVersion) {
    return async (request, env, ctx) => {
        const context = await createContext(request, env, ctx, appVersion);
        addFetch(context);
        if (context.tracer) {
            // Replace log functions and send them using the tracer.
            addLogTracer(context);

            context.tracer.addData?.({
                name: route.name,
                route: route.path,
                instance: getInstanceId(),
                method: context.req?.method,
            });
        }
        try {
            // If there is an auth strategy, execute it before all other steps.
            await route?.auth?.(context);
            context.tracer?.addData?.({
                device_id: context.authInfo?.deviceid,
                partner: context.authInfo?.partner,
            });

            // If there is a specific cache strategy, use it. Otherwise a defaultwise a default dummy wrapper will be used.
            const cacheWrapper = route?.cacheStrategy || ((c, supplier) => supplier());
            return await cacheWrapper(context, async () => {
                await validateInput(context, route.schema?.input);
                const returnValue = await handler(context);
                replySuccess(context, returnValue);
                validateOutput(context, route.schema?.output, returnValue);
                return formatResponse(context);
            });
        } catch (e) {
            logger.error('processRequest', JSON.stringify(e, Object.getOwnPropertyNames(e)));
            // If it is not one of our  wrapped  exceptions, replace with the generic 500.
            if (!(e.error && e.description && e.code)) {
                // TODO: If local environment just throw here for better debugging
                // throw e;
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
    constructor(appName, appVersion) {
        this.router = IttyRouter();
        this.appName = appName;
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

            // Enable CORS for all routes temporarily
            this.router.options('*', (context) => {
                context.res = {
                    status: 204,
                    body: '',
                    headers: {
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Methods': 'POST, GET, HEAD, OPTIONS, DELETE, PUT',
                        'Access-Control-Allow-Headers': 'origin, x-requested-with, x-firmly-authorization, authorization, content-type',
                    },
                };

                return formatResponse(context);
            });

            this.router.all('*', (context) => {
                context.res = {
                    status: 404,
                    body: RouteNotFound,
                };

                return formatResponse(context);
            });
        }
    }

    handler = wrapRequest(this.appName, this.appVersion, {
        fetch: async (request, env, ctx) => this.router.handle(request, env, ctx),
    });
}
