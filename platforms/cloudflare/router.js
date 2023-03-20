import { ErrorInvalidInputBody } from '../../errors.js';
import { filterObjectBy } from '../../utils/dash.js';
import { getInstanceId, incrementAndGetTotalRequests } from './common.js';

// Do not allow body for certain HTTP verbs.
// Reference: https://specs.openstack.org/openstack/api-wg/guidelines/http/methods.html
const METHODS_NOT_ALLOW_BODY = ['GET', 'DELETE', 'TRACE', 'OPTIONS', 'HEAD'];

// Prevents the "Illegal Invocation" error in cloudflare by forcing the fetch to use global as "this".
globalThis.fetch = fetch.bind(globalThis);

export async function parseRequestBody(request) {
    if (METHODS_NOT_ALLOW_BODY.indexOf(request.method) === -1) {
        try {
            const { headers } = request;
            const contentLength = parseInt(headers.get('content-length'), 10) || 0;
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
                return [...formData].reduce((body, [key, value]) => {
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
            throw ErrorInvalidInputBody;
        }
    }

    return null;
}

export async function createContext(request, env, ctx, appVersion) {
    return {
        request,
        tracer: request.tracer,
        fetch: request.tracer?.fetch ? request.tracer.fetch.bind(request.tracer) : fetch,
        req: {
            method: request.method,
            getBody: async () => parseRequestBody(request),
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
        'x-firmly-instance': getInstanceId(),
        'x-firmly-count': incrementAndGetTotalRequests(),
        'x-firmly-version': context.appVersion,
        'x-firmly-cache': context.cacheResult,

        Vary: 'Accept-Encoding',
        ...res.headers,
    });

    if (res.body instanceof Response) {
        return res.body;
    }

    if (res.body !== null && res.body !== undefined && !(res.body instanceof ReadableStream) && typeof res.body === 'object') {
        body = JSON.stringify(res.body);
        headers['content-type'] = 'application/json;charset=UTF-8';
    } else {
        body = res.body;
    }

    return new Response(body, { status: res.status, headers });
}
