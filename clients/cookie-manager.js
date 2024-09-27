import { ErrorMissingRequiredCookie } from '../errors.js';
import { getLogger } from '../utils/log.js';

const logger = getLogger('CookieManager');

export const BROWSER_WINDOW_COOKIE_NAME = 'fbwindow';

export function getCookieValue(context, cookieName) {
    const cookie = context.request?.headers?.get?.('cookie');
    const cookieValue = cookie?.match?.(new RegExp(`${cookieName}=([^;]+)`))?.[1];
    if (cookieValue) {
        return decodeURIComponent(cookieValue);
    }

    return null;
}

export function extractCookieName(cookie) {
    return cookie?.split('=')[0];
}

export function extractCookieValue(cookie) {
    return cookie?.split(/=([^;]+);?/s)?.[1];
}

export function getCookieSLDomain(context) {
    return `.${new URL(context.request.url).hostname.split('.').slice(-2).join('.')}`;
}

export function encodeCookie(cookieName, cookieValue, { maxAge, domain, path, sameSite, httpOnly, secure } = {}) {
    const cookieParts = [`${cookieName}=${encodeURIComponent(cookieValue)}`];

    if (maxAge) {
        cookieParts.push(`Max-Age=${maxAge}`);
    }
    if (domain) {
        cookieParts.push(`Domain=${domain}`);
    }
    if (path) {
        cookieParts.push(`Path=${path}`);
    }
    if (sameSite) {
        if (sameSite !== 'Strict' && sameSite !== 'Lax' && sameSite !== 'None') {
            throw new Error('Invalid SameSite value. valid values are (Strict, Lax, None)', sameSite);
        }
        cookieParts.push(`SameSite=${sameSite}`);
    }
    if (httpOnly) {
        cookieParts.push(`httpOnly`);
    }
    if (secure) {
        cookieParts.push(`Secure`);
    }

    return cookieParts.join('; ');
}

const onMissingRequiredCookieDefault = () => {
    logger.warn('Missing a required cookie');
    throw ErrorMissingRequiredCookie;
};

export function extractCookies(
    cookies,
    { required, optional = [] },
    { onMissingRequiredCookie } = { onMissingRequiredCookie: onMissingRequiredCookieDefault },
) {
    const extractedCookies = {};

    if (!cookies) {
        if (required?.length) {
            onMissingRequiredCookie();
        }

        logger.warn('The cookies param should be provided');
        return extractedCookies;
    }

    // Extract required cookies
    required?.forEach((requiredCookie) => {
        const selectedCookies = cookies.filter((c) => extractCookieName(c) === requiredCookie || c.startsWith(requiredCookie));
        if (!selectedCookies.length) {
            onMissingRequiredCookie();
        }
        selectedCookies.forEach((cookie) => {
            if (!extractedCookies[extractCookieName(cookie)]) {
                extractedCookies[extractCookieName(cookie)] = extractCookieValue(cookie) ?? '';
            }
        });
    });

    // Extract optional cookies
    optional.forEach((optionalCookie) => {
        const cookie = cookies.find((c) => extractCookieName(c) === optionalCookie);
        if (cookie) {
            extractedCookies[extractCookieName(cookie)] = extractCookieValue(cookie) ?? '';
        }
    });

    return extractedCookies;
}
