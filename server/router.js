import { Router as IttyRouter } from 'itty-router';

import { AlertTypes } from '../alerts/common.js';
import { postAlertToTeams } from '../alerts/teams.js';
import { DEVICE_COOKIE_NAME } from '../auth/device-auth.js';
import { decodeJwt } from '../auth/jwt.js';
import { BROWSER_WINDOW_COOKIE_NAME, getCookieValue } from '../clients/cookie-manager.js';
import { ErrorRouteNotFound, ErrorUnexpected, ErrorNotExpectedForRoute } from '../errors.js';
import { getInstanceId } from '../platforms/cloudflare/common.js';
import { createContext, formatResponse } from '../platforms/cloudflare/router.js';
import { sanitizeRequestBody } from '../schema/schema-sanitize.js';
import { validateSchema } from '../schema/schema-validate.js';
import { isEmpty } from '../utils/dash.js';
import { getLogger, wrapConsole } from '../utils/log.js';

import { asyncWrapper } from './async.js';
import wrapRequest from './metrics.js';
import { contextStore } from './stores.js';

const logger = getLogger('Router');

async function validateRequestParams(schema, req) {
    if (schema.params) {
        req.params = validateSchema(schema.params, req.params, 'InvalidInputParams');
    }
}

async function validateRequestQuery(schema, req) {
    if (schema.query) {
        req.query = validateSchema(schema.query, req.query, 'InvalidInputQuery');
    }
}

async function validateRequestBody(schema, req, context) {
    if (schema.body) {
        const body = await req.getBody();

        req.body = body || {};
        sanitizeRequestBody(req);

        const bodySchema = typeof schema.body === 'function' ? await schema.body(context) : schema.body;
        req.body = validateSchema(bodySchema, req.body, 'InvalidInputBody');
    }
}

async function validateInput(context, schema) {
    if (!schema || !context.req) {
        return;
    }

    const { req } = context;
    await validateRequestParams(schema, req);
    await validateRequestQuery(schema, req);
    await validateRequestBody(schema, req, context);
}

