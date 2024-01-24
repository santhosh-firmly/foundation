import { ErrorInvalidAppId } from '../errors.js';
import { getAppIdHeader } from './auth-utils.js';

export default async function apiappIdAuth(context) {
    const appId = getAppIdHeader(context);

    if (appId && appId.length > 512) {
        throw ErrorInvalidAppId;
    }

    const appIdInfo = await context.env.app_identifiers?.get?.(appId, { type: 'json' });
    if (!appIdInfo) {
        throw ErrorInvalidAppId;
    }

    context.authInfo = {
        appid: appIdInfo.clientId,
        sub: appIdInfo.subject,
        disableOrderSaving: appIdInfo.disableOrderSaving,
        partnerTokenExpiration: appIdInfo.partnerTokenExpiration,
    };
}
