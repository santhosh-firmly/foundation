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

// Environments where debug features are allowed (local and dev only)
export const DEBUG_ALLOWED_ENVS = ['local', 'dev'];

// Magic string for x-firmly-debug header (obscurity layer)
export const DEBUG_HEADER_VALUE = 'f1rmly-dbg-2024';

/**
 * Check if the current environment allows debug features
 * @param {object} context - Request context with env
 * @returns {boolean}
 */
export function isDebugAllowedEnv(context) {
    return DEBUG_ALLOWED_ENVS.includes(context?.env?.FIRMLY_ENV?.toLowerCase());
}

export function isDebugModeEnabled(context) {
    return !!(isDebugAllowedEnv(context) && context?.env?.DEBUG_STORE);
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

/**
 * Sends RPC call information to the debugger when debug mode is enabled
 *
 * Records method calls, arguments, results, and timing information for Durable Object RPC calls
 * to help with debugging. This function is integrated with the instrumentAndExecute flow to
 * provide consistent debugging across all RPC operations.
 *
 * @param {Object} context - The execution context with tracer and environment
 * @param {string} bindingName - The binding name of the durable object (usually serviceName)
 * @param {Object} id - The ID of the target durable object
 * @param {string} method - The method name being called
 * @param {Object} args - Arguments passed to the method
 * @param {Object} result - Result from the method (or error if the call failed)
 * @param {number} duration - Duration of the call in milliseconds
 */
export function sendRpcToDebugger(context, bindingName, id, method, args, result, duration) {
    if (!isDebugModeEnabled(context)) {
        return; // Skip if debug mode is not enabled
    }

    context.ctx.waitUntil(async () => {
        try {
            // Get trace ID from context
            const debugSessionId = context.request?.headers?.get('x-firmly-debug-id') || context.tracer?.getTraceId();

            // Prepare sanitized args (to avoid circular references)
            let sanitizedArgs;
            try {
                sanitizedArgs = JSON.stringify(args);
            } catch (e) {
                sanitizedArgs = JSON.stringify({ error: 'Cannot serialize arguments' });
            }

            // Prepare sanitized result
            let sanitizedResult;
            try {
                sanitizedResult = JSON.stringify(result);
            } catch (e) {
                sanitizedResult = JSON.stringify({ error: 'Cannot serialize result' });
            }

            // Format data similarly to fetch calls for consistency
            const requestData = {
                timestamp: Date.now() - duration, // Start time
                method: 'RPC',
                url: `durableobject://${bindingName}/${id}/${method}`,
                headers: {
                    'x-trace-id': context.tracer?.getTraceId(),
                    'x-parent-id': context.tracer?.getTraceId(),
                    'content-type': 'application/json',
                    'x-binding-name': bindingName,
                    'x-do-id': id ? String(id) : undefined,
                },
                body: sanitizedArgs,
            };

            const responseData = {
                timestamp: Date.now(),
                status: result instanceof Error ? 500 : 200,
                headers: {
                    'content-type': 'application/json',
                    'x-rpc-duration-ms': duration.toString(),
                },
                body: sanitizedResult,
            };

            // Use addRequestToDebugger helper
            await addRequestToDebugStore(context, {
                request_context: {
                    debug_session_id: debugSessionId,
                    headers: {},
                    is_rpc_call: true,
                },
                request: requestData,
                response: responseData,
            });
        } catch (e) {
            getLogger('DebugUtils').error('rpcRequest', 'Error storing RPC call in Durable Object', e instanceof Error ? JSON.stringify(e, Object.getOwnPropertyNames(e)) : e);
        }
    });
}