async function validateOutput(context, schema, value) {
    if (schema) {
        const { res } = context;
        if (value && schema.body) {
            const bodySchema = typeof schema.body === 'function' ? await schema.body(context) : schema.body;
            res.body = validateSchema(bodySchema, value, 'InvalidReturnValue', !!context.env?.VALIDATE_OUTPUT_SCHEMA);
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

function _isErrorExpectedForRoute(err, errorsList) {
    if (isEmpty(errorsList)) {
        return true;
    }

    return errorsList.some((e) => e?.error === err.error);
}

function generateTransactionalAnalytics(context) {
    let jwtRelated = [];
    if (context.authInfo?.deviceid) {
        jwtRelated = [`deviceid:ta:${context.authInfo.deviceid}`, `appid:ta:${context.authInfo.appid}`, `sub:ta:${context.authInfo.sub}`, `iss:ta:${context.authInfo.iss}`];
    } else {
        const existingAccessToken = getCookieValue(context, DEVICE_COOKIE_NAME);
        if (existingAccessToken) {
            const claims = decodeJwt(existingAccessToken);
            jwtRelated = [
                `deviceid:ta:${String(claims?.deviceid || '')}`,
                `appid:ta:${String(claims?.appid || '')}`,
                `sub:ta:${String(claims?.sub || '')}`,
                `iss:ta:${String(claims?.iss || '')}`,
            ];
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
        const secHeaders = [...context.request.headers.keys()].filter((k) => k.startsWith('sec-')).map((k) => `${k}:ta:${context.request.headers.get(k)}`);

        // Using orgiginal console here to avoid sending these metrics to honeycomb
        if (secHeaders.length > 0) {
            (globalThis.originalConsole || console).info(...secHeaders, 'analytics');
        }
    }
}

const initializeContext = async (request, env, ctx, route, appVersion, appName) => {
    const context = await createContext(request, env, ctx, appVersion);
    context.route = route;
    context.appName = appName;
    context.appVersion = appVersion;
    context.postAlertToTeams = postAlertToTeams;

    // Set noTrace flag from route configuration
    // If noTrace is true, disable all tracing mechanisms
    if (route.noTrace) {
        context.noTrace = true;

        // Replace context.fetch with native fetch to prevent child span creation
        context.fetch = (...args) => fetch(...args);

        // Disable the tracer to prevent it from sending events to Honeycomb
        // The tracer still exists in the module-wrapper closure, so we need to disable it
        if (context.request?.tracer) {
            context.request.tracer.disable();
        }

        // Nullify context.tracer to prevent tracer method calls in router code
        context.tracer = null;
    }

    if (context.tracer) {
        context.tracer.setName(route.name);
        context.tracer.addData?.({
            route: route.path,
            instance: getInstanceId(),
            method: context.req?.method,
            params: context.req?.params,
        });
    }
    return context;
};

const executeRequest = async (context, route, handler) => {
    const cacheWrapper = route.cacheStrategy || ((c, supplier) => supplier());
    return await cacheWrapper(context, async () => {
        const returnValue = await handler(context);
        replySuccess(context, returnValue);
        await validateOutput(context, route.schema?.output, returnValue);
        return formatResponse(context);
    });
};

const handleRequestProcessing = async (context, route, handler) => {
    await route.corsStrategy?.process?.(context, route);
    await route?.auth?.(context);
    generateTransactionalAnalytics(context);
    context.tracer?.addData?.({
        device_id: context.authInfo?.deviceid,
        partner: context.authInfo?.sub,
        ...context.traceProperties,
    });
    await validateInput(context, route.schema?.input);

    return asyncWrapper(
        context,
        route,
        () => executeRequest(context, route, handler),
        (err) => handleError(context, err, route),
    );
};

const handleUnexpectedError = (context, e) => {
    context.tracer?.setError?.(e);

    if (context.env?.FIRMLY_ENV === 'local') {
        throw e;
    }
    context.res.body = ErrorUnexpected;
    context.res.status = ErrorUnexpected.code;
};

const handleExpectedError = async (context, e, route) => {
    context.res.body = e;
    context.res.status = e.code;

    if (!_isErrorExpectedForRoute(e, route.expectedErrors)) {
        const description = `The error ${e.error} was not expected for this path: ${route.name}.` + `Please add it to expectedErrors and also to firmly documentation.`;

        const errToTeams = ErrorNotExpectedForRoute.extend({ description });

        context.alert?.({
            type: AlertTypes.UnexpectedErrorForRoute,
            description,
        });
        context.ctx.waitUntil(() => postAlertToTeams(context, context.env?.TEAMS_URL, errToTeams));
    } else {
        // Check if there's a non-alertable version of this error in expectedErrors
        if (route.expectedErrors) {
            const expectedErrorEntry = route.expectedErrors.find((expectedErr) => expectedErr?.error === e.error);
            if (expectedErrorEntry && expectedErrorEntry.isFirmlyAlertableError() === false) {
                // Convert the error to non-alertable to match the expectedErrors configuration
                if (e.makeNonAlertable) {
                    const nonAlertableError = e.makeNonAlertable();
                    context.res.body = nonAlertableError;
                }
            }
        }
    }
};

const handleError = async (context, e, route) => {
    if (!e.isFirmlyError?.()) {
        handleUnexpectedError(context, e);
    } else {
        await handleExpectedError(context, e, route);
    }

    if (context.res.body.isFirmlyAlertableError?.() && context.res.status >= (context.env?.TEAMS_ALERT_MIN_CODE ?? 400)) {
        context.alert?.({
            responseError: e,
        });
        context.ctx.waitUntil(() => postAlertToTeams(context, context.env?.TEAMS_URL, e));
    }

    context.tracer?.addData?.({
        error: {
            code: context.res.body.code,
            error: context.res.body.error,
            description: context.res.body.description,
        },
    });

    return formatResponse(context);
};

function processRequest(route, handler, appVersion, appName) {
    return async (request, env, ctx) => {
        const context = await initializeContext(request, env, ctx, route, appVersion, appName);

        return contextStore.run(context, async () => {
            logger.info('processRequest', 'Started route', { routeName: route.name });
            wrapConsole();
            try {
                return await handleRequestProcessing(context, route, handler);
            } catch (e) {
                // Create a clean error object
                const cleanError =
                    e.isFirmlyError?.() ?
                        {
                            code: e.code,
                            error: e.error,
                            description: e.description,
                        }
                    :   e;
                logger.error('processRequest', JSON.stringify(cleanError, Object.getOwnPropertyNames(cleanError)));
                return await handleError(context, e, route);
            } finally {
                contextStore.exit(() => {});
            }
        });
    };
}

export default class Router {
    constructor(appName, appVersion) {
        this.router = IttyRouter();
        this.appName = appName;
        this.appVersion = appVersion;

        this.handler = wrapRequest(this.appName, this.appVersion, {
            fetch: async (request, env, ctx) => this.router.fetch(request, env, ctx),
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
