export function wrapKV(tracer, kvName, kv) {
    return new Proxy(kv, {
        get: (target, propName) => {
            if (target[propName]) {
                return new Proxy(target[propName], {
                    apply: async (innerTarget, thisArg, argArray) => {
                        const [key] = argArray;
                        const childSpan = tracer.startChildSpan(kvName, `KV ${propName}`);
                        try {
                            // TODO: Add span event mentioning KV access started, add kv key
                            const result = await Reflect.apply(innerTarget, kv, argArray);
                            if (propName === 'get') {
                                childSpan.addData({
                                    key,
                                    exists: !!result,
                                });
                            } else if (propName === 'put' || propName === 'delete') {
                                childSpan.addData({
                                    key,
                                });
                            }
                            // TODO: Add span event mentioning if the KV exists or not and the whole KV key.
                            return result;
                        } catch (reason) {
                            childSpan.addData({ key, exception: reason });
                            throw reason;
                        } finally {
                            childSpan.finish();
                        }
                    },
                });
            }

            return undefined;
        },
    });
}
