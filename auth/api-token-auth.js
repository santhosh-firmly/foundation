import { InvalidAPIToken } from '../errors.js';
import { getAuthorizationHeader } from './auth-utils.js';

export default async function apiTokenAuth(context) {
    const token = getAuthorizationHeader(context);

    if (token && token.length > 512) {
        throw InvalidAPIToken;
    }

    const tokenInfo = await context.env.api_token?.get?.(token, { type: 'json' });
    if (!tokenInfo) {
        throw InvalidAPIToken;
    }

    // We were using the clientId as the appid in the Azure environment. clientId refers to the azure account id.
    // the appid is primarily used for the user and orders partition in identity, profile and store service.
    // the appid is nothing but tenant separation.
    context.authInfo = { appid: tokenInfo.clientId, subject: tokenInfo.subject };
}
