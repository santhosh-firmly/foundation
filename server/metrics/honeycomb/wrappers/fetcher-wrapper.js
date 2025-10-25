function proxyFetcher(binding, bindingName, tracer, bindingType, additionalData) {
    return new Proxy(binding.fetch, {
        apply: async (fetchFunction, thisArg, fetchArgs) => {
            const [input, init] = fetchArgs;
            const request = new Request(input, init);
            let name = bindingName;
            if (init?.name) {
                name += `_${init.name}`;
            } else if (input?.name) {
                name += `_${input.name}`;
            }
            const childSpan = tracer.startChildSpan(name, bindingType);

            const traceHeaders = childSpan.eventMeta.trace.getHeaders();
            request.headers.set('traceparent', traceHeaders.traceparent);
            if (traceHeaders.tracestate) {
                request.headers.set('tracestate', traceHeaders.tracestate);
            }

            childSpan.addRequest(request);
            if (additionalData) {
                childSpan.addData(additionalData);
            }
            try {
                const result = await Reflect.apply(fetchFunction, binding, [request]);
                childSpan.addResponse(result);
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

function proxyRPC(binding, bindingName, tracer, methodName) {
    return new Proxy(binding[methodName], {
        apply: async (rpcMethod, thisArg, methodArgs) => {
            const span = tracer.startChildSpan(`rpc-${methodName}`, bindingName);
            span.addData({
                binding_name: bindingName,
                method_name: methodName,
                args_length: methodArgs.length,
            });

            try {
                return await Reflect.apply(rpcMethod, binding, methodArgs);
            } catch (error) {
                span.addData({
                    exception: error,
                });
                throw error;
            } finally {
                span.finish();
            }
        },
    });
}

export function wrapFetcher(tracer, bindingName, binding, bindingType, additionalData) {
    return new Proxy(binding, {
        get: (target, propertyName) => {
            if (typeof target[propertyName] === 'function') {
                if (propertyName === 'fetch') {
                    return proxyFetcher(target, bindingName, tracer, bindingType, additionalData);
                }

                if (!['toJSON', 'toString', 'inspect'].includes(propertyName)) {
                    // This is likely to be a RPC method.
                    return proxyRPC(target, bindingName, tracer, propertyName);
                }
            }

            return target[propertyName];
        },
    });
}
