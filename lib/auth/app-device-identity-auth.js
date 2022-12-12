import { verifyIdentityServiceToken } from './jwt.js';
import { getAuthorizationHeader, getIssuerFromUnverifiedClaims, getIdentityServiceIssuer, assertClaims } from './auth-utils.js';
import { InvalidToken } from '../errors.js';

export default class AppDeviceIdentityAuth {
    static async auth(context) {
        const jwt = getAuthorizationHeader(context);
        if (getIssuerFromUnverifiedClaims(jwt) !== getIdentityServiceIssuer()) {
            throw InvalidToken;
        }
        context.app_claims = await verifyIdentityServiceToken(jwt);
        assertClaims(context.app_claims, ['appid', 'aud', 'deviceid', 'sub']);
    }
}
