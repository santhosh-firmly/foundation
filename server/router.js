/* eslint-disable no-console */
import { Router as IttyRouter } from 'itty-router';
import { ErrorRouteNotFound, ErrorUnexpected, ErrorNotExpectedForRoute } from '../errors.js';
import { getInstanceId } from '../platforms/cloudflare/common.js';
import { createContext, formatResponse } from '../platforms/cloudflare/router.js';
import { getLogger } from '../utils/log.js';
import { validateSchema } from '../schema/schema-validate.js';
import { postAlertToTeams } from '../alerts/teams.js';
import { isEmpty } from '../utils/dash.js';
import { DEVICE_COOKIE_NAME } from '../auth/device-auth.js';
import { BROWSER_WINDOW_COOKIE_NAME, getCookieValue } from '../clients/cookie-manager.js';
import { decodeJwt } from '../auth/jwt.js';
import { AlertTypes } from '../alerts/common.js';
import { wrapServiceBindings } from './metrics/otlp/wrappers.js';
import * as api from '@opentelemetry/api';
import { instrument } from '@firmly/otel-cf-workers';
import { otelConfig } from './metrics/otlp/otel-config.js';

const logger = getLogger('Router');

// Schema can be a function, for when the API has some optional fields. In this case
// this function that will be called will update the schema with the optional fields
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

                const bodySchema = typeof schema.body === 'function' ? await schema.body(context) : schema.body;

                req.body = validateSchema(bodySchema, body || {}, 'InvalidInputBody');
            }
        }
    }
}

