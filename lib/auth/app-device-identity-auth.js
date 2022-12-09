import { verifyIdentityServiceToken } from '../utils/jwt.js';
import AuthUtils from './auth-utils.js';
import Errors from '../errors.json' assert { type: 'json' };

export default class AppDeviceIdentityAuth {
    static async auth(context) {
        const jwt = AuthUtils.getAuthorizationHeader(context);
        if (AuthUtils.getIssuerFromUnverifiedClaims(jwt) !== AuthUtils.getIdentityServiceIssuer()) {
            throw Errors.InvalidToken;
        }
        context.app_claims = await verifyIdentityServiceToken(jwt);
        AuthUtils.assertClaims(context.app_claims, ['appid', 'aud', 'deviceid', 'sub']);
    }
}
