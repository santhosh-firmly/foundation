import { verifyIdentityServiceToken, getClaims } from './jwt.js';
import { getAuthorizationHeader, getIssuerFromUnverifiedClaims, getIdentityServiceIssuer, assertClaims } from './auth-utils.js';
import { InvalidToken } from '../errors.js';

export default class AppDeviceAuth {
    static async auth(context) {
        const jwt = getAuthorizationHeader(context);
        if (getIssuerFromUnverifiedClaims(jwt) !== getIdentityServiceIssuer()) {
            throw InvalidToken;
        }
        context.app_claims = await verifyIdentityServiceToken(jwt);
        context.app_claims = getClaims(jwt);
        assertClaims(context.app_claims, ['appid', 'aud', 'deviceid']);
    }
}
