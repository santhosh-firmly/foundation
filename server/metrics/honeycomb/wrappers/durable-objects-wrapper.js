import { RpcTarget } from 'cloudflare:workers';

import { createContext } from '../../../../platforms/cloudflare/router.js';
import { sendRpcToDebugger } from '../../../../utils/debug-utils.js';
import { wrapConsole } from '../../../../utils/log.js';
import { interceptFunctionByName } from '../../../../utils/proxy.js';
import { DurableObjectTracer } from '../durable-obj-tracer.js';
import { TraceContext } from '../trace-context.js';
import { Tracer } from '../tracer.js';

import { contextStore } from './../../../stores.js';
import { wrapFetcher } from './fetcher-wrapper.js';
import { wrapCtx, wrapEnv } from './module-wrapper.js';

/**
 * Sanitizes Proxy property names for safe use in span names and debug strings.
 *
 * Proxy `get` traps receive attacker-controlled property keys. If we interpolate those
 * directly into metrics/logs, newlines/control chars can corrupt downstream parsing.
 *
 * NOTE: This must NOT be used for property access; only for diagnostics/metrics labels.
 *
 * @param {string|symbol} propertyName
 * @returns {string}
 */
function sanitizeProxyPropertyName(propertyName) {
    const raw = typeof propertyName === 'string' ? propertyName : String(propertyName);
    // Replace control characters (including CR/LF) to prevent log/metrics injection
    const sanitized = raw
        .replace(/[\u0000-\u001F\u007F]/g, '_') // eslint-disable-line no-control-regex -- intentional
        .replace(/_+/g, '_')
        .trim();
    // Avoid unbounded label growth in metrics/logs
    return sanitized.length > 160 ? sanitized.slice(0, 160) : sanitized;
}

/**
 * Checks if a value is an RpcTarget instance.
 * RpcTarget instances are returned from DO methods and need special handling
 * to ensure their methods run within the proper context.
 *
 * Uses both instanceof and constructor.name checks for robustness in deployed
 * environments where instanceof may fail due to bundling/module context issues.
 */
function isRpcTarget(value) {
    if (!value || typeof value !== 'object') {
        return false;
    }
    // Try instanceof first (works in most cases)
    if (value instanceof RpcTarget) {
        return true;
    }
    // Fallback checks for deployed environments where instanceof may fail
    // Check for RpcTarget or subclasses (like SessionTarget)
    const constructorName = value.constructor?.name;
    if (constructorName === 'RpcTarget' || constructorName === 'SessionTarget') {
        return true;
    }
    // Also check prototype chain for RpcTarget
    let proto = Object.getPrototypeOf(value);
    while (proto) {
        if (proto.constructor === RpcTarget || proto.constructor?.name === 'RpcTarget') {
            return true;
        }
        proto = Object.getPrototypeOf(proto);
    }
    // Additional check: if it has RpcTarget-like methods (setSessionBySessionId, getSessionBySessionId, etc.)
    // and appears to be an RpcTarget instance
    if (typeof value.setSessionBySessionId === 'function' || typeof value.getSessionBySessionId === 'function' || typeof value.deleteSessionBySessionId === 'function') {
        // Check if it has the _do property (SessionTarget has this)
        if (value._do !== undefined) {
            return true;
        }
    }
    return false;
}

/**
 * Wraps an RpcTarget instance so that all its method calls run within contextStore.
 * This is necessary because RpcTarget method invocations bypass the normal DO wrapper
 * that sets up the context.
 *
 * @param {RpcTarget} rpcTarget - The RpcTarget instance to wrap
 * @param {Object} durableObjectTarget - The parent DO instance for context creation
 * @returns {Proxy} Wrapped RpcTarget with context preservation
 */
