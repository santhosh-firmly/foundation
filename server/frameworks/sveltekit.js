import { RequestTracer } from '../metrics/honeycomb/request-tracer';
import { wrapCtx, wrapEnv } from '../metrics/honeycomb/wrappers/module-wrapper.js';

const TRACE_DEFAULT_CONFIG = {
    redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key', 'x-firmly-auth'],
    redactResponseHeaders: ['set-cookie'],
};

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
        env: wrapEnv(tracer, env),
        context: wrapCtx(tracer, ctx),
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
        ctx.waitUntil(tracer.executeWaitUntil(env));
    }
}
