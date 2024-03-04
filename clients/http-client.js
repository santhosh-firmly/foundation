/* eslint-disable no-param-reassign */
import { userAgent } from '../constants.js';

const hostnameRegExp = /^(?:https?:\/\/)?(?:[^@/\n]+@)?(?:www\.)?([^:/\n]+)/;

export function getDomain(url) {
    return url.match(hostnameRegExp)[1];
}

export function getCookiesFromFetchHeadersArray(headersArray) {
    const obj = {};
    headersArray.forEach((x) => {
        const [key, ...value] = x.split('=');
        obj[`${key}`] = value.join('=');
    });
    return obj;
}

export function getCookiesFromFetchRequestToObject(headers) {
    return getCookiesFromFetchHeadersArray(headers.getAll ? headers.getAll('set-cookie') : headers.getSetCookie());
}

export function getCookiesStringFromObject(obj = {}) {
    return Object.entries(obj)
        .map(([key, value]) => `${key}=${value.split(';')[0]}`)
        .join('; ');
}

function updateCookies(currentJar, response) {
    return {
        ...currentJar,
        ...getCookiesFromFetchRequestToObject(response.headers),
    };
}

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
        redirectCookiesTo,
        followRedirect = true,
        processResponse = true,
        updateCookieJar = true,
        redirectCount = 0,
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

    const cookieDomain = getDomain(url);
    if (!noCookieJar) {
        const jar = (await context.getSessionState()).get('cookieJar') || {};
        finalHeaders.cookie = getCookiesStringFromObject(jar[cookieDomain]);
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
        finalHeaders['Content-Type'] = 'text/plain';
    }

    let fetcher = context.fetch.bind(context.fetch);

    if (proxyThrough) {
        const urlObj = new URL(url);
        finalHeaders['x-firmly-host'] = urlObj.host;
        finalHeaders['x-firmly-key'] = context.env.PROXY_KEY;
        urlObj.host = context.env[`PROXY_${proxyThrough}`];
        url = urlObj.toString();
        fetcher = context.env.service_certificate.fetch.bind(context.env.service_certificate);
    }

    const response = await fetcher(url, {
        name,
        method,
        proxyThrough,
        body: finalBody,
        headers: finalHeaders,
        redirect: 'manual',
        ...opts,
    });

    if (!noCookieJar && updateCookieJar) {
        const sessionState = await context.getSessionState();
        const jar = sessionState.get('cookieJar') || {};
        const destCookieDomain = redirectCookiesTo || cookieDomain;
        jar[destCookieDomain] = updateCookies(jar[destCookieDomain], response);
        sessionState.set('cookieJar', jar);
    }

    if (followRedirect && response.status >= 300 && response.status < 400) {
        const preserveMethodAndBody = response.status === 307 || response.status === 308;
        const dest = response.headers.get('location');
        if (dest) {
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
                redirectCookiesTo,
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

    if (!response.status || response.status >= 400) {
        throw {
            statusCode: response.status,
            error: jsonResponse || (await response.text()),
            message: JSON.stringify(jsonResponse),
        };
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
