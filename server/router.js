/* eslint-disable no-console */
import { Router as IttyRouter } from 'itty-router/Router.js';
import { create } from 'superstruct';
import { FirmlyError, ErrorRouteNotFound, ErrorUnexpected } from '../errors.js';
import { getInstanceId } from '../platforms/cloudflare/common.js';
import { createContext, formatResponse } from '../platforms/cloudflare/router.js';
import { getLogger } from '../utils/log.js';
import wrapRequest from './metrics.js';
import { postAlertToTeams } from '../alerts/teams.js';

const logger = getLogger('Router');

function validateSchema(schema, value, errorType, logOnly = false) {
    try {
        return create(value, schema);
    } catch (e) {
        logger.error('validateSchema', {
            message: 'ALERT. API response schema error',
            error: errorType,
            description: e.description,
            details: e,
        });

        if (!logOnly) {
            throw new FirmlyError({
                code: 400,
                error: errorType,
                description: e.message,
            });
        }

        return value;
    }
}

async function validateInput(context, schema) {
    if (schema) {
        const { req } = context;
        if (req) {
            const { params, query } = req;
            if (schema.params) {
                req.params = validateSchema(schema.params, params, 'InvalidInputParams');
            }
            if (schema.query) {
                req.query = validateSchema(schema.query, query, 'InvalidInputQuery');
            }
            if (schema.body) {
                const body = await req.getBody();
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

function replySuccess(context, result, statusCode) {
    context.res = {
        ...context.res,
        body: result,
        status: statusCode || (result ? 200 : 204), // If the response has no body, reply with "204 - No Content"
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

function processRequest(route, handler, appVersion, appName) {
    return async (request, env, ctx) => {
        const context = await createContext(request, env, ctx, appVersion);
        if (context.tracer) {
            context.tracer.setName(route.name);

            // Replace log functions and send them using the tracer.
            addLogTracer(context);

            context.tracer.addData?.({
                route: route.path,
                instance: getInstanceId(),
                method: context.req?.method,
                params: context.req?.params,
            });
        }
        try {
            // Process CORS strategy if there is one
            await route.corsStrategy?.process?.(context, route);

            // If there is an auth strategy, execute it before all other steps.
            await route?.auth?.(context);
            context.tracer?.addData?.({
                device_id: context.authInfo?.deviceid,
                partner: context.authInfo?.sub,
            });

            // If there is a specific cache strategy, use it. Otherwise a defaultwise a default dummy wrapper will be used.
            const cacheWrapper = route.cacheStrategy || ((c, supplier) => supplier());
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
            if (!e.constructor?.name?.startsWith?.('FirmlyError')) {
                context.tracer?.setError?.(e);

                // Better debugging
                if (context.env?.FIRMLY_ENV === 'local') {
                    throw e;
                }

                context.res.body = ErrorUnexpected;
                context.res.status = ErrorUnexpected.code;

                await postAlertToTeams(context, request, e, route.name, appName, appVersion);
            } else {
                context.res.body = e;
                context.res.status = e.code;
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

        this.handler = wrapRequest(this.appName, this.appVersion, {
            fetch: async (request, env, ctx) => this.router.handle(request, env, ctx),
        });
    }

    registerRoutes(routes) {
        // Only register the routes once
        if (this.router.routes.length === 0) {
            // Special route to return information about the current service version
            const routesToRegister = [
                {
                    name: 'get-version',
                    methods: ['GET'],
                    path: '*/_info',
                    handler: () => ({
                        name: this.appName,
                        version: this.appVersion,
                    }),
                },
            ].concat(routes);

            for (const route of routesToRegister) {
                for (const method of route.methods) {
                    route.corsStrategy?.register?.(this.router, route);
                    const paths = route.paths || [route.path];
                    for (const path of paths) {
                        this.router[method](path, processRequest(route, route.handler, this.appVersion, this.appName));
                    }
                }
            }

            this.router.all('*', (context) => {
                context.res = {
                    status: 404,
                    body: ErrorRouteNotFound,

                    // 404 Response can be received by anyone, hence adding permissive CORS headers
                    headers: {
                        'Access-Control-Allow-Origin': '*',
                        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
                        'Access-Control-Allow-Headers': '*',
                    },
                };

                return formatResponse(context);
            });
        }
    }
}
