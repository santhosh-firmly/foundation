import { verifyIdentityServiceToken, getClaims } from './jwt.js';
import AuthUtils from './auth-utils.js';
import Errors from '../errors.js';

export default class AppDeviceAuth {
    static async auth(context) {
        const jwt = AuthUtils.getAuthorizationHeader(context);
        if (AuthUtils.getIssuerFromUnverifiedClaims(jwt) !== AuthUtils.getIdentityServiceIssuer()) {
            throw Errors.InvalidToken;
        }
        context.app_claims = await verifyIdentityServiceToken(jwt);
        context.app_claims = getClaims(jwt);
        AuthUtils.assertClaims(context.app_claims, ['appid', 'aud', 'deviceid']);
    }
}
