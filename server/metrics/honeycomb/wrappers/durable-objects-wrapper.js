import { RequestTracer } from '../request-tracer.js';
import { wrapFetcher } from './fetcher-wrapper.js';

export function wrapDurableObject(tracer, bindingName, binding) {
    return new Proxy(binding, {
        get: (target, propName) => {
            if (propName === 'get') {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        const result = await Reflect.apply(innerTarget, binding, argArray);
                        const [id] = argArray;
                        return wrapFetcher(tracer, bindingName, result, 'Durable Objects Client', {
                            durable_object: { id: id.toString(), name: id.name },
                        });
                    },
                });
            }

            return new Proxy(target[propName], {
                apply: (innerTarget, thisArg, argArray) => Reflect.apply(innerTarget, binding, argArray),
            });
        },
    });
}

export function cloudflareDurableObjectWrapper(config, clazz, name) {
    return class extends clazz {
        constructor(state, env) {
            super(state, env);
            // TODO: wrap env and instrument state
            this.tracerConfig = {
                ...config,
                apiKey: this.env.HONEYCOMB_API_KEY || config.apiKey,
                dataset: this.env.HONEYCOMB_DATASET || config.dataset,
            };

            this.skipTrace = !this.tracerConfig.apiKey || !this.tracerConfig.dataset;
        }

        async fetch(request) {
            if (this.skipTrace) {
                return super.fetch(request);
            }

            const tracer = new RequestTracer(request, this.tracerConfig, name);

            request.tracer = tracer;
            // TODO/FIXME: caches cannot be wrapped for every request.
            // TODO: wrap the dependencies, but support concurrent requests?
            // globalThis.caches = wrapCaches(tracer);
            // const wrappedEnv = wrapEnv(tracer, this.env);

            try {
                const result = await super.fetch(request);
                tracer.finish(result);
                return result;
            } catch (err) {
                tracer.finish(undefined, err);
                throw err;
            } finally {
                // NOTE: This waitUntil is not wrapped.
                this.state.waitUntil(tracer.executeWaitUntil(this.env));
            }
        }
    };
}
