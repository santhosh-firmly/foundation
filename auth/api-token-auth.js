import { accessData } from '../data-management/data-accessor.js';
import { ErrorInvalidAPIToken } from '../errors.js';

import { getAuthorizationHeader } from './auth-utils.js';

export default async function apiTokenAuth(context) {
    const token = getAuthorizationHeader(context);
    if (!token || token.length > 512) {
        throw ErrorInvalidAPIToken;
    }

    const tokenInfo = await accessData(context, 'api_token', token);
    if (!tokenInfo) {
        throw ErrorInvalidAPIToken;
    }

    // We were using the clientId as the appid in the Azure environment. clientId refers to the azure account id.
    // the appid is primarily used for the user and orders partition in identity, profile and store service.
    // the appid is nothing but tenant separation.
    context.authInfo = {
        authName: 'apiToken',
        appid: tokenInfo.clientId,
        sub: tokenInfo.subject,
        disableOrderSaving: tokenInfo.disableOrderSaving,
        scopes: Object.keys(tokenInfo).reduce((acc, item) => {
            if (item.startsWith('scope_') && tokenInfo[item] === true) {
                acc.push(item);
            }
            return acc;
        }, []),
    };
}