export function wrapRpcTarget(rpcTarget, durableObjectTarget) {
    return new Proxy(rpcTarget, {
        get: (target, propertyName) => {
            const safePropertyName = sanitizeProxyPropertyName(propertyName);
            const prop = Reflect.get(target, propertyName);
            if (typeof prop !== 'function') return prop;

            return new Proxy(prop, {
                apply: async (originalMethod, thisContext, args) => {
                    const traceParent = args[args.length - 1]?.__traceContext?.traceparent;
                    const hasTraceContext = !!traceParent;

                    if (hasTraceContext) args.pop();

                    // Use basic context for: no trace context OR skip tracing
                    if (!hasTraceContext || durableObjectTarget.skipTrace) {
                        // Use existing context if available
                        let currentContext = null;
                        try {
                            currentContext = contextStore.getStore();
                        } catch (e) {
                            // contextStore.getStore() might not be available, ignore
                        }

                        // Get parent tracer - prioritize current context tracer, then fallback to durableObjectTarget
                        // This ensures we always get the correct tracer even if _parentTracer wasn't set on the RpcStub
                        let parentTracer = null;
                        if (currentContext?.tracer) {
                            parentTracer = currentContext.tracer;
                        } else if (durableObjectTarget._parentTracer) {
                            parentTracer = durableObjectTarget._parentTracer;
                        }

                        // Always try to create a span if we have a tracer - this ensures spans are created
                        // even when called without explicit trace context
                        if (parentTracer) {
                            const span = parentTracer.startChildSpan(`do-rpc-${safePropertyName}`, durableObjectTarget.name || 'rpc-target');
                            span.addData({
                                durable_object: {
                                    id: durableObjectTarget.ctx?.id?.toString() || 'unknown',
                                    name: durableObjectTarget.ctx?.id?.name || 'unknown',
                                },
                                binding_name: durableObjectTarget.name || 'rpc-target',
                                method_name: safePropertyName,
                                args_length: args.length,
                            });

                            // Add trace context to args so the DO method can create child spans
                            const traceHeaders = span.eventMeta.trace.getHeaders();
                            const argsWithTrace = [
                                ...args,
                                {
                                    __traceContext: {
                                        traceparent: traceHeaders.traceparent,
                                        tracestate: traceHeaders.tracestate,
                                    },
                                },
                            ];

                            try {
                                const result = await Reflect.apply(originalMethod, thisContext, argsWithTrace);
                                return result;
                            } catch (error) {
                                span.addData({ exception: error });
                                throw error;
                            } finally {
                                span.finish();
                            }
                        }

                        // If we have a context but no parentTracer, run in existing context
                        if (currentContext) {
                            return Reflect.apply(originalMethod, thisContext, args);
                        }

                        // No existing context, create minimal one (shouldn't happen in normal flow)
                        const context = await createContext(null, durableObjectTarget.env || {}, durableObjectTarget.ctx, durableObjectTarget.version);
                        return contextStore.run(context, async () => {
                            return Reflect.apply(originalMethod, thisContext, args);
                        });
                    }

                    // Full instrumentation with tracing - reuse instrumentAndExecute
                    const spanName = `${durableObjectTarget.name}.RpcTarget.${safePropertyName}`;
                    return instrumentAndExecute(traceParent, durableObjectTarget, spanName, () => Reflect.apply(originalMethod, thisContext, args), args, { wrapStorage: false });
                },
            });
        },
    });
}

/**
 * Checks if a value is an RpcStub function returned by Cloudflare's RPC.
 * RpcStub is a function returned when an RpcTarget is serialized through RPC.
 */
function isRpcStub(value) {
    // RpcStub is a function returned by Cloudflare's RPC when an RpcTarget is serialized
    // It has constructor name "RpcStub" and is callable
    if (typeof value === 'function' && value.constructor?.name === 'RpcStub') {
        return true;
    }
    return false;
}

/**
 * Wraps a result value, checking if it's an RpcTarget that needs special handling.
 * RpcTarget instances need to be wrapped so their method calls run within contextStore.
 */
