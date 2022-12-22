let totalRequests = 0;

export async function parseRequestBody(request) {
    try {
        const { headers } = request;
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
        throw {
            code: 422,
            error: 'InvalidInputBody',
            description: 'The body is not processable',
        };
    }
}

export async function createContext(request, env, ctx) {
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
    };
}

export async function formatResponse(context) {
    const { res } = context;
    let body;
    let headers;
    if (typeof res.body === 'object') {
        body = JSON.stringify(res.body);
        headers = {
            'content-type': 'application/json;charset=UTF-8',
            'x-firmly-count': totalRequests++,
            ...res.headers,
        };
    } else {
        body = res.body;
        headers = res.headers;
    }

    return new Response(body, { status: res.status, headers });
}

export async function getFromCache(context, cacheTtl) {
    if (cacheTtl) {
        const cache = caches.default;
        const matchedResponse = await cache.match(context.request);
        if (matchedResponse) {
            const newResponse = new Response(matchedResponse.body, matchedResponse);
            newResponse.headers.set('x-firmly-cache', 'HIT');
            return newResponse;
        }

        context.res.headers['x-firmly-cache'] = 'MISS';
        context.res.headers['Cache-Control'] = `s-maxage=${cacheTtl}`;
    }

    return null;
}

export async function saveToCache(context, cacheTtl, request, response) {
    if (cacheTtl) {
        const cache = caches.default;
        context.ctx.waitUntil(cache.put(request, response.clone()));
    }
}
