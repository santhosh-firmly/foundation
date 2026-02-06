import { ErrorInvalidToken } from '../errors.js';

import { getAuthorizationHeader, getIssuerFromUnverifiedClaims, getAzureADIssuer, assertClaims } from './auth-utils.js';
import { verifyAdToken } from './jwt.js';

export default async function msIdpAuth(context) {
    const jwt = getAuthorizationHeader(context);
    //  Verify the Azure v1 token.
    //  TODO:  Needs  to migrate to v2 when there is a suitable nodejs lib.
    if (getIssuerFromUnverifiedClaims(jwt) !== getAzureADIssuer(context)) {
        throw ErrorInvalidToken;
    }
    context.authInfo = await verifyAdToken(context, jwt, context.env.ServiceAzureADAppId);
    context.authInfo.authName = 'azureAD';
    assertClaims(context.authInfo, ['appid', 'aud'], (context.env.IdentityRequiredGroupClaims || '').split('|'));
}
