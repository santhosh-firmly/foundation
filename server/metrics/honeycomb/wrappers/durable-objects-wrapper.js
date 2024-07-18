import { RequestTracer } from '../request-tracer.js';
import { wrapFetcher } from './fetcher-wrapper.js';
import { contextStore } from '../../../stores.js';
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
            console.log(binding)
            return target[propName]
        },
    });
}
function wrapStateStorage(storage){
    console.log("am here2")
    return new Proxy(storage, {
        get: (target, prop, reciever) => {
            const method = Reflect.get(target, prop, reciever);
            let tracer = contextStore.getStore()?.tracer
            return new Proxy(method, {
                apply:(target2, thisArg, argumentsList)=>{
                    //TODO confirm correct order
                    let childspan = tracer.startChildSpan(`DO_${prop}`,"DO")
                    childspan.addData({
                        arguments: {...argumentsList}
                    });
                    try{
                        const resp = Reflect.apply(target2, thisArg, argumentsList);
                        //TODO: Check if we ever need to check the returnvalues and add to the trace
                        return resp
                    } catch(e){
                        childspan.log("Unsuccessful Request")
                        tracer.setError(e);
                    }finally{
                        childspan.finish()
                    }
                }
            });
        }
    });
}

export function cloudflareDurableObjectWrapper(config, clazz, name) {
    //console.log("am here")
    return class extends clazz {
        constructor(state, env) {
            console.log(this.skipTrace)

            super(state, env);

            //state.storage is the durable obj
            // TODO: wrap env and instrument state
            console.log(this.skipTrace)

            this.tracerConfig = {
                ...config,
                apiKey: this.env?.HONEYCOMB_API_KEY || config.apiKey,
                dataset: this.env?.HONEYCOMB_DATASET || config.dataset,
            };

            this.skipTrace = !this.tracerConfig.apiKey || !this.tracerConfig.dataset;
            console.log(this.skipTrace)
            if(!this.skipTrace){
                this.state.storage= wrapStateStorage(this.state.storage)
            }
        }

        async fetch(request) {
            if (this.skipTrace) {
                return super.fetch(request);
            }

            const tracer = contextStore.getStore()?.tracer || new RequestTracer(request, this.tracerConfig, name);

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
                //this.state.waitUntil(tracer.executeWaitUntil(this.env));
            }
        }
        uniqueMethod(){
            console.log("successfully wrapped")
        }
    };
}