function wrapResultIfRpcTarget(result, durableObjectTarget) {
    // Check for RpcStub (function returned by Cloudflare RPC for serialized RpcTarget)
    if (isRpcStub(result)) {
        // Ensure we have a tracer
        if (!durableObjectTarget._parentTracer) {
            try {
                const currentContext = contextStore.getStore();
                if (currentContext?.tracer) {
                    durableObjectTarget._parentTracer = currentContext.tracer;
                }
            } catch (e) {
                // contextStore.getStore() might not be available, ignore
            }
        }
        // Wrap RpcStub as if it were an RpcTarget - it proxies method calls
        return wrapRpcTarget(result, durableObjectTarget);
    }

    if (isRpcTarget(result)) {
        // Ensure we have a tracer - use the one from durableObjectTarget or try to get from context
        if (!durableObjectTarget._parentTracer) {
            try {
                const currentContext = contextStore.getStore();
                if (currentContext?.tracer) {
                    durableObjectTarget._parentTracer = currentContext.tracer;
                }
            } catch (e) {
                // contextStore.getStore() might not be available, ignore
            }
        }
        return wrapRpcTarget(result, durableObjectTarget);
    }
    return result;
}

function addTraceContext(span, args) {
    const traceHeaders = span.eventMeta.trace.getHeaders();

    args.push({
        __traceContext: {
            traceparent: traceHeaders.traceparent,
            tracestate: traceHeaders.tracestate,
        },
    });
}

export function wrapDurableObjectRPC(tracer, bindingName, id, doPropName, prop, doTarget) {
    return async (...args) => {
        const span = tracer.startChildSpan(`do-rpc-${doPropName}`, bindingName);
        span.addData({
            durable_object: {
                id: id.toString(),
                name: id.name,
            },
            binding_name: bindingName,
            method_name: doPropName,
            args_length: args.length,
        });
        addTraceContext(span, args);

        // Store parent tracer (CardService) directly on DO instance for RpcTarget
        // This allows RpcTarget to create direct child spans from CardService
        doTarget._parentTracer = tracer;

        // Create a minimal DO-like object for wrapRpcTarget that has the necessary properties
        // The stub doesn't have ctx/env/version, so we create a minimal structure
        const doLikeObject = {
            _parentTracer: tracer,
            ctx: { id: id },
            env: doTarget.env || {},
            version: doTarget.version,
            name: bindingName,
            skipTrace: doTarget.skipTrace,
        };

        try {
            const result = await Reflect.apply(prop, doTarget, args);
            // Wrap RpcTarget results so their method calls are traced
            return wrapResultIfRpcTarget(result, doLikeObject);
        } catch (error) {
            span.addData({
                exception: error,
            });
            throw error;
        } finally {
            span.finish();
        }
    };
}

/**
 * Creates a proxy wrapper for a DO instance that traces all RPC methods
 * @param {Object} tracer - The tracer instance
 * @param {string} bindingName - The name of the DO binding
 * @param {Object} doInstance - The DO stub instance
 * @param {DurableObjectId} id - The DO ID
 * @returns {Proxy} Wrapped DO instance with tracing
 */
function wrapDurableObjectInstance(tracer, bindingName, doInstance, id) {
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
                return wrapDurableObjectRPC(tracer, bindingName, id, doPropName, prop, doTarget);
            }

            return prop;
        },
    });
}

function wrapDOStubber(tracer, bindingName, binding, propName, idExtractor) {
    return new Proxy(binding[propName], {
        apply: (innerTarget, thisArg, argArray) => {
            const doInstance = Reflect.apply(innerTarget, binding, argArray);
            const id = idExtractor(doInstance, argArray);

            if (!id) {
                // Return unwrapped stub to maintain functionality
                return doInstance; // Return unwrapped stub
            }

            return wrapDurableObjectInstance(tracer, bindingName, doInstance, id);
        },
    });
}

