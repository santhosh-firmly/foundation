import { verifyIdentityServiceToken } from './jwt.js';
import { getAuthorizationHeader, assertClaims } from './auth-utils.js';
import { ErrorInvalidToken } from '../errors.js';

export const DEVICE_COOKIE_NAME = 'fsession';

export function getCookieValue(context, cookieName = DEVICE_COOKIE_NAME) {
    const cookie = context.request?.headers?.get?.('cookie');
    const cookieValue = cookie?.match?.(new RegExp(`${cookieName}=([^;]+)`))?.[1];
    if (cookieValue) {
        return decodeURIComponent(cookieValue);
    }

    return null;
}

export default async function deviceAuth(context) {
    let jwt = getCookieValue(context);
    if (!jwt) {
        jwt = getAuthorizationHeader(context);
    }

    if (!/(^[\w-]*\.[\w-]*\.[\w-]*$)/.test(jwt)) {
        throw ErrorInvalidToken;
    }

    context.authInfo = await verifyIdentityServiceToken(context, jwt);
    assertClaims(context.authInfo, ['appid', 'deviceid']);
}
