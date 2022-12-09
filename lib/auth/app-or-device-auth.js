import { verifyIdentityServiceToken, verifyAdToken } from '../utils/jwt.js';
import AuthUtils from './auth-utils.js';
import Errors from '../errors.json' assert { type: 'json' };

export default class AppAuth {
    static async auth(context) {
        const jwt = AuthUtils.getAuthorizationHeader(context);
        switch (AuthUtils.getIssuerFromUnverifiedClaims(jwt)) {
            case AuthUtils.getAzureADIssuer():
                context.app_claims = await verifyAdToken(jwt, process.env.ServiceAzureADAppId);
                AuthUtils.assertClaims(context.app_claims, ['appid', 'aud'], (process.env.IdentityRequiredGroupClaims || '').split('|'));
                break;
            case AuthUtils.getIdentityServiceIssuer():
                context.app_claims = await verifyIdentityServiceToken(jwt);
                AuthUtils.assertClaims(context.app_claims, ['appid', 'aud', 'deviceid']);
                break;
            default:
                throw Errors.InvalidToken;
        }
    }
}
