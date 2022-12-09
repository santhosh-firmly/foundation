import { verifyAdToken } from '../utils/jwt.js';
import AuthUtils from './auth-utils.js';
import Errors from '../errors.json' assert { type: 'json' };

export default class AppAuth {
    static async auth(context) {
        const jwt = AuthUtils.getAuthorizationHeader(context);
        //  Verify the Azure v1 token.
        //  TODO:  Needs  to migrate to v2 when there is a suitable nodejs lib.
        if (AuthUtils.getIssuerFromUnverifiedClaims(jwt) !== AuthUtils.getAzureADIssuer()) {
            throw Errors.InvalidToken;
        }
        context.app_claims = await verifyAdToken(jwt, process.env.ServiceAzureADAppId);
        AuthUtils.assertClaims(context.app_claims, ['appid', 'aud'], (process.env.IdentityRequiredGroupClaims || '').split('|'));
    }
}
