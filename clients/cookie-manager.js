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
    return cookie?.split('=')[0]?.trim();
}

export function extractCookieValue(cookie) {
    return cookie?.split(/=([^;]+);?/s)?.[1]?.trim();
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

const onMissingRequiredCookieDefault = (missingRequiredCookies) => {
    logger.error(`Missing a required cookie(s): ${missingRequiredCookies}`);
    throw ErrorMissingRequiredCookie;
};

export function extractCookies(cookies, { required, optional = [] }, { onMissingRequiredCookie } = { onMissingRequiredCookie: onMissingRequiredCookieDefault }) {
    const extractedCookies = {};

    if (!cookies) {
        if (required?.length) {
            onMissingRequiredCookie();
        }

        logger.warn('The cookies param should be provided');
        return extractedCookies;
    }

    const missingCookies = [];
    // Extract required cookies
    required?.forEach((requiredCookie) => {
        const selectedCookie = cookies.find((c) => extractCookieName(c) === requiredCookie.trim());
        if (!selectedCookie) {
            missingCookies.push(requiredCookie.trim());
        } else {
            extractedCookies[extractCookieName(selectedCookie)] = extractCookieValue(selectedCookie) ?? '';
        }
    });

    if (missingCookies?.length) {
        onMissingRequiredCookie(missingCookies);
    }

    if (optional?.includes('*')) {
        // extract all cookies
        cookies.forEach((cookie) => {
            extractedCookies[extractCookieName(cookie)] = extractCookieValue(cookie) ?? '';
        });
    } else {
        // Extract optional cookies
        optional.forEach((optionalCookie) => {
            const cookie = cookies.find((c) => extractCookieName(c) === optionalCookie.trim());
            if (cookie) {
                extractedCookies[extractCookieName(cookie)] = extractCookieValue(cookie) ?? '';
            }
        });
    }

    return extractedCookies;
}

/**
 * Return the value of a cookie in an encoded cookie string with one or more cookies.
 *
 * @param {String} encodedCookies An encoded cookie string with one or more cookies.
 * @param {String} cookieName The name of cookie that you need the value.
 * @returns String
 */
export function getValueFromEncodedCookie(encodedCookies, cookieName) {
    const pattern = new RegExp(`${cookieName}=([^;]*)`);
    const match = pattern.exec(encodedCookies);
    return match ? match[1] : null;
}
