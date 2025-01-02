import { attachAlertFunction } from '../../alerts/index.js';
import { ErrorInvalidInputBody } from '../../errors.js';
import { filterObjectBy } from '../../utils/dash.js';
import { getInstanceId, incrementAndGetTotalRequests } from './common.js';
import { isDebugModeEnabled } from '../../utils/debug-utils.js';
import { getLogger } from '../../utils/log.js';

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
                /* eslint-disable no-param-reassign */
                return [...formData].reduce((body, [key, value]) => {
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

    const context = {
        request,
        tracer: request?.tracer,
        fetch: request?.tracer?.fetch ? request.tracer.fetch.bind(request.tracer) : globalFetch,
        caches: request?.tracer?.caches ? request.tracer.caches : globalThis.caches,
        req: request ?
            {
                method: request.method,
                getBody: async () => parseRequestBody(request),
                params: request.params || {},
                query: request.query || {},
                headers: createRequestHeadersProxy(request),
            } :
            null,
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
        env,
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
        return res.body;
    }

    if (res.body !== null && res.body !== undefined && !(res.body instanceof ReadableStream) && typeof res.body === 'object') {
        body = JSON.stringify(res.body);
        res.headers['content-type'] = 'application/json;charset=UTF-8';
    } else {
        body = res.body;
    }
    // Capture response data for debugging
    if (isDebugModeEnabled(context)) {
        context.ctx.waitUntil(async () => {
            try {
                const debugSessionId = context.request.headers.get('x-firmly-debug-id') || context.tracer?.getTraceId();
                const requestData = {
                    timestamp: context.tracer?.eventMeta?.timestamp,
                    method: request.method,
                    url: request.url,
                    headers: { ...Object.fromEntries(request.headers.entries()), 'x-trace-id': context.tracer?.getTraceId() },
                    body: context.req.body,
                };
                const responseData = {
                    timestamp: Date.now(),
                    status: res.status,
                    headers: Object.fromEntries(res.rawHeaders.entries()),
                    body: JSON.stringify(res.body),
                };

                // Store request/response pair in Durable Object
                const id = await context.env.DEBUG_STORE.idFromName('firmly');
                const stub = await context.env.DEBUG_STORE.get(id);
                await stub.addRequest({
                    data: {
                        request_context: {
                            debug_session_id: debugSessionId,
                            headers: Object.fromEntries(context.request.headers.entries()),
                        },
                        request: requestData,
                        response: responseData,
                    },
                });
            } catch (e) {
                getLogger('Router').error('formatResponse', 'Error storing request/response pair in Durable Object', e);
            }
        });
    }

    return new Response(body, { status: res.status, headers: res.rawHeaders ?? res.headers });
}
