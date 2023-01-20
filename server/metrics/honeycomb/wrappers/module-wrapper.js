import { Tracer } from '../tracer.js';

const instanceOf = (name) => (e) => e.constructor?.name === name;

const isKV = instanceOf('KvNamespace');
const isR2 = () => false;
// const isD1 = () => false;
// const isQueues = () => false;
const isServiceBinding = instanceOf('Fetcher');
const isDurableObject = instanceOf('DurableObjectNamespace');

function wrapFetcher(tracer, bindingName, binding, bindingType) {
    return {
        fetch: new Proxy(binding.fetch, {
            apply: async (target, thisArg, argArray) => {
                const [input, init] = argArray;
                const request = new Request(input, init);
                const childSpan = tracer.startChildSpan(bindingName, bindingType);

                const traceHeaders = childSpan.eventMeta.trace.getHeaders();
                request.headers.set('traceparent', traceHeaders.traceparent);
                if (traceHeaders.tracestate) {
                    request.headers.set('tracestate', traceHeaders.tracestate);
                }

                childSpan.addRequest(request);
                try {
                    const result = await Reflect.apply(target, binding, [request]);
                    childSpan.addResponse(result);
                    return result;
                } catch (reason) {
                    childSpan.addData({ exception: reason });
                    throw reason;
                } finally {
                    childSpan.finish();
                }
            },
        }),
    };
}

function wrapDurableObject(tracer, bindingName, binding) {
    return new Proxy(binding, {
        get: (target, propName) => {
            if (target[propName]) {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        const childSpan = tracer.startChildSpan(bindingName, `Durable Objects ${propName}`);
                        try {
                            // TODO: Add span event mentioning KV access started, add kv key
                            const result = await Reflect.apply(innerTarget, target, argArray);
                            if (propName === 'idFromName') {
                                const [name] = argArray;
                                childSpan.addData({ durable_object_name: name });
                            }
                            if (propName === 'get') {
                                const [id] = argArray;
                                childSpan.addData({ durable_object: { id: id.toString(), name: id.name } });
                                return wrapFetcher(tracer, bindingName, result, 'Durable Objects');
                            }
                            // TODO: Add span event mentioning if the KV exists or not and the whole KV key.
                            return result;
                        } catch (reason) {
                            childSpan.addData({ exception: reason });
                            throw reason;
                        } finally {
                            childSpan.finish();
                        }
                    },
                });
            }

            return undefined;
        },
    });
}

function wrapKV(tracer, kvName, kv) {
    return new Proxy(kv, {
        get: (target, propName) => {
            if (target[propName]) {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        const [key] = argArray;
                        const childSpan = tracer.startChildSpan(kvName, `KV ${propName}`);
                        try {
                            // TODO: Add span event mentioning KV access started, add kv key
                            const result = await Reflect.apply(innerTarget, kv, argArray);
                            if (propName === 'get') {
                                childSpan.addData({
                                    key,
                                    exists: !!result,
                                });
                            } else if (propName === 'put') {
                                childSpan.addData({
                                    key,
                                });
                            }
                            // TODO: Add span event mentioning if the KV exists or not and the whole KV key.
                            return result;
                        } catch (reason) {
                            childSpan.addData({ exception: reason });
                            throw reason;
                        } finally {
                            childSpan.finish();
                        }
                    },
                });
            }

            return undefined;
        },
    });
}

// TODO: Make wrapping a reactive task
function wrapEnv(tracer, env) {
    const wrappedEnv = {};
    for (const key of Object.keys(env)) {
        if (isDurableObject(env[key])) {
            wrappedEnv[key] = wrapDurableObject(tracer, key, env[key]);
        } else if (isServiceBinding(env[key])) {
            wrappedEnv[key] = wrapFetcher(tracer, key, env[key], 'Service Binding');
        } else if (isKV(env[key])) {
            wrappedEnv[key] = wrapKV(tracer, key, env[key]);
        } else if (isR2(env[key])) {
            // Wrap R2 binding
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
            tracer.addTask(promise);
        },
    };
}

function wrapCaches(tracer) {
    const originalCaches = caches.default;
    return {
        default: {
            match: async (...args) => {
                const [request] = args;
                const childSpan = tracer.startChildSpan('match', 'Cache (default)');
                try {
                    // TODO: Add span event mentioning KV access started, add kv key
                    const result = await originalCaches.match(...args);
                    childSpan.addData({
                        key: request.url,
                        exists: !!result,
                    });
                    // TODO: Add span event mentioning if the KV exists or not and the whole KV key.
                    return result;
                } catch (reason) {
                    childSpan.addData({ exception: reason });
                    throw reason;
                } finally {
                    childSpan.finish();
                }
            },
            put: async (...args) => {
                const [request] = args;
                const childSpan = tracer.startChildSpan('put', 'Cache (default)');
                try {
                    // TODO: Add span event mentioning KV access started, add kv key
                    const result = await originalCaches.put(...args);
                    childSpan.addData({
                        key: request.url,
                    });
                    // TODO: Add span event mentioning if the KV exists or not and the whole KV key.
                    return result;
                } catch (reason) {
                    childSpan.addData({ exception: reason });
                    throw reason;
                } finally {
                    childSpan.finish();
                }
            },
        },
    };
}

export function cloudFlareWorkerWrapper(config, mod) {
    return {
        fetch:
            mod.fetch &&
            new Proxy(mod.fetch, {
                apply: async (target, thisArg, argArray) => {
                    const [request, env, ctx] = argArray;

                    const tracerConfig = {
                        ...config,
                        apiKey: env.HONEYCOMB_API_KEY || config.apiKey,
                        dataset: env.HONEYCOMB_DATASET || config.dataset,
                    };

                    if (!tracerConfig.apiKey || !tracerConfig.dataset) {
                        return Reflect.apply(target, thisArg, argArray);
                    }

                    const tracer = new Tracer(request, tracerConfig);

                    request.tracer = tracer;
                    globalThis.caches = wrapCaches(tracer);
                    const wrappedEnv = wrapEnv(tracer, env);
                    const wrappedCtx = wrapCtx(tracer, ctx);
                    // TODO: Wrap R2, D1 from the env object.
                    // TODO: proxy global fetch and add it to context.fetch

                    try {
                        const result = await Reflect.apply(target, thisArg, [request, wrappedEnv, wrappedCtx]);
                        tracer.finishResponse(result);
                        return result;
                    } catch (err) {
                        tracer.finishResponse(undefined, err);
                        throw err;
                    } finally {
                        // NOTE: This waitUntil is not wrapped.
                        ctx.waitUntil(tracer.executeWaitUntil());
                    }
                },
            }),
        // TODO: add scheduled hook.
    };
}
