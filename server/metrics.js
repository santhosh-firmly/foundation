import { cloudflareWorkerWrapper } from './metrics/honeycomb/wrappers/module-wrapper.js';

export default function wrapRequest(serviceName, version, entryPoint) {
    // TODO: Generalize how the metrics will be collected and reported among platforms.
    // For now, using cloudflare + honeycomb or pure cloudflare.
    const config = {
        data: {
            version,
        },
        redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key', 'x-firmly-auth', 'cf-access-client-secret'],
        redactResponseHeaders: ['set-cookie'],
        serviceName,
    };

    const wrappedFetch = cloudflareWorkerWrapper(config, entryPoint);

    return {
        fetch(request, env, ctx) {
            if (env.HONEYCOMB_DATASET && env.HONEYCOMB_API_KEY) {
                return wrappedFetch.fetch(request, env, ctx);
            }

            return entryPoint.fetch(request, env, ctx);
        },
    };
}
