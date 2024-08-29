import { ErrorStoreUnavailable } from '../errors.js';
import { AlertTypes } from './common.js';
import { postAlertToOpsgenie } from './opsgenie.js';

function getAlertTypeByResponseError(responseError) {
    let alertType;
    if (responseError) {
        if (responseError === ErrorStoreUnavailable) {
            alertType = AlertTypes.MerchantIntegrationUnavailable;
        } else if (responseError.status >= 500 || responseError.code >= 500) {
            alertType = AlertTypes.InternalServerError;
        } else {
            alertType = AlertTypes.AlertableResponse;
        }
    }

    return alertType;
}

export function attachAlertFunction(context) {
    context.alert = ({ type, responseError, scope, methodName, message, errorThrown, description }) => {
        const alertType = type || getAlertTypeByResponseError(responseError) || AlertTypes.Unknown;
        context.ctx.waitUntil(() =>
            postAlertToOpsgenie(context, { alertType, scope, methodName, message, errorThrown, description, responseError }),
        );
    };
}
