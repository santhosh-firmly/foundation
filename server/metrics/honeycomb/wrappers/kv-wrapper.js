function createTraceData(key, value, options) {
    const traceData = { key, size: value ? value.length : 0 };
    const now = new Date();

    if (options.expiration) {
        const expiration = new Date(options.expiration);
        traceData.expiration_absolute = expiration.toISOString();
        traceData.expiration_relative = (expiration - now) / 1000;
    }

    if (options.expirationTTL) {
        const expiration = new Date(now.getTime() + options.expirationTTL * 1000);
        traceData.expirationTTL_absolute = expiration.toISOString();
        traceData.expirationTTL_relative = options.expirationTTL;
    }

    return traceData;
}

function addResultData(childSpan, propName, key, result, traceData) {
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
}

function createMethodProxy(tracer, kvName, kv, propName, innerTarget) {
    return new Proxy(innerTarget, {
        apply: async (innerTarget, thisArg, argArray) => {
            const [key, value, options = {}] = argArray;
            const childSpan = tracer.startChildSpan(kvName, `KV ${propName}`);

            try {
                childSpan.addData({ event: 'KV access started', key });
                const traceData = createTraceData(key, value, options);
                const result = await Reflect.apply(innerTarget, kv, argArray);

                addResultData(childSpan, propName, key, result, traceData);
                childSpan.addData({ event: 'KV access finished', key, result });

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

export function wrapKV(tracer, kvName, kv) {
    return new Proxy(kv, {
        get: (target, propName) => {
            if (target[propName]) {
                return createMethodProxy(tracer, kvName, kv, propName, target[propName]);
            }
            return undefined;
        },
    });
}