export function wrapDurableObject(tracer, bindingName, binding) {
    return new Proxy(binding, {
        get: (target, propName) => {
            if (propName === 'get') {
                return wrapDOStubber(tracer, bindingName, target, 'get', (stub, args) => args[0]);
            }

            if (propName === 'getByName') {
                return wrapDOStubber(tracer, bindingName, target, 'getByName', (stub, args) => {
                    // Sanitize name to prevent log injection attacks
                    const name = String(args[0] || '').replace(/[\n\r]/g, '_');
                    // getByName returns a stub with an id property we can access
                    return stub.id || { toString: () => name, name: name };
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
    data.operation = prop;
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
            data.arguments = argumentsList;
            break;
        }
    }
    return data;
}

export function wrapStateStorage(context, ttlMs) {
    const createdDate = 'created_date';
    const lastAccessedDate = 'last_accessed_date';

    const { storage } = context;
    const unwrappedPut = storage.put.bind(storage);
    const updateLastAccessDate = (childspan) => {
        const currentTimestamp = new Date().toISOString();
        if (storage.get(createdDate)) {
            childspan.log('accessing Old Durable Object');
        } else {
            childspan.log('accessing New Durable Object');
            unwrappedPut(createdDate, currentTimestamp);
        }
        unwrappedPut(lastAccessedDate, currentTimestamp);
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

export function wrapSql(sql) {
    return interceptFunctionByName(sql, 'exec', (targetObject, originalFunction, thisArg, args) => {
        const tracer = contextStore.getStore()?.tracer;
        if (!tracer) {
            return Reflect.apply(originalFunction, targetObject, args);
        }

        const childSpan = tracer.startChildSpan('sql-exec', 'durable-object-sql');
        const data = {
            sql: {
                type: 'do-sql',
                query: args[0],
            },
        };
        try {
            const cursor = originalFunction.bind(targetObject).apply(thisArg, args);
            data.sql.success = true;
            data.sql.rows_read = cursor.rowsRead;
            data.sql.rows_written = cursor.rowsWritten;
            return cursor;
        } catch (e) {
            tracer.setError(e);
            data.sql.success = false;
            throw e;
        } finally {
            childSpan.addData(data);
            childSpan.finish();
        }
    });
}

async function instrumentAndExecute(traceParent, durableObjectTarget, name, executor, args, { wrapStorage = true } = {}) {
    const traceContext = TraceContext.newTraceContextFromParentHeader(traceParent);
    const tracer = new DurableObjectTracer(null, durableObjectTarget.tracerConfig, name, durableObjectTarget.ctx.id, traceContext);
    const env = wrapEnv(tracer, durableObjectTarget.env);
    const ctx = wrapCtx(tracer, durableObjectTarget.ctx);
    const context = await createContext({ tracer }, env, ctx, durableObjectTarget.version);
    if (wrapStorage) {
        context.storage = wrapStateStorage(context, durableObjectTarget.ttlMs);
    }

    return contextStore.run(context, async () => {
        wrapConsole();
        const startTime = Date.now();

        try {
            const result = await executor();
            context.tracer.finish(result);

            // Debug instrumentation
            const duration = Date.now() - startTime;
            sendRpcToDebugger(context, durableObjectTarget.name, durableObjectTarget.ctx?.id, name, args, result, duration);
            return result;
        } catch (err) {
            const duration = Date.now() - startTime;
            context.tracer.finish(undefined, err);
            sendRpcToDebugger(context, durableObjectTarget.name, durableObjectTarget.ctx?.id, name, args, err, duration);
            throw err;
        } finally {
            // NOTE: This waitUntil is not wrapped.
            durableObjectTarget.ctx.waitUntil(context.tracer.executeWaitUntil(durableObjectTarget.env));
        }
    });
}

function wrapServerDurableRPC(durableObj) {
    return new Proxy(durableObj, {
        get: (durableObjectTarget, propertyName) => {
            const safePropertyName = sanitizeProxyPropertyName(propertyName);
            if (propertyName === 'sql') {
                return wrapSql(durableObjectTarget[propertyName]);
            }

            if (typeof durableObjectTarget[propertyName] === 'function') {
                return new Proxy(Reflect.get(durableObjectTarget, propertyName), {
                    apply: async (originalMethod, thisContext, args) => {
                        if (propertyName !== 'fetch') {
                            const traceParent = args[args.length - 1]?.__traceContext?.traceparent;
                            if (!traceParent) {
                                const result = await originalMethod.apply(thisContext, args);
                                return wrapResultIfRpcTarget(result, durableObjectTarget);
                            }

                            // This is an RPC from an instrument service
                            args.pop();

                            if (durableObjectTarget.skipTrace) {
                                const context = await createContext(null, durableObjectTarget.env, durableObjectTarget.ctx, durableObjectTarget.version);
                                return contextStore.run(context, async () => {
                                    const result = await Reflect.apply(originalMethod, thisContext, args);
                                    return wrapResultIfRpcTarget(result, durableObjectTarget);
                                });
                            }

                            // Pass the args to instrumentAndExecute for debugging
                            const result = await instrumentAndExecute(
                                traceParent,
                                durableObjectTarget,
                                safePropertyName,
                                () => Reflect.apply(originalMethod, thisContext, args),
                                args, // Pass args for debugging
                            );
                            return wrapResultIfRpcTarget(result, durableObjectTarget);
                        }
                        const result = await originalMethod.apply(thisContext, args);
                        return wrapResultIfRpcTarget(result, durableObjectTarget);
                    },
                });
            }

            return durableObjectTarget[propertyName];
        },
    });
}

export function cloudflareDurableObjectWrapper(config, clazz, name) {
    return class extends clazz {
        constructor(ctx, env) {
            super(ctx, env);
            this.name = name;
            this.serviceName = config.serviceName;
            this.version = config.data.version;

            this.tracerConfig = {
                ...config,
                apiKey: this.env?.HONEYCOMB_API_KEY || config.apiKey,
                dataset: this.env?.HONEYCOMB_DATASET || config.dataset,
            };

            this.skipTrace = !this.tracerConfig.apiKey || !this.tracerConfig.dataset;

            return wrapServerDurableRPC(this);
        }

        async fetch(request) {
            request.tracer = request.tracer || new DurableObjectTracer(request, this.tracerConfig, name, this.ctx.id);
            const context = await createContext(request, this.env, this.ctx, this.version);
            if (this.skipTrace) {
                return super.fetch(request, context);
            }

            context.storage = wrapStateStorage(context, this.ttlMs);

            // TODO/FIXME: caches cannot be wrapped for every request.
            // TODO: wrap the dependencies, but support concurrent requests?
            // globalThis.caches = wrapCaches(tracer);
            // const wrappedEnv = wrapEnv(tracer, this.env);

            return contextStore.run(context, async () => {
                wrapConsole();
                try {
                    const result = await super.fetch(request, context);
                    context.tracer.finish(result);
                    return result;
                } catch (err) {
                    context.tracer.finish(undefined, err);
                    throw err;
                } finally {
                    // NOTE: This waitUntil is not wrapped.
                    this.ctx.waitUntil(context.tracer.executeWaitUntil(this.env));
                }
            });
        }

        async alarm() {
            if (this.skipTrace) {
                const context = await createContext(null, this.env, this.ctx);
                return super.alarm(context);
            }

            const config2 = {
                serviceName: 'durable-object-alarm',
                data: { durable_object: { id: this.ctx.id.toString(), name: this.ctx.name } },
                apiKey: this.env.HONEYCOMB_API_KEY,
                dataset: this.env.HONEYCOMB_DATASET,
            };
            const tracer = new Tracer(
                {
                    name: `alarm`,
                    trace_context: TraceContext.newTraceContext(),
                    service: {
                        name: 'durable-object-alarm',
                    },
                },
                config2,
            );
            const context = await createContext({ tracer }, this.env, this.ctx);
            context.storage = wrapStateStorage(context, this.ttlMs);
            return contextStore.run(context, async () => {
                wrapConsole();
                try {
                    const result = await super.alarm(context);
                    context.tracer.finish();
                    return result;
                } catch (err) {
                    context.tracer.finish(undefined, err);
                    throw err;
                } finally {
                    // NOTE: This waitUntil is not wrapped.
                    this.ctx.waitUntil(context.tracer.executeWaitUntil(this.env));
                }
            });
        }
    };
}
