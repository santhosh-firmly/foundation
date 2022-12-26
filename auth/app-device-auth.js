import { verifyIdentityServiceToken } from './jwt.js';
import { getAuthorizationHeader, assertClaims } from './auth-utils.js';

export default async function appDeviceAuth(context) {
    const jwt = getAuthorizationHeader(context);
    context.app_claims = await verifyIdentityServiceToken(context, jwt);
    assertClaims(context.app_claims, ['appid', 'aud', 'deviceid']);
}
