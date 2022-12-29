import { verifyIdentityServiceToken } from './jwt.js';
import { getAuthorizationHeader, assertClaims } from './auth-utils.js';

export default async function deviceAuth(context) {
    const jwt = getAuthorizationHeader(context);
    context.authInfo = await verifyIdentityServiceToken(context, jwt);
    assertClaims(context.authInfo, ['appid', 'aud', 'deviceid']);
}
