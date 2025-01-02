import { DurableObjectTracer } from '../durable-obj-tracer.js';
import { wrapFetcher } from './fetcher-wrapper.js';
import { createContext } from '../../../../platforms/cloudflare/router.js';
import { TraceContext } from '../trace-context.js';
import { Tracer } from '../tracer.js';

export function wrapDurableObject(tracer, bindingName, binding) {
    return new Proxy(binding, {
        get: (target, propName) => {
            if (propName === 'get') {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        const doInstance = await Reflect.apply(innerTarget, binding, argArray);
                        const [id] = argArray;

                        // Create a proxy for the DO instance that traces all methods
                        return new Proxy(doInstance, {
                            get: (doTarget, doPropName) => {
                                const prop = Reflect.get(doTarget, doPropName);

                                // Handle fetch method with existing wrapFetcher
                                if (doPropName === 'fetch') {
                                    return wrapFetcher(tracer, bindingName, doTarget, 'Durable Objects Client', {
                                        durable_object: { id: id.toString(), name: id.name },
                                    }).fetch;
                                }

                                // Wrap other methods with tracing (RPC support)
                                if (typeof prop === 'function') {
                                    return async (...args) => {
                                        const span = tracer.startChildSpan(`DO RPC ${doPropName}`, bindingName);
                                        span.addData({
                                            'durable_object.id': id.toString(),
                                            'durable_object.name': id.name,
                                            binding_name: bindingName,
                                            method_name: doPropName,
                                            args_length: args.length,
                                        });
                                        /**
                                         * Add trace context to the last argument if it is an object
                                         */
                                        if (typeof args?.[args.length - 1] === 'object') {
                                            const traceHeaders = span.eventMeta.trace.getHeaders();
                                            // eslint-disable-next-line no-param-reassign
                                            args[args.length - 1].__tracer = {
                                                headers: {
                                                    traceparent: traceHeaders.traceparent,
                                                    tracestate: traceHeaders.tracestate,
                                                },
                                            };
                                        }
                                        try {
                                            const result = await Reflect.apply(prop, doTarget, args);
                                            return result;
                                        } catch (error) {
                                            span.addData({
                                                error: true,
                                                'error.message': error.message,
                                            });
                                            throw error;
                                        } finally {
                                            span.finish();
                                        }
                                    };
                                }
                                return prop;
                            },
                        });
                    },
                });
            }
            return Reflect.get(target, propName)?.bind?.(target);
        },
    });
}

function getData(prop, args) {
    let data = {};
    const argumentsList = structuredClone(args);
    // TODO add transaction and sync
    switch (prop) {
        case 'delete':
        case 'get': {
            // First argument is key, second argument is options
            [data.key, data.arguments] = argumentsList;
            break;
        }
        case 'deleteAll':
        case 'deleteAlarm':
        case 'list': {
            // Only one argument in these functions
            [data.arguments] = argumentsList;
            break;
        }
        case 'put': {
            // if first arg is not an obj
            if (argumentsList[0] instanceof Object) {
                const [obj, opts] = argumentsList;
                const keys = Object.keys(obj);
                data.keys = keys;
                data.arguments = opts;
            } else {
                const [key, , opts] = argumentsList;
                data.key = key;
                data.arguments = opts;
            }
            break;
        }
        case 'setAlarm': {
            const argObj = {};
            [data.alarm_time, data.arguments] = argumentsList;
            data.relative_alarm_time = data.alarm_time - Date.now();
            data.alarm_time_iso = new Date(data.alarm_time).toISOString();
            data.arguments = argObj;
            break;
        }
        default: {
            data = { arguments: [...argumentsList] };
            break;
        }
    }
    return data;
}

