/* eslint-disable no-param-reassign */
import { userAgent } from '../constants.js';

const hostnameRegExp = /^(?:https?:\/\/)?(?:[^@/\n]+@)?(?:www\.)?([^:/\n]+)/;

export function getCookiesFromFetchRequestToObject(headers) {
    const obj = {};
    headers
        .getAll('set-cookie')
        .map((c) => c.split(';')[0])
        .forEach((x) => {
            const [key, value] = x.split('=');
            obj[`${key}`] = value;
        });
    return obj;
}

export function getCookiesStringFromObject(obj = {}) {
    let cookies = '';
    for (const key of Object.keys(obj)) {
        cookies += `${key}=${obj[key]}; `;
    }
    return cookies;
}

function updateCookies(currentJar, response) {
    return {
        ...currentJar,
        ...getCookiesFromFetchRequestToObject(response.headers),
    };
}

export async function request(context, { json, body, method, url, headers, formData, noCookieJar = false, redirectCookiesTo }) {
    const contentHeaders =
        json || body ?
            {
                'Content-Type': json ? 'application/json' : 'text/plain',
            } :
            {};
    const autoCookies = {};
    if (!noCookieJar) {
        const jar = (await context.getSessionState()).get('cookieJar') || {};
        const cookieDomain = url.match(hostnameRegExp)[1];
        autoCookies.cookie = getCookiesStringFromObject(jar[cookieDomain]);
    }
    let finalBody;
    if (json) {
        finalBody = JSON.stringify(json);
    } else if (formData) {
        finalBody = new URLSearchParams(formData);
    } else {
        finalBody = body;
    }
    const response = await context.fetch(url, {
        method,
        body: finalBody,
        headers: {
            'User-Agent': userAgent,
            ...contentHeaders,
            ...headers,
            ...autoCookies,
        },
    });

    let jsonResponse;
    if (response.headers.get('Content-Type')?.startsWith?.('application/json')) {
        jsonResponse = await response.json();
    }

    if (!response.ok) {
        throw {
            statusCode: response.status,
            error: jsonResponse,
            message: JSON.stringify(jsonResponse),
        };
    }
    if (!noCookieJar) {
        const checkoutState = await context.getSessionState();
        const jar = checkoutState.get('cookieJar') || {};
        const cookieDomain = redirectCookiesTo || url.match(hostnameRegExp)[1];
        jar[cookieDomain] = updateCookies(jar[cookieDomain], response);
        checkoutState.set('cookieJar', jar);
    }

    if (jsonResponse) {
        return {
            headers: response.headers,
            json: jsonResponse,
        };
    }
    return {
        headers: response.headers,
        body: await response.text(),
    };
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
