import { getFromCache, saveToCache } from '../platforms/cloudflare/cache.js';

export function alwaysCache(cacheTtl) {
    return async function cacheWrapper(context, supplier) {
        if (!cacheTtl) {
            return supplier();
        }

        let response = await getFromCache(context, cacheTtl);
        if (!response) {
            response = await supplier();
            await saveToCache(context, cacheTtl, response);
        }

        return response;
    };
}
