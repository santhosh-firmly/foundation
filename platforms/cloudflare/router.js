import { filterObjectBy } from '../../utils/dash.js';

let totalRequests = 0;

export async function parseRequestBody(request) {
    try {
        const { headers } = request;
        const contentLength = headers.get('content-length') || 0;
        if (!contentLength) {
            return null;
        }

        const contentType = headers.get('content-type') || '';

        if (contentType.startsWith('application/json')) {
            return await request.json();
        }

        if (contentType.startsWith('application/text')) {
            return await request.text();
        }

        if (contentType.startsWith('text/html')) {
            return await request.text();
        }

        if (contentType.includes('form')) {
            const formData = await request.formData();
            /* eslint-disable no-param-reassign */
            return formData.entries().reduce((body, [key, value]) => {
                body[key] = value;
                return body;
            }, {});
            /* eslint-enable no-param-reassign */
        }

        // Perhaps some other type of data was submitted in the form
        // like an image, or some other binary data.
        // TODO: Throw unsupported content type error.
        return await request.text();
    } catch (e) {
        console.log(e);
        throw {
            code: 422,
            error: 'InvalidInputBody',
            description: 'The body is not processable',
        };
    }
}

export async function createContext(request, env, ctx, appVersion) {
    return {
        request,
        req: {
            body: await parseRequestBody(request),
            // Async getter has an issue that needs to be fixed
            // get body() {
            //     // This IFFE is needed to have an async getter
            //     return (async () => {
            //         delete this.body;
            //         this.body = await parseRequestBody(request);
            //         return this.body;
            //     })();
            // },
            params: request.params || {},
            query: request.query || {},
            headers: new Proxy(
                {}, {
                    get: (_, headerName) => request.headers.get(headerName),
                },
            ),
        },
        res: {
            headers: {},
        },
        env,
        ctx,
        appVersion,
    };
}

export async function formatResponse(context) {
    const { res } = context;
    let body;
    const headers = filterObjectBy({
        'x-firmly-count': ++totalRequests,
        'x-firmly-version': context.appVersion,
        'x-firmly-cache': context.cacheResult,
        Vary: 'Accept-Encoding',
        ...res.headers,
    });

    if (typeof res.body === 'object') {
        body = JSON.stringify(res.body);
        headers['content-type'] = 'application/json;charset=UTF-8';
    } else {
        body = res.body;
    }

    return new Response(body, { status: res.status, headers });
}

export async function getFromCache(context, cacheTtl) {
    if (cacheTtl) {
        const cache = caches.default;
        let matchedResponse = await cache.match(context.request);
        if (matchedResponse) {
            matchedResponse = new Response(matchedResponse.body, matchedResponse);
            matchedResponse.headers.set('x-firmly-count', ++totalRequests);
            matchedResponse.headers.delete('cf-cache-status');
            return matchedResponse;
        }

        context.cacheResult = 'MISS';
        context.res.headers['Cache-Control'] = `s-maxage=${cacheTtl}`;
    }

    return null;
}

export async function saveToCache(context, cacheTtl, request, response) {
    if (cacheTtl) {
        const cache = caches.default;
        const responseToCache = response.clone();
        // const responseToCache = new Response(response.body, response);
        // Cache this response with HIT in the header for when it is served from cache
        responseToCache.headers.set('x-firmly-cache', 'HIT');
        context.ctx.waitUntil(cache.put(request, responseToCache));
    }
}
