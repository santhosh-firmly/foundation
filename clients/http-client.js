/* eslint-disable no-param-reassign */
import { userAgent } from '../constants.js';
import { buildCookieHeader, updateJar } from '../managers/cookie-manager.js';
import { isDebugMode } from '../utils/debug-utils.js';
import { getLogger } from '../utils/log.js';

const logger = getLogger('HttpClient');

export async function request(
    context,
    {
        name,
        json,
        body,
        method,
        url,
        headers,
        formData,
        proxyThrough,
        noCookieJar = false,
        noUserAgent = false,
        followRedirect = true,
        processResponse = true,
        updateCookieJar = true,
        redirectCount = 0,
        retryCount = 0,
        maxRetryCount = 2,
        ...opts
    },
) {
    if (redirectCount > 10) {
        throw new Error('Too many redirects');
    }

    const finalHeaders = !noUserAgent ?
        {
            'User-Agent': userAgent,
            ...headers,
        } :
        { ...headers };

    if (!noCookieJar) {
        finalHeaders.cookie = await buildCookieHeader(context, url);
    }

    let finalBody;
    if (json) {
        finalBody = JSON.stringify(json);
        finalHeaders['Content-Type'] = 'application/json';
    } else if (formData) {
        finalBody = new URLSearchParams(formData);
        finalHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (body) {
        finalBody = body;
        finalHeaders['Content-Type'] = finalHeaders['Content-Type'] || 'text/plain';
    }

    let fetcher = context.fetch.bind(context.fetch);

    // proxyThrough might change the URL.
    // We must preserve it for cookie management purposes.
    const cookieUrl = url;

    if (proxyThrough) {
        const urlObj = new URL(url);
        finalHeaders['x-firmly-host'] = urlObj.host;
        finalHeaders['x-firmly-key'] = context.env.PROXY_KEY;
        urlObj.host = context.env[`PROXY_${proxyThrough}`];
        // HTTP is not allowed by firmly policies.
        urlObj.protocol = 'https:';
        url = urlObj.toString();
        fetcher = context.env.service_certificate.fetch.bind(context.env.service_certificate);
    }

    // Get debug session ID from incoming request headers or fallback to trace ID
    const debugSessionId = context.req.headers.get('x-firmly-debug-id') || context.tracer?.getTraceId();
    const isDebugging = isDebugMode(context, debugSessionId);

    // Capture request data for debugging
    const requestData = isDebugging ?
        {
            timestamp: new Date().toISOString(),
            method,
            url,
            headers: finalHeaders,
            body: finalBody,
        } :
        null;

    const response = await fetcher(url, {
        name,
        method,
        proxyThrough,
        body: finalBody,
        headers: finalHeaders,
        redirect: 'manual',
        retryCount,
        ...opts,
    });

    // Capture response data for debugging
    if (isDebugging) {
        try {
            const responseData = {
                timestamp: new Date().toISOString(),
                status: response.status,
                headers: Object.fromEntries(response.headers.entries()),
                body: response.headers.get('Content-Type')?.includes('application/json') ?
                    await response.clone().json() :
                    await response.clone().text(),
            };

            // Store request/response pair in Durable Object
            const debuggerDO = context.env.DEBUG_STORE.get(context.env.DEBUG_STORE.idFromString(debugSessionId));
            await debuggerDO.fetch('http://internal/request', {
                method: 'POST',
                body: JSON.stringify({
                    request: requestData,
                    response: responseData,
                }),
            });
        } catch (e) {
            logger.error('request', 'Error storing request/response pair in Durable Object', e);
        }
    }

    if (!noCookieJar && updateCookieJar) {
        await updateJar(context, response, cookieUrl);
    }

    if (followRedirect && response.status >= 300 && response.status < 400) {
        const preserveMethodAndBody = response.status === 307 || response.status === 308;
        let dest = response.headers.get('location');
        if (dest) {
            if (dest.startsWith('/')) {
                dest = `${new URL(url).origin}${dest}`;
            }

            return request(context, {
                name,
                url: dest,
                method: preserveMethodAndBody ? method : 'GET',
                json: preserveMethodAndBody ? json : null,
                body: preserveMethodAndBody ? body : null,
                formData: preserveMethodAndBody ? formData : null,
                headers,
                proxyThrough,
                noCookieJar,
                noUserAgent,
                processResponse,
                updateCookieJar,
                redirectCount: redirectCount + 1,
                ...opts,
            });
        }
    }

    if (!processResponse) {
        return response;
    }

    let jsonResponse;
    if (response.headers.get('Content-Type')?.startsWith?.('application/json')) {
        jsonResponse = response.headers.get('content-length') !== 0 ? await response.json() : {};
    }

    /*
     *Error 500: internal server error
     *Error 520: web server returns an unknown error
     *Error 522: connection timed out
     *Error 524: a timeout occurred
     *check https://developers.cloudflare.com/support/troubleshooting/cloudflare-errors/troubleshooting-cloudflare-5xx-errors/ for more information
     */

    const retryCodes = [500, 522, 524, 520];

    if (!response.status || response.status >= 400) {
        // if you are out of retries or it is not a retriable access code
        if (retryCount >= maxRetryCount || !retryCodes.includes(response.status)) {
            throw {
                statusCode: response.status,
                error: jsonResponse || (await response.text()),
                message: JSON.stringify(jsonResponse),
                headers: response.headers,
            };
        }
        return request(context, {
            name,
            json,
            body,
            method,
            url,
            headers,
            formData,
            proxyThrough,
            noCookieJar,
            noUserAgent,
            followRedirect,
            processResponse,
            updateCookieJar,
            redirectCount,
            retryCount: retryCount + 1,
            maxRetryCount,
        });
    }

    if (jsonResponse) {
        return {
            headers: response.headers,
            json: jsonResponse,
            statusCode: response.status,
        };
    }
    return {
        headers: response.headers,
        body: await response.text(),
        statusCode: response.status,
    };
}

export async function head(context, url, config = {}) {
    return request(context, { method: 'HEAD', url, ...config });
}

export async function post(context, url, config = {}) {
    return request(context, { method: 'POST', url, ...config });
}

export async function get(context, url, config = {}) {
    return request(context, { method: 'GET', url, ...config });
}

export async function put(context, url, config = {}) {
    return request(context, { method: 'PUT', url, ...config });
}

export async function del(context, url, config = {}) {
    return request(context, { method: 'DELETE', url, ...config });
}

export async function patch(context, url, config = {}) {
    return request(context, { method: 'PATCH', url, ...config });
}
