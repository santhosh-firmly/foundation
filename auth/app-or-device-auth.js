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
            context.authInfo = await verifyAdToken(context, jwt, context.env.ServiceAzureADAppId);
            assertClaims(context.authInfo, ['appid', 'aud'], (context.env.IdentityRequiredGroupClaims || '').split('|'));
            break;
        case getIdentityServiceIssuer(context):
            context.authInfo = await verifyIdentityServiceToken(context, jwt);
            assertClaims(context.authInfo, ['appid', 'aud', 'deviceid']);
            break;
        default:
            throw InvalidToken;
    }
}
