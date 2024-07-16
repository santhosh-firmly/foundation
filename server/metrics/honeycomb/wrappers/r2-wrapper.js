export function wrapR2(tracer, r2Name, r2) {
    return new Proxy(r2, {
        get: (target, propName) => {
            if (typeof target[propName] === 'function') {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        // Extract arguments
                        const [bucket, key, ...options] = argArray;
                        const childSpan = tracer.startChildSpan(r2Name, `R2 ${propName}`);

                        try {
                            // Add initial span data
                            childSpan.addData({ event: 'R2 access started', bucket, key });

                            // Call the original method
                            const result = await Reflect.apply(innerTarget, r2, argArray);

                            // Add data to the span based on the result of the method call
                            if (propName === 'getObject') {
                                childSpan.addData({
                                    key,
                                    exists: !!result,
                                    size: result ? result.Body.length : 0,
                                });
                            } else if (propName === 'putObject') {
                                const size = options[0]?.Body?.length || 0;
                                childSpan.addData({ key, size });
                            } else if (propName === 'deleteObject') {
                                childSpan.addData({ key });
                            }

                            // Add final span data
                            childSpan.addData({ event: 'R2 access finished', key, result });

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
