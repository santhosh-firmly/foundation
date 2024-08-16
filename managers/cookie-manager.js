import { getLogger } from '../utils/log.js';
import { getAllSubdomains, getCookieDomain, getDomain } from '../utils/url.js';

const logger = getLogger('CookieManager');

export function getCookiesStringFromObject(obj = {}) {
    return Object.entries(obj)
        .map(([key, value]) => `${key}=${value?.split(';')[0] || ''}`)
        .join('; ');
}

export function getCookiesFromFetchHeadersArray(headersArray) {
    const obj = {};
    headersArray.forEach((x) => {
        const [key, ...value] = x.split('=');
        obj[`${key}`] = value.join('=');
    });
    return obj;
}

function getCookiesFromFetchRequestToObject(headers) {
    return getCookiesFromFetchHeadersArray(headers.getAll ? headers.getAll('set-cookie') : headers.getSetCookie());
}

export function updateCookies(currentJar, response, requestDomain) {
    const cookies = getCookiesFromFetchRequestToObject(response.headers);
    for (const key of Object.keys(cookies)) {
        const cookie = cookies[key];
        const domain = getCookieDomain(cookie.match(/\bdomain=([^;]+)/i)?.[1]) || requestDomain;
        /* eslint-disable no-param-reassign */
        if (requestDomain.includes(domain)) {
            currentJar[domain] = currentJar[domain] || {};
            currentJar[domain][key] = cookie;
        } else if (domain.startsWith('www.') && domain.includes(requestDomain)) {
            currentJar[requestDomain] = currentJar[requestDomain] || {};
            currentJar[requestDomain][key] = cookie;
        } else {
            logger.warn(`${requestDomain} cannot write cookies to ${domain} jar`);
        }
        /* eslint-enable */
    }
}

export async function buildCookieHeader(context, url) {
    const cookieDomain = getDomain(url);
    const cookieSubdomains = getAllSubdomains(cookieDomain);

    let cookies = '';
    const jar = (await context.getSessionState()).get('cookieJar') || {};
    for (const cookieSubdomain of cookieSubdomains) {
        const subdomainCookies = jar[cookieSubdomain];

        if (subdomainCookies) {
            if (cookies) {
                cookies += '; ';
            }
            cookies += getCookiesStringFromObject(subdomainCookies);
        }
    }

    return cookies;
}

export async function updateJar(context, response, requestUrl) {
    const sessionState = await context.getSessionState();
    const jar = sessionState.get('cookieJar') || {};
    const requestDomain = getDomain(requestUrl);

    // If no current jar was created for the requestDomain, we create an empty one.
    jar[requestDomain] = jar[requestDomain] || {};

    updateCookies(jar, response, requestDomain);
    sessionState.set('cookieJar', jar);
}
