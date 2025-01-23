import { getLogger } from './log.js';

/**
 * Normalizes headers from either Headers object or plain object
 * Handles multiple values for any header by storing them in arrays
 * @param {Headers|Object} headers - Headers object or plain object
 * @returns {Object} Normalized headers object
 */
export function normalizeHeaders(headers) {
    // Early return if no headers
    if (!headers) return undefined;

    const normalized = {};

    // Handle Headers object
    if (headers instanceof Headers) {
        for (const [key, value] of headers.entries()) {
            const lowerKey = key.toLowerCase();
            if (normalized[lowerKey]) {
                normalized[lowerKey] = Array.isArray(normalized[lowerKey]) ? [...normalized[lowerKey], value] : [normalized[lowerKey], value];
            } else {
                normalized[lowerKey] = value;
            }
        }
        return normalized;
    }

    // Handle plain object
    for (const [key, value] of Object.entries(headers)) {
        const lowerKey = key.toLowerCase();
        if (Array.isArray(value)) {
            normalized[lowerKey] = value;
        } else if (normalized[lowerKey]) {
            normalized[lowerKey] = Array.isArray(normalized[lowerKey]) ? [...normalized[lowerKey], value] : [normalized[lowerKey], value];
        } else {
            normalized[lowerKey] = value;
        }
    }

    return normalized;
}

export function isDebugModeEnabled(context) {
    const debugEnvs = ['dev', 'qa', 'uat'];
    return !!(debugEnvs.includes(context?.env?.FIRMLY_ENV) && context?.env?.DEBUG_STORE);
}

async function addRequestToDebugStore(context, data) {
    const id = await context.env.DEBUG_STORE.idFromName('firmly');
    const stub = await context.env.DEBUG_STORE.get(id);
    await stub.addRequest({ data });
}

function getRequestData(method, url, normalizedHeaders, context, body, isParentRequest = false) {
    const requestData = {
        timestamp: Date.now(),
        method,
        url,
        // Intentional. Do not want to use multi-level tracing here.
        headers: { ...normalizedHeaders, 'x-trace-id': context.tracer?.getTraceId() },
        body: typeof body === 'string' ? body : JSON.stringify(body),
    };

    if (!isParentRequest) {
        requestData.headers['x-parent-id'] = context.tracer?.getTraceId();
    }

    return requestData;
}

async function getResponseData(response) {
    const responseData = {
        timestamp: Date.now(),
        status: response.status,
        headers: normalizeHeaders(response.headers),
        body: await response.clone().text(),
    };
    return responseData;
}

export function sendFetchToDebugger(context, method, url, headers, body, response, isParentRequest = false) {
    if (isDebugModeEnabled(context)) {
        context.ctx.waitUntil(async () => {
            try {
                const debugSessionId = context.request.headers.get('x-firmly-debug-id') || context.tracer?.getTraceId();
                const normalizedHeaders = normalizeHeaders(headers);
                const requestData = getRequestData(method, url, normalizedHeaders, context, body, isParentRequest);
                const responseData = await getResponseData(response);

                // Store request/response pair in Durable Object
                await addRequestToDebugStore(context, {
                    request_context: {
                        debug_session_id: debugSessionId,
                        headers: normalizedHeaders,
                    },
                    request: requestData,
                    response: responseData,
                });
            } catch (e) {
                getLogger('DebugUtils').error(
                    'request',
                    'Error storing request/response pair in Durable Object',
                    e instanceof Error ? JSON.stringify(e, Object.getOwnPropertyNames(e)) : e,
                );
            }
        });
    }
}

export async function sendTraceParentToDebugger(context, request, response) {
    return sendFetchToDebugger(context, request.method, request.url, request.headers, request.body, response, true);
}
