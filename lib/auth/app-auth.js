import { verifyAdToken } from './jwt.js';
import { getAuthorizationHeader, getIssuerFromUnverifiedClaims, getAzureADIssuer, assertClaims } from './auth-utils.js';
import { InvalidToken } from '../errors.js';

export default class AppAuth {
    static async auth(context) {
        const jwt = getAuthorizationHeader(context);
        //  Verify the Azure v1 token.
        //  TODO:  Needs  to migrate to v2 when there is a suitable nodejs lib.
        if (getIssuerFromUnverifiedClaims(jwt) !== getAzureADIssuer()) {
            throw InvalidToken;
        }
        context.app_claims = await verifyAdToken(jwt, process.env.ServiceAzureADAppId);
        assertClaims(context.app_claims, ['appid', 'aud'], (process.env.IdentityRequiredGroupClaims || '').split('|'));
    }
}
