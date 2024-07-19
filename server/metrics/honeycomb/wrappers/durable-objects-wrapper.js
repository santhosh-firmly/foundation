import { RequestTracer } from '../request-tracer.js';
import { wrapFetcher } from './fetcher-wrapper.js';
import { contextStore } from '../../../stores.js';
import { createContext } from '../../../../platforms/cloudflare/router.js';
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
            return target[propName]
        },
    });
}
function wrapStateStorage(context) {
    const { storage } = context;
    return new Proxy({}, {
        get: (target, prop) => {
            const method = storage[prop]?.bind(storage);
            if (!storage[prop]) {
                return method;
            }
            return new Proxy(method, {
                apply: async (target2, thisArg, argumentsList) => {
                    //TODO confirm correct order
                    const childspan = context.tracer.startChildSpan(`DO_${prop}`, "DO")

                    childspan.addData({
                        arguments: { ...argumentsList }
                    });
                    try {
                        const resp = await Reflect.apply(target2, thisArg, argumentsList);
                        //TODO: Check if we ever need to check the returnvalues and add to the trace
                        return resp
                    } catch (e) {
                        childspan.log("Unsuccessful Request")
                        context.tracer.setError(e);
                    } finally {
                        childspan.finish()
                    }
                }
            });
        }
    });
}

export function cloudflareDurableObjectWrapper(config, clazz, name) {
    return class extends clazz {
        constructor(state, env, serviceName, serviceVersion) {
            super(state, env);
            this.name = serviceName;
            this.version = serviceVersion;


            //state.storage is the durable obj
            // TODO: wrap env and instrument state

            this.tracerConfig = {
                ...config,
                apiKey: this.env?.HONEYCOMB_API_KEY || config.apiKey,
                dataset: this.env?.HONEYCOMB_DATASET || config.dataset,
            };

            this.skipTrace = !this.tracerConfig.apiKey || !this.tracerConfig.dataset;
        }

        async fetch(request) {
            const context = await createContext(request, this.env, this.state, this.name, this.version);
            if (this.skipTrace) {
                return super.fetch(context, request);
            }

            // Tracer setup
            context.tracer = new RequestTracer(request, this.tracerConfig, name);
            context.storage = wrapStateStorage(context);

            request.tracer = context.tracer;
            // TODO/FIXME: caches cannot be wrapped for every request.
            // TODO: wrap the dependencies, but support concurrent requests?
            // globalThis.caches = wrapCaches(tracer);
            // const wrappedEnv = wrapEnv(tracer, this.env);

            try {
                const result = await super.fetch(context, request);
                context.tracer.finish(result);
                return result;
            } catch (err) {
                context.tracer.finish(undefined, err);
                throw err;
            } finally {
                // NOTE: This waitUntil is not wrapped.
                this.state.waitUntil(context.tracer.executeWaitUntil(this.env));
            }
        }
        uniqueMethod() {
        }
    };
}

