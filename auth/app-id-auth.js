import { accessData } from '../data-management/data-accessor.js';
import { ErrorInvalidAppId } from '../errors.js';

import { getAppIdHeader } from './auth-utils.js';

export default async function appIdAuth(context, appIdParam) {
    const appId = appIdParam || context.req.query?.appId || getAppIdHeader(context);
    if (appId && appId.length > 512) {
        throw ErrorInvalidAppId;
    }

    const appIdInfo = await accessData(context, 'app_identifiers', appId);
    if (!appIdInfo) {
        throw ErrorInvalidAppId;
    }

    context.authInfo = {
        authName: 'appId',
        appid: appIdInfo.clientId,
        sub: appIdInfo.subject,
        disableOrderSaving: appIdInfo.disableOrderSaving,
        saveThankYouPageContent: appIdInfo.saveThankYouPageContent,
        partnerTokenExpiration: appIdInfo.partnerTokenExpiration,
        legoType: appIdInfo.legoType,
        performSessionTransferAsync: appIdInfo.performSessionTransferAsync,
    };
}
