import { verifyIdentityServiceToken, verifyAdToken } from './jwt.js';
import {
    getAuthorizationHeader,
    getIssuerFromUnverifiedClaims,
    getAzureADIssuer,
    getIdentityServiceIssuer,
    assertClaims,
} from './auth-utils.js';
import { InvalidToken } from '../errors.js';

export default class AppAuth {
    static async auth(context) {
        const jwt = getAuthorizationHeader(context);
        switch (getIssuerFromUnverifiedClaims(jwt)) {
            case getAzureADIssuer():
                context.app_claims = await verifyAdToken(jwt, process.env.ServiceAzureADAppId);
                assertClaims(context.app_claims, ['appid', 'aud'], (process.env.IdentityRequiredGroupClaims || '').split('|'));
                break;
            case getIdentityServiceIssuer():
                context.app_claims = await verifyIdentityServiceToken(jwt);
                assertClaims(context.app_claims, ['appid', 'aud', 'deviceid']);
                break;
            default:
                throw InvalidToken;
        }
    }
}
