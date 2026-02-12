import { RequestTracer } from '../metrics/honeycomb/request-tracer.js';
import { wrapCtx, wrapEnv } from '../metrics/honeycomb/wrappers/module-wrapper.js';
import { TRACE_DEFAULT_CONFIG } from '../metrics.js';

/**
 * Creates a SvelteKit handle function for metrics collection and tracing using Honeycomb.
 * Use with sequence(): sequence(handleMetrics({ serviceName, version }), otherHandle)
 *
 * @param {Object} [config={}] - Configuration object
 * @param {string} [config.serviceName] - Name of the service
 * @param {string} [config.version] - Version of the service
 * @returns {Function} A SvelteKit handle function
 */
export function handleMetrics(config = {}) {
    const { serviceName, version } = config;

    return async function handle({ event, resolve }) {
        if (!event.platform?.context || !event.platform.env?.HONEYCOMB_API_KEY || !event.platform.env?.HONEYCOMB_DATASET) {
            return resolve(event);
        }

        const { request, platform, route } = event;

        const tracerConfig = {
            ...TRACE_DEFAULT_CONFIG,
            serviceName,
            data: { version },
            apiKey: platform.env.HONEYCOMB_API_KEY,
            dataset: platform.env.HONEYCOMB_DATASET,
            environment: platform.env.FIRMLY_ENV,
        };

        const tracer = new RequestTracer(request, tracerConfig, route?.id);

        request.tracer = tracer;
        event.platform = {
            env: wrapEnv(tracer, platform.env),
            context: wrapCtx(tracer, platform.context),
        };

        try {
            const response = await resolve(event);
            await tracer.finish(response);
            return response;
        } catch (err) {
            await tracer.finish(undefined, err);
            throw err;
        } finally {
            // NOTE: This waitUntil is not wrapped.
            platform.context.waitUntil(tracer.executeWaitUntil(platform.env));
        }
    };
}
