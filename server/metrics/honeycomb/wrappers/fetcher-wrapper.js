export function wrapFetcher(tracer, bindingName, binding, bindingType, additionalData) {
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
                if (additionalData) {
                    childSpan.addData(additionalData);
                }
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
