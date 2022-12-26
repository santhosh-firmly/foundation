import { getFromCache, saveToCache } from '../platforms/cloudflare/router.js';

export default async function cacheWrapper(context, cacheTtl, supplier) {
    if (!cacheTtl) {
        return supplier();
    }

    let response = await getFromCache(context, cacheTtl);
    if (!response) {
        response = await supplier();
        await saveToCache(context, cacheTtl, context.request, response);
    }

    return response;
}
