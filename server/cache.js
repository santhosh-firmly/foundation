import { getFromCache, saveToCache } from '../platforms/cloudflare/cache.js';

export function alwaysCache(cacheTtl) {
    return async function cacheWrapper(context, supplier) {
        if (!cacheTtl) {
            return supplier();
        }

        let response = await getFromCache(context, cacheTtl);
        if (!response) {
            context.tracer?.addData?.({
                cache: 'MISS',
            });
            response = await supplier();
            await saveToCache(context, cacheTtl, response);
        } else {
            context.tracer?.addData?.({
                cache: 'HIT',
            });
        }

        return response;
    };
}