function wrapStateStorage(context, ttlMs) {
    const CreatedDate = 'created_date';
    const LastAccessedDate = 'last_accessed_date';

    const { storage } = context;
    const unwrappedPut = storage.put.bind(storage);
    const updateLastAccessDate = (childspan) => {
        const currentTimestamp = new Date().toISOString();
        if (storage.get(CreatedDate)) {
            childspan.log('accessing Old Durable Object');
        } else {
            childspan.log('accessing New Durable Object');
            unwrappedPut(CreatedDate, currentTimestamp);
        }
        unwrappedPut(LastAccessedDate, currentTimestamp);
    };
    return new Proxy(
        {},
        {
            get: (target, prop) => {
                const method = storage[prop]?.bind(storage);
                if (!storage[prop]) {
                    return method;
                }
                return new Proxy(method, {
                    apply: async (target2, thisArg, argumentsList) => {
                        const methodNames = {
                            setAlarm: 'set-alarm',
                            getAlarm: 'get-alarm',
                            deleteAlarm: 'delete-alarm',
                        };

                        const name = methodNames[prop] || prop;
                        const childspan = context.tracer.startChildSpan(name, 'durable-objects-storage');
                        // updateAlarm according to last update
                        if (prop === 'put') {
                            if (ttlMs) {
                                const alarmTime = Date.now() + ttlMs;
                                childspan.log('Durable Object TTL enabled');
                                await context.storage.setAlarm(alarmTime);
                            }
                            updateLastAccessDate(childspan);
                        }
                        try {
                            const resp = await Reflect.apply(target2, thisArg, argumentsList);
                            childspan.addData(getData(prop, argumentsList));
                            return resp;
                        } catch (e) {
                            childspan.log('Unsuccessful Durable Object Request');
                            childspan.addData(getData(prop, argumentsList, undefined));
                            context.tracer.setError(e);
                            throw e;
                        } finally {
                            childspan.finish();
                        }
                    },
                });
            },
        },
    );
}

export function cloudflareDurableObjectWrapper(config, clazz, name) {
    return class extends clazz {
        constructor(state, env) {
            super(state, env);
            this.serviceName = config.serviceName;
            this.version = config.data.version;

            // TODO: wrap env and instrument state

            this.tracerConfig = {
                ...config,
                apiKey: this.env?.HONEYCOMB_API_KEY || config.apiKey,
                dataset: this.env?.HONEYCOMB_DATASET || config.dataset,
            };

            this.skipTrace = !this.tracerConfig.apiKey || !this.tracerConfig.dataset;
        }

        async fetch(request) {
            const context = await createContext(request, this.env, this.state, this.version);
            if (this.skipTrace) {
                return super.fetch(request, context);
            }

            context.tracer = new DurableObjectTracer(request, this.tracerConfig, name, this.state.id.toString());
            context.storage = wrapStateStorage(context, this.ttlMs);

            request.tracer = context.tracer;

            // TODO/FIXME: caches cannot be wrapped for every request.
            // TODO: wrap the dependencies, but support concurrent requests?
            // globalThis.caches = wrapCaches(tracer);
            // const wrappedEnv = wrapEnv(tracer, this.env);

            try {
                const result = await super.fetch(request, context);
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

        async alarm() {
            const context = await createContext(null, this.env, this.state);
            if (this.skipTrace) {
                return super.alarm(context);
            }

            const config2 = {
                serviceName: 'durable-object-alarm',
                data: { durable_object_id: this.state.id.toString() },
                apiKey: this.env.HONEYCOMB_API_KEY,
                dataset: this.env.HONEYCOMB_DATASET,
            };
            context.tracer = new Tracer(
                {
                    name: `alarm`,
                    trace_context: TraceContext.newTraceContext(),
                    service: {
                        name: 'durable-object-alarm',
                    },
                },
                config2,
            );
            context.storage = wrapStateStorage(context, this.ttlMs);
            try {
                const result = await super.alarm(context);
                context.tracer.finish();
                return result;
            } catch (err) {
                context.tracer.finish(undefined, err);
                throw err;
            } finally {
                // NOTE: This waitUntil is not wrapped.
                this.state.waitUntil(context.tracer.executeWaitUntil(this.env));
            }
        }
    };
}
