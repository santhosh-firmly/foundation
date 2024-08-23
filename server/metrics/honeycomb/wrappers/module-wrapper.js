import { CronTracer } from '../cron-tracer.js';
import { RequestTracer } from '../request-tracer.js';
import { wrapCaches } from './caches-wrapper.js';
import { wrapDurableObject } from './durable-objects-wrapper.js';
import { wrapFetcher } from './fetcher-wrapper.js';
import { wrapKV } from './kv-wrapper.js';
import { wrapD1 } from './d1-wrapper.js';
import { wrapR2 } from './r2-wrapper.js'; // Ensure consistent casing
import { contextStore } from '../../../stores.js';

const instanceOf = (name) => (e) => e.constructor?.name?.toLowerCase() === name;

const isKV = instanceOf('kvnamespace');
const isR2 = instanceOf('r2namespace'); // Correctly detect R2 namespace
const isD1 = instanceOf('d1database');
const isQueue = () => false; // TODO: Implement support for this.
const isServiceOrCertBinding = instanceOf('fetcher');
const isDurableObject = instanceOf('durableobjectnamespace');

// TODO: Make wrapping a reactive task
export function wrapEnv(tracer, env) {
    const wrappedEnv = {};
    for (const key of Object.keys(env)) {
        if (isDurableObject(env[key])) {
            wrappedEnv[key] = wrapDurableObject(tracer, key, env[key]);
        } else if (isServiceOrCertBinding(env[key])) {
            wrappedEnv[key] = wrapFetcher(tracer, key, env[key], 'Service/Certificate Binding');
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

function wrapCtx(tracer, ctx) {
    return {
        ...ctx,
        waitUntil: async (promise) => {
            console.log(contextStore.getStore()? "in contextStore in waitUntil": "not in contextStore in waitUntil")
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
            };

            if (!tracerConfig.apiKey || !tracerConfig.dataset) {
                return Reflect.apply(target, thisArg, argArray);
            }

            const tracer = new TracerClass(requestOrEvent, tracerConfig);

            requestOrEvent.tracer = tracer;
            wrapCaches(tracer);
            const wrappedEnv = wrapEnv(tracer, env);
            const wrappedCtx = wrapCtx(tracer, ctx);
            console.log(contextStore.getStore()? "in contextStore in Proxy fetch": "not in contextStore in Proxy fetch")

            try {
                const result = await Reflect.apply(target, thisArg, [requestOrEvent, wrappedEnv, wrappedCtx]);
                tracer.finish(result);
                return result;
            } catch (err) {
                tracer.finish(undefined, err);
                throw err;
            } finally {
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
