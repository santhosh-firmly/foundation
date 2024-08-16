export function wrapKV(tracer, kvName, kv) {
    return new Proxy(kv, {
        get: (target, propName) => {
            if (target[propName]) {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        // Extract arguments and options
                        const [key, value, options = {}] = argArray;
                        const childSpan = tracer.startChildSpan(kvName, `KV ${propName}`);

                        try {
                            // Add initial span data
                            childSpan.addData({ event: 'KV access started', key });

                            // Prepare trace data for TTL options if provided
                            const traceData = { key, size: value ? value.length : 0 };
                            const now = new Date();

                            if (options.expiration) {
                                const expiration = new Date(options.expiration);
                                traceData.expiration_absolute = expiration.toISOString();
                                traceData.expiration_relative = (expiration - now) / 1000; // in seconds
                            }

                            if (options.expirationTTL) {
                                const expiration = new Date(now.getTime() + options.expirationTTL * 1000);
                                traceData.expirationTTL_absolute = expiration.toISOString();
                                traceData.expirationTTL_relative = options.expirationTTL;
                            }

                            // Call the original method
                            const result = await Reflect.apply(innerTarget, kv, argArray);

                            // Add data to the span based on the result of the method call
                            if (propName === 'get') {
                                childSpan.addData({
                                    key,
                                    exists: !!result,
                                    size: result ? JSON.stringify(result).length : 0,
                                });
                            } else if (propName === 'put') {
                                childSpan.addData(traceData);
                            } else if (propName === 'delete') {
                                childSpan.addData({ key });
                            }

                            // Add final span data
                            childSpan.addData({ event: 'KV access finished', key, result });

                            return result;
                        } catch (reason) {
                            // Add exception details to the span if an error occurs
                            childSpan.addData({ key, exception: reason });
                            throw reason;
                        } finally {
                            // Finish the span
                            childSpan.finish();
                        }
                    },
                });
            }

            return undefined;
        },
    });
}
