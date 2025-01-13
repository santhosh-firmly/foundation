import { getLogger } from './log.js';

export function isDebugModeEnabled(context) {
    const debugEnvs = ['dev', 'qa', 'uat'];
    return debugEnvs.includes(context?.env?.FIRMLY_ENV) && context?.env?.DEBUG_STORE;
}

async function addRequestToDebugStore(context, data) {
    const id = await context.env.DEBUG_STORE.idFromName('firmly');
    const stub = await context.env.DEBUG_STORE.get(id);
    await stub.addRequest({ data });
}

export async function sendFetchToDebugger(context, method, url, headers, body, response) {
    if (isDebugModeEnabled(context)) {
        context.ctx.waitUntil(async () => {
            try {
                const debugSessionId = context.request.headers.get('x-firmly-debug-id') || context.tracer?.getTraceId();
                const requestData = {
                    timestamp: Date.now(),
                    method,
                    url,
                    // Intentional. Do not want to use multi-level tracing here.
                    headers: { ...headers, 'x-trace-id': context.tracer?.getTraceId(), 'x-parent-id': context.tracer?.getTraceId() },
                    body: body,
                };
                let responseBody = response.clone();
                if (response?.headers?.['Content-Type']?.includes('application/json')) {
                    responseBody = await responseBody.json();
                } else {
                    responseBody = await responseBody.text();
                }
                const responseData = {
                    timestamp: Date.now(),
                    status: response.status,
                    headers: Object.fromEntries(response.headers.entries()),
                    body: responseBody,
                };

                // Store request/response pair in Durable Object
                await addRequestToDebugStore(context, {
                    request_context: {
                        debug_session_id: debugSessionId,
                        headers: Object.fromEntries(headers.entries()),
                    },
                    request: requestData,
                    response: responseData,
                });
            } catch (e) {
                getLogger('DebugUtils').error('request', 'Error storing request/response pair in Durable Object', e);
            }
        });
    }
}

export async function sendTraceParentToDebugger(context, request, response) {
    return sendFetchToDebugger(context, request.method, request.url, request.headers, request.body, response);
}
