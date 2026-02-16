import { DEBUG_ALLOWED_ENVS, DEBUG_HEADER_VALUE } from '../../../../utils/debug-utils.js';
import { CronTracer } from '../cron-tracer.js';
import { RequestTracer } from '../request-tracer.js';
import { encryptAndPushToR2 } from '../r2-debug.js';

import { wrapCaches } from './caches-wrapper.js';
import { wrapD1 } from './d1-wrapper.js';
import { wrapDurableObject } from './durable-objects-wrapper.js';
import { wrapFetcher } from './fetcher-wrapper.js';
import { wrapKV } from './kv-wrapper.js';
import { wrapR2 } from './r2-wrapper.js'; // Ensure consistent casing
import { DEBUG_ALLOWED_ENVS, DEBUG_HEADER_VALUE } from '../../../../utils/debug-utils.js';

function isR2LoggingUntilValid(until) {
    if (until == null || until === '') return false;
    const t = new Date(until).getTime();
    return !Number.isNaN(t) && Date.now() <= t;
}

/**
 * Decide whether to push this request's trace to R2. Two independent modes (from store_info):
 * 1. All-traffic (initial days): push every request when r2_all_traffic_logging_until is valid (date not past), even if no external call failed.
 * 2. Error logging: when r2_error_logging_enabled is true and any external call failed, push the full flow (all calls, success + failure).
 * In both cases we push the entire buffer: incoming request + all external calls + final response.
 */
function shouldPushR2Trace(tracer) {
    if (!tracer?.debugBuffer || !Array.isArray(tracer.debugBuffer) || tracer.debugBuffer.length === 0) {
        return false;
    }
    const cfg = tracer.r2Config;
    if (!cfg) return false;
    const errorEnabled = cfg.errorLoggingEnabled === true;
    const allTrafficValid = isR2LoggingUntilValid(cfg.allTrafficLoggingUntil);
    if (tracer.r2CaptureNeeded && errorEnabled) return true;
    if (allTrafficValid) return true;
    return false;
}

function scheduleR2Push(tracer, env, error) {
    if (!shouldPushR2Trace(tracer)) return;
    if (tracer.r2PushScheduled) return;
    tracer.r2PushScheduled = true;
    const traceId = tracer.getTraceId();
    const route = tracer.request?.url ? new URL(tracer.request.url).pathname : '';
    const merchantId = tracer.data?.domain ?? 'unknown';
    const errorSummary = error
        ? { message: error?.message ?? String(error), name: error?.name }
        : undefined;
    const envelope = {
        traceId,
        env: env.FIRMLY_ENV,
        route,
        merchantId,
        errorSummary,
        entries: [...tracer.debugBuffer],
    };
    tracer.addTask(() => encryptAndPushToR2(env, envelope));
}

const instanceOf = (name) => (e) => e.constructor?.name?.toLowerCase() === name;

const isKV = instanceOf('kvnamespace');
const isR2 = instanceOf('r2bucket'); // Correctly detect R2 namespace
const isD1 = instanceOf('d1database');
const isQueue = () => false; // TODO: Implement support for this.
const isServiceOrCertBinding = instanceOf('fetcher');
const isDurableObject = instanceOf('durableobjectnamespace');

// TODO: Make wrapping a reactive task
export function wrapEnv(tracer, env) {
    const wrappedEnv = {};

    // Parse NS_SERVICES for namespace routing (WFP per-tenant namespaces)
    const nsServices = (env.NS_SERVICES || '').split(',').filter(Boolean);
    const hasNS = env.NS && typeof env.NS.get === 'function';

    for (const key of Object.keys(env)) {
        if (isDurableObject(env[key])) {
            wrappedEnv[key] = wrapDurableObject(tracer, key, env[key]);
        } else if (isServiceOrCertBinding(env[key])) {
            // Route through namespace dispatch if service is in NS_SERVICES
            if (hasNS && nsServices.includes(key)) {
                const nsWorker = env.NS.get(key);
                wrappedEnv[key] = wrapFetcher(tracer, key, nsWorker, 'Namespace Service');
            } else {
                wrappedEnv[key] = wrapFetcher(tracer, key, env[key], 'Service/Certificate Binding');
            }
        } else if (isKV(env[key])) {
            wrappedEnv[key] = wrapKV(tracer, key, env[key]);
        } else if (isR2(env[key])) {
            wrappedEnv[key] = wrapR2(tracer, key, env[key]);
        } else if (isD1(env[key])) {
            wrappedEnv[key] = wrapD1(tracer, key, env[key]);
        } else if (isQueue(env[key])) {
            wrappedEnv[key] = env[key];
        } else {
            wrappedEnv[key] = env[key];
        }
    }
    return wrappedEnv;
}

export function wrapCtx(tracer, ctx) {
    return {
        ...ctx,
        waitUntil: async (promise) => {
            tracer.addTask(promise);
        },
    };
}

function createProxy(proxyTarget, TracerClass, config) {
    return new Proxy(proxyTarget, {
        apply: async (target, thisArg, argArray) => {
            const [requestOrEvent, env, ctx] = argArray;

            const tracerConfig = {
                ...config,
                apiKey: env.HONEYCOMB_API_KEY || config.apiKey,
                dataset: env.HONEYCOMB_DATASET || config.dataset,
                environment: env.FIRMLY_ENV || config.environment,
            };

            const isDebugEnv = DEBUG_ALLOWED_ENVS.includes(String(env?.FIRMLY_ENV || '').toLowerCase());
            const debugHeader = requestOrEvent?.headers?.get?.('x-firmly-debug');
            const forceTrace = isDebugEnv && debugHeader === DEBUG_HEADER_VALUE;

            if ((!tracerConfig.apiKey || !tracerConfig.dataset) && !forceTrace) {
                return Reflect.apply(target, thisArg, argArray);
            }

            const tracer = new TracerClass(requestOrEvent, tracerConfig);
            if ((!tracerConfig.apiKey || !tracerConfig.dataset) && forceTrace) {
                // In local debug mode, capture tracer logs but skip sending events
                tracer.disable();
            }

            requestOrEvent.tracer = tracer;
            wrapCaches(tracer);
            const wrappedEnv = wrapEnv(tracer, env);
            const wrappedCtx = wrapCtx(tracer, ctx);

            // Initialize R2 debug buffer with incoming request (use clone so handler can read body)
            if (TracerClass.name === 'RequestTracer' && requestOrEvent?.clone) {
                try {
                    await tracer.initDebugBuffer(requestOrEvent.clone());
                } catch (_) {
                    // non-blocking
                }
            }

            try {
                const result = await Reflect.apply(target, thisArg, [requestOrEvent, wrappedEnv, wrappedCtx]);
                await tracer.finish(result);
                return result;
            } catch (err) {
                scheduleR2Push(tracer, env, err);
                await tracer.finish(undefined, err);
                throw err;
            } finally {
                scheduleR2Push(tracer, env);
                // NOTE: This waitUntil is not wrapped.
                ctx.waitUntil(tracer.executeWaitUntil(env));
            }
        },
    });
}

export function cloudflareWorkerWrapper(config, mod) {
    return {
        fetch: mod.fetch && createProxy(mod.fetch, RequestTracer, config),
        scheduled: mod.scheduled && createProxy(mod.scheduled, CronTracer, config),
    };
}
