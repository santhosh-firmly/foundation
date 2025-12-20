export function wrapR2(tracer, r2Name, r2) {
    return new Proxy(r2, {
        get: (target, propName) => {
            if (typeof target[propName] === 'function') {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        // Extract arguments
                        const [key, ...options] = argArray;
                        const childSpan = tracer.startChildSpan(r2Name, `R2 ${propName}`);

                        try {
                            // Call the original method
                            const result = await Reflect.apply(innerTarget, r2, argArray);

                            // Add data to the span based on the result of the method call
                            if (propName === 'get') {
                                childSpan.addData({
                                    key,
                                    exists: !!result,
                                    size: result ? result.Body.length : 0,
                                });
                            } else if (propName === 'put') {
                                const size = options[0]?.Body?.length || 0;
                                childSpan.addData({ key, size });
                            } else if (propName === 'delete') {
                                childSpan.addData({ key });
                            }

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