function validateOutput(context, schema, value) {
    if (schema) {
        const { res } = context;
        if (value && schema.body) {
            res.body = validateSchema(schema.body, value, 'InvalidReturnValue', !!context.env?.VALIDATE_OUTPUT_SCHEMA);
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

function wrapConsole(context, env, logFunc) {
    const original = console[logFunc].bind(console);
    // save the original log function for logging without generating span logs
    globalThis.originalConsole = globalThis.originalConsole || {};
    globalThis.originalConsole[logFunc] = globalThis.originalConsole[logFunc] || console[logFunc].bind(console);
    return (...args) => {
        original(...args, {traceId: api.trace?.getActiveSpan()?.spanContext().traceId })
        context.logs.push(args);
    };
}

function addLogTracer(context, env) {
    console.log = wrapConsole(context, env, 'log');
    console.info = wrapConsole(context, env, 'info');
    console.debug = wrapConsole(context, env, 'debug');
    console.warn = wrapConsole(context, env, 'warn');
    console.error = wrapConsole(context, env, 'error');
}

function _isErrorExpectedForRoute(err, errorsList) {
    if (isEmpty(errorsList)) {
        return true;
    }

    return errorsList.some((e) => e?.error === err.error);
}

function generateTransactionalAnalytics(context) {
    let jwtRelated = [];
    if (context.authInfo?.deviceid) {
        jwtRelated = [
            `deviceid:ta:${context.authInfo.deviceid}`,
            `appid:ta:${context.authInfo.appid}`,
            `sub:ta:${context.authInfo.sub}`,
            `iss:ta:${context.authInfo.iss}`,
        ];
    } else {
        const existingAccessToken = getCookieValue(context, DEVICE_COOKIE_NAME);
        if (existingAccessToken) {
            const claims = decodeJwt(existingAccessToken);
            jwtRelated = [`deviceid:ta:${claims.deviceid}`, `appid:ta:${claims.appid}`, `sub:ta:${claims.sub}`, `iss:ta:${claims.iss}`];
        }
    }

    // Using orgiginal console here to avoid sending these metrics to honeycomb
    (globalThis.originalConsole || console).info(
        `cf:ta:${JSON.stringify(context.request?.cf)}`,
        `ua:ta:${context.request?.headers.get('user-agent')}`,
        `x-real-ip:ta:${context.request?.headers.get('x-real-ip')}`,
        `cf-connecting-ip:ta:${context.request?.headers.get('cf-connecting-ip')}`,
        `x-forwarded-for:ta:${context.request?.headers.get('x-forwarded-for')}`,
        ...jwtRelated,
        `fbwindow:ta:${getCookieValue(context, BROWSER_WINDOW_COOKIE_NAME)}`,
        'analytics',
    );

    if (context.request) {
        const secHeaders = [...context.request.headers.keys()]
            .filter((k) => k.startsWith('sec-'))
            .map((k) => `${k}:ta:${context.request.headers.get(k)}`);

        // Using orgiginal console here to avoid sending these metrics to honeycomb
        if (secHeaders.length > 0) {
            (globalThis.originalConsole || console).info(...secHeaders, 'analytics');
        }
    }
}

function processRequest(route, handler, appVersion, appName) {
    return async (request, env, ctx) => {
        const context = await createContext(request, env, ctx, appVersion);
        addLogTracer(context, env);
        logger.info('Started route', { route: route.name });

        context.route = route;
        context.appName = appName;
        context.appVersion = appVersion;
        context.postAlertToTeams = postAlertToTeams;

        api.trace?.getActiveSpan()?.updateName(route.name);
        api.trace?.getActiveSpan()?.setAttribute('path', route.path);
        api.trace?.getActiveSpan()?.setAttribute('instance_id', getInstanceId());
        api.trace?.getActiveSpan()?.setAttribute('method', context.req?.method);
        api.trace?.getActiveSpan()?.setAttribute('params', context.req?.params);
        try {
            // Process CORS strategy if there is one
            await route.corsStrategy?.process?.(context, route);

            // If there is an auth strategy, execute it before all other steps.
            await route?.auth?.(context);
            generateTransactionalAnalytics(context);
            // Vignesh: can this not be done in generateTransactionallAnalytics? or in route.auth?
            api.trace?.getActiveSpan()?.setAttribute('device_id', context.authInfo?.deviceid);
            api.trace?.getActiveSpan()?.setAttribute('partner', context.authInfo?.sub);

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
            // If it is not one of our wrapped exceptions, replace with the generic 500.
            // api.trace?.getActiveSpan()?.recordException(e);
            api.trace?.getActiveSpan()?.setStatus({code: api.SpanStatusCode.ERROR});
            if (!e.isFirmlyError?.()) {
                // Better debugging
                if (context.env?.FIRMLY_ENV === 'local') {
                    throw e;
                }

                context.res.body = ErrorUnexpected;
                context.res.status = ErrorUnexpected.code;
            } else {
                context.res.body = e;
                context.res.status = e.code;
                // api.trace?.getActiveSpan()?.recordException(e);
                api.trace?.getActiveSpan()?.setStatus({code: api.SpanStatusCode.ERROR});
                // if this error is not expected for this route, we need to alert and add it later in the errors that are possible for this route
                if (!_isErrorExpectedForRoute(e, route.expectedErrors)) {
                    const description =
                        `The error ${e.error} was not expected for this path: ${route.name}.` +
                        `Please add it to expectedErrors and also to firmly documentation.`;

                    const errToTeams = ErrorNotExpectedForRoute.extend({
                        description,
                    });

                    context.alert?.({
                        type: AlertTypes.UnexpectedErrorForRoute,
                        description,
                    });
                    context.ctx.waitUntil(() => postAlertToTeams(context, context.env?.TEAMS_URL, errToTeams));
                }
            }

            // context.res.body is always Firmly error at this point
            if (context.res.body.isFirmlyAlertableError?.() && context.res.status >= (context.env?.TEAMS_ALERT_MIN_CODE ?? 400)) {
                context.alert?.({
                    responseError: e,
                });
                context.ctx.waitUntil(() => postAlertToTeams(context, context.env?.TEAMS_URL, e));
            }
            api.trace?.getActiveSpan()?.setStatus({code: api.SpanStatusCode.ERROR});
            api.trace?.getActiveSpan()?.setAttributes({
                'error.code': context.res.body.code,
                'error.error': context.res.body.error,
                'error.description': context.res.body.description,
            })
            ctx.waitUntil(flushLogsToSpan(context));
            return formatResponse(context);
        } finally {
            ctx.waitUntil(flushLogsToSpan(context));
        }
    }
}

async function flushLogsToSpan(context) {
    if (context?.logs?.length > 0) {
        const tracer = api.trace.getTracer('logger')
        return tracer.startActiveSpan('Log Push', (span) => {
            span.setAttribute('logs', JSON.stringify(context?.logs));
            context.logs = [];
            span.end();
        });
    }
}

export default class Router {
    constructor(appName, appVersion) {
        this.router = IttyRouter();
        this.appName = appName;
        this.appVersion = appVersion;

        this.handler = instrument({
            fetch: async (request, env, ctx) => {
                return this.router.fetch(request, wrapServiceBindings(env), ctx)
            }
        }, otelConfig);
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
