import { getSharedEnvVars } from '../platforms/cloudflare/router.js';
import { DEBUG_ALLOWED_ENVS, DEBUG_HEADER_VALUE } from '../utils/debug-utils.js';

import { cloudflareWorkerWrapper } from './metrics/honeycomb/wrappers/module-wrapper.js';

/**
 * Default configuration for request/response header redaction in tracing
 * @type {Object}
 */
export const TRACE_DEFAULT_CONFIG = {
    redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key', 'x-firmly-auth', 'cf-access-client-secret', 'firmly_auth_token'],
    redactResponseHeaders: ['set-cookie'],
};

export default function wrapRequest(serviceName, version, entryPoint) {
    // TODO: Generalize how the metrics will be collected and reported among platforms.
    // For now, using cloudflare + honeycomb or pure cloudflare.
    const config = {
        ...TRACE_DEFAULT_CONFIG,
        serviceName,
        data: {
            version,
        },
    };

    const wrappedFetch = cloudflareWorkerWrapper(config, entryPoint);

    return {
        async fetch(request, env, ctx) {
            await getSharedEnvVars(env);

            const isDebugEnv = DEBUG_ALLOWED_ENVS.includes(String(env?.FIRMLY_ENV || '').toLowerCase());
            const debugHeader = request?.headers?.get?.('x-firmly-debug');
            const forceTrace = isDebugEnv && debugHeader === DEBUG_HEADER_VALUE;

            if ((env.HONEYCOMB_DATASET && env.HONEYCOMB_API_KEY) || forceTrace) {
                return wrappedFetch.fetch(request, env, ctx);
            }

            return entryPoint.fetch(request, env, ctx);
        },
    };
}
