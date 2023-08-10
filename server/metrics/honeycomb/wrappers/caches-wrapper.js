// Keep this statement at the global level to avoid multiple wrappers to affect the caches object.
globalThis.originalCaches = globalThis.originalCaches ?? caches;
globalThis.caches = {
    default: new Proxy(
        {}, {
            get() {
                throw new Error('Do not use the global caches object. Use the interace inside of the context');
            },
        },
    ),
};

export function wrapCaches(tracer) {
    // eslint-disable-next-line no-param-reassign
    tracer.caches = {
        default: {
            match: async (...args) => {
                const [request] = args;
                const childSpan = tracer.startChildSpan('match', 'Cache (default)');
                try {
                    const result = await globalThis.originalCaches.default.match(...args);
                    childSpan.addData({
                        key: request.url,
                        exists: !!result,
                    });
                    return result;
                } catch (reason) {
                    childSpan.addData({ exception: reason });
                    throw reason;
                } finally {
                    childSpan.finish();
                }
            },
            put: async (...args) => {
                const [request] = args;
                const childSpan = tracer.startChildSpan('put', 'Cache (default)');
                try {
                    const result = await globalThis.originalCaches.default.put(...args);
                    childSpan.addData({
                        key: request.url,
                    });
                    return result;
                } catch (reason) {
                    childSpan.addData({ exception: reason });
                    throw reason;
                } finally {
                    childSpan.finish();
                }
            },
        },
    };

    return tracer.caches;
}
