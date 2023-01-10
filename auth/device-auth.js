import { verifyIdentityServiceToken } from './jwt.js';
import { getAuthorizationHeader, assertClaims } from './auth-utils.js';
import { InvalidToken } from '../errors.js';

export default async function deviceAuth(context) {
    const jwt = getAuthorizationHeader(context);
    if (!/(^[\w-]*\.[\w-]*\.[\w-]*$)/.test(jwt)) {
        throw InvalidToken;
    }

    context.authInfo = await verifyIdentityServiceToken(context, jwt);
    assertClaims(context.authInfo, ['appid', 'deviceid']);
}
