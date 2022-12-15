import { verifyIdentityServiceToken, verifyAdToken } from './jwt.js';
import {
    getAuthorizationHeader,
    getIssuerFromUnverifiedClaims,
    getAzureADIssuer,
    getIdentityServiceIssuer,
    assertClaims,
} from './auth-utils.js';
import { InvalidToken } from '../errors.js';

export default async function appOrDeviceAuth(context) {
    const jwt = getAuthorizationHeader(context);
    switch (getIssuerFromUnverifiedClaims(jwt)) {
        case getAzureADIssuer(context):
            context.app_claims = await verifyAdToken(context, jwt, context.env.ServiceAzureADAppId);
            assertClaims(context.app_claims, ['appid', 'aud'], (context.env.IdentityRequiredGroupClaims || '').split('|'));
            break;
        case getIdentityServiceIssuer(context):
            context.app_claims = await verifyIdentityServiceToken(context, jwt);
            assertClaims(context.app_claims, ['appid', 'aud', 'deviceid']);
            break;
        default:
            throw InvalidToken;
    }
}
