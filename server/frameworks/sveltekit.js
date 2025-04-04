import { RequestTracer } from '../metrics/honeycomb/request-tracer.js';
import { wrapCtx, wrapEnv } from '../metrics/honeycomb/wrappers/module-wrapper.js';

/**
 * Default configuration for request/response header redaction in tracing
 * @type {Object}
 */
const TRACE_DEFAULT_CONFIG = {
    redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key', 'x-firmly-auth'],
    redactResponseHeaders: ['set-cookie'],
};

/**
 * Handles metrics collection and tracing for requests using Honeycomb
 * @param {Object} params - The handler parameters
 * @param {Object} params.event - The request event object
 * @param {Object} params.resolve - The resolve function to handle the request
 * @param {Object} [config={}] - Optional configuration object
 * @param {string} [config.serviceName] - Name of the service
 * @param {string} [config.version] - Version of the service
 * @returns {Promise<Response>} The response object
 */
export async function handleMetrics({ event, resolve }, config = {}) {
    if (!event.platform.env.HONEYCOMB_API_KEY || !event.platform.env.HONEYCOMB_DATASET) {
        return resolve(event);
    }

    const { request, platform, route } = event;
    const { serviceName, version } = config;

    const tracerConfig = {
        ...TRACE_DEFAULT_CONFIG,
        serviceName,
        data: { version },
        apiKey: platform.env.HONEYCOMB_API_KEY,
        dataset: platform.env.HONEYCOMB_DATASET,
    };

    const tracer = new RequestTracer(request, tracerConfig, route?.id);

    request.tracer = tracer;
    event.platform = {
        env: wrapEnv(tracer, platform.env),
        context: wrapCtx(tracer, platform.context),
    };

    try {
        const response = await resolve(event);
        tracer.finish(response);
        return response;
    } catch (err) {
        tracer.finish(undefined, err);
        throw err;
    } finally {
        // NOTE: This waitUntil is not wrapped.
        platform.context.waitUntil(tracer.executeWaitUntil(platform.env));
    }
}
