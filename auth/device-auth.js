import { getCookieValue } from '../clients/cookie-manager.js';
import { ErrorInvalidToken } from '../errors.js';

import { getAuthorizationHeader, assertClaims } from './auth-utils.js';
import { verifyIdentityServiceToken } from './jwt.js';

export const DEVICE_COOKIE_NAME = 'fsession_v2';

export default async function deviceAuth(context) {
    let jwt;
    try {
        jwt = getAuthorizationHeader(context);
    } catch (ignored) {
        /* empty */
    }

    if (!jwt) {
        jwt = getCookieValue(context, DEVICE_COOKIE_NAME);
    }

    if (!/(^[\w-]*\.[\w-]*\.[\w-]*$)/.test(jwt)) {
        throw ErrorInvalidToken;
    }

    context.authToken = jwt;
    context.authInfo = await verifyIdentityServiceToken(context, jwt);
    context.authInfo.authName = 'device';
    assertClaims(context.authInfo, ['appid', 'deviceid']);
}
