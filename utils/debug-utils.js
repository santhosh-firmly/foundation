import { getLogger } from './log.js';

/**
 * Adds a value to the normalized headers object, handling arrays for multiple values
 * @param {Object} normalized - The normalized headers object
 * @param {string} key - The header key
 * @param {string|string[]} value - The header value
 */
function addHeaderValue(normalized, key, value) {
    const lowerKey = key.toLowerCase();

    if (Array.isArray(value)) {
        normalized[lowerKey] = value;
        return;
    }

    if (normalized[lowerKey]) {
        normalized[lowerKey] = Array.isArray(normalized[lowerKey]) ? [...normalized[lowerKey], value] : [normalized[lowerKey], value];
        return;
    }

    normalized[lowerKey] = value;
}

/**
 * Processes headers from a Headers object
 * @param {Headers} headers - The Headers object
 * @returns {Object} Normalized headers object
 */
function processHeadersObject(headers) {
    const normalized = {};
    for (const [key, value] of headers.entries()) {
        addHeaderValue(normalized, key, value);
    }
    return normalized;
}

/**
 * Processes headers from a plain object
 * @param {Object} headers - Plain object containing headers
 * @returns {Object} Normalized headers object
 */
function processPlainObject(headers) {
    const normalized = {};
    for (const [key, value] of Object.entries(headers)) {
        addHeaderValue(normalized, key, value);
    }
    return normalized;
}

/**
 * Normalizes headers from either Headers object or plain object
 * Handles multiple values for any header by storing them in arrays
 * @param {Headers|Object} headers - Headers object or plain object
 * @returns {Object} Normalized headers object
 */
export function normalizeHeaders(headers) {
    if (!headers) return undefined;

    return headers instanceof Headers ? processHeadersObject(headers) : processPlainObject(headers);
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
