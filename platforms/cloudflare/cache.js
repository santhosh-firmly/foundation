import { getInstanceId, incrementAndGetTotalRequests } from './common.js';

export async function getFromCache(context, cacheTtl) {
    if (cacheTtl) {
        const cache = context.caches.default;
        let matchedResponse = await cache.match(context.request);
        if (matchedResponse) {
            matchedResponse = new Response(matchedResponse.body, matchedResponse);
            matchedResponse.headers.set('x-firmly-instance', getInstanceId());
            matchedResponse.headers.set('x-firmly-count', incrementAndGetTotalRequests());
            matchedResponse.headers.set('x-firmly-version', context.appVersion);
            matchedResponse.headers.delete('cf-cache-status');
            return matchedResponse;
        }

        context.cacheResult = 'MISS';
        context.res.headers['Cache-Control'] = `s-maxage=${cacheTtl}`;
    }

    return null;
}

export async function saveToCache(context, cacheTtl, response) {
    if (cacheTtl) {
        const cache = context.caches.default;
        const responseToCache = response.clone();
        // Cache this response with HIT in the header for when it is served from cache
        responseToCache.headers.set('x-firmly-cache', 'HIT');
        context.ctx.waitUntil(() => cache.put(context.request, responseToCache));
    }
}
