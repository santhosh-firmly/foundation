import { attachAlertFunction } from '../../alerts/index.js';
import { ErrorInvalidInputBody } from '../../errors.js';
import { filterObjectBy } from '../../utils/dash.js';
import { isDebugAllowedEnv, sendTraceParentToDebugger, DEBUG_HEADER_VALUE } from '../../utils/debug-utils.js';
import { extractTraceProperties } from '../../utils/trace-properties.js';

import { getInstanceId, incrementAndGetTotalRequests } from './common.js';

// Module-level flag to track if env vars have been fetched
const ENV_VARS_SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
let nextVarsSyncTimestamp = null;
let envLoaderEnvVars = null;

// Do not allow body for certain HTTP verbs.
// Reference: https://specs.openstack.org/openstack/api-wg/guidelines/http/methods.html
const METHODS_NOT_ALLOW_BODY = ['GET', 'DELETE', 'TRACE', 'OPTIONS', 'HEAD'];

export async function parseRequestBody(request) {
    if (METHODS_NOT_ALLOW_BODY.indexOf(request.method) === -1) {
        try {
            const { headers } = request;
            const contentLength = parseInt(headers.get('content-length'), 10) || 0;
            if (!contentLength) {
                return null;
            }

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

                return [...formData].reduce((body, [key, value]) => {
                    body[key] = value;
                    return body;
                }, {});
            }

            // Perhaps some other type of data was submitted in the form
            // like an image, or some other binary data.
            // TODO: Throw unsupported content type error.
            return await request.text();
        } catch (e) {
            throw ErrorInvalidInputBody;
        }
    }

    return null;
}

function createRequestHeadersProxy(request) {
    if (request.headers) {
        return new Proxy(
            {},
            {
                get: (_, headerName) => request.headers.get(headerName),
            },
        );
    }

    return null;
}

export async function getSharedEnvVars(env) {
    // If an envLoader is defined, use it to get the shared env vars.
    // The priority is always the env vars from the current service.
    if (env.envLoader) {
        // If already fetched, return env as-is (values already merged in previous call)
        if (!nextVarsSyncTimestamp || nextVarsSyncTimestamp < Date.now()) {
            envLoaderEnvVars = await env.envLoader.getEnvVars();
            nextVarsSyncTimestamp = Date.now() + ENV_VARS_SYNC_INTERVAL_MS;
        }

        // Merge enriched values into env itself so subsequent calls can use them
        // Use safe iteration to prevent Prototype Pollution and preserve service-specific priority
        if (envLoaderEnvVars) {
            for (const key of Object.keys(envLoaderEnvVars)) {
                if (key !== '__proto__' && !(key in env)) {
                    env[key] = envLoaderEnvVars[key];
                }
            }
        }
    }
    return env;
}

export async function createContext(request, env, ctx, appVersion) {
    const globalFetch = (...args) => fetch(...args);
    const rawHeaders = new Headers();

    // The params may be URLEncoded
    if (request?.params) {
        request.params = Object.entries(request.params).reduce((acc, [key, value]) => {
            acc[key] = decodeURIComponent(value);
            return acc;
        }, {});
    }

    // Extract trace properties from x-firmly-trace-properties header
    const traceProperties = extractTraceProperties(request);

    const context = {
        request,
        tracer: request?.tracer,
        fetch: request?.tracer?.fetch ? request.tracer.fetch.bind(request.tracer) : globalFetch,
        caches: request?.tracer?.caches ? request.tracer.caches : globalThis.caches,
        traceProperties,
        req:
            request ?
                {
                    method: request.method,
                    getBody: async () => parseRequestBody(request),
                    params: request.params || {},
                    query: request.query || {},
                    headers: createRequestHeadersProxy(request),
                }
            :   null,
        res: {
            rawHeaders,
            headers: new Proxy(rawHeaders, {
                get(target, prop) {
                    return typeof prop === 'symbol' ? target[prop] : target.get(prop);
                },
                set(target, prop, value) {
                    if (prop?.toLowerCase?.() === 'set-cookie') {
                        target.append('set-cookie', value);
                    } else {
                        target.set(prop, value);
                    }
                    return true;
                },
                deleteProperty(target, prop) {
                    target.delete(prop);
                    return true;
                },
            }),
        },
        env: await getSharedEnvVars(env),
        ctx,
        appVersion,
        storage: ctx?.storage,
    };

    // Add "alert" mixin
    attachAlertFunction(context);

    return context;
}

export async function formatResponse(context) {
    const { res, request } = context;
    let body;

    // Check if debug logs should be included in response (only in local/dev environments with magic string)
    const includeDebugLogs = isDebugAllowedEnv(context) && request?.headers?.get('x-firmly-debug') === DEBUG_HEADER_VALUE;

    for (const [headerKey, headerValue] of Object.entries(
        filterObjectBy({
            'x-firmly-instance': getInstanceId(),
            'x-firmly-count': incrementAndGetTotalRequests(),
            'x-firmly-version': context.appVersion,
            'x-firmly-cache': context.cacheResult,
            Vary: 'Accept-Encoding',
        }),
    )) {
        res.headers[headerKey] = headerValue;
    }

    if (res.body instanceof Response) {
        const response = res.body;
        Array.from(res.rawHeaders).forEach(([key, value]) => {
            response.headers.set(key, value);
        });

        return res.body;
    }

    if (res.body !== null && res.body !== undefined && !(res.body instanceof ReadableStream) && typeof res.body === 'object') {
        // If debug header is present, include logs and traces in response
        if (includeDebugLogs && context.tracer) {
            const logs = context.tracer.data?.logs || [];
            const traces = context.tracer.toHoneycombEvents ? context.tracer.toHoneycombEvents() : [];
            res.body = {
                ...res.body,
                _debug: {
                    logs,
                    traces,
                },
            };
        }
        body = JSON.stringify(res.body);
        res.headers['content-type'] = 'application/json;charset=UTF-8';
    } else {
        body = res.body;
    }

    const response = new Response(body, { status: res.status, headers: res.rawHeaders ?? res.headers });

    // Capture response data for debugging
    sendTraceParentToDebugger(context, request, response);

    return response;
}
