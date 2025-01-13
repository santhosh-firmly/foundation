import { getInstanceId } from '../platforms/cloudflare/common.js';
import { getLogger } from '../utils/log.js';

import { getHoneyCombTrace, getHoneyCombWithFilter } from './common.js';

const logger = getLogger('OpsGenie');

export const AlertPriority = {
    MerchantIntegrationUnavailable: 'P1',
    InternalServerError: 'P1',
    AlertableResponse: 'P2',
    PriceError: 'P3',
    UnexpectedErrorForRoute: 'P5',
    Unknown: 'P5',
};

function getPriorityByAlertType(alertType) {
    return AlertPriority[alertType] || 'P1';
}

async function getUniqueAlertKey(context, { alertType, scope, methodName, message, errorThrown, responseError }, routeName) {
    const key = `${alertType}_${scope || ''}_${methodName || ''}_${message || ''}_${errorThrown || ''}_${context.domain || ''}_${responseError?.error || ''}_${responseError?.code || ''}_${routeName || ''}`;
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)); // We have it since genie has a max length of 512
    const encodedKey = btoa(String.fromCharCode(...new Uint8Array(hash)));
    logger.debug('Unique key for genie', key, encodedKey);
    return encodedKey;
}

export async function postAlertToOpsgenie(context, opts) {
    try {
        if (!context.env.GENIE_KEY) {
            return;
        }

        const routeName = context.route?.name;

        const priority = getPriorityByAlertType(opts.alertType);
        const alertDedupKey = await getUniqueAlertKey(context, opts, routeName);
        context.tracer?.addData?.({
            alert_dedup_key: alertDedupKey,
        });

        const partner = context.authInfo?.sub || context.partner;
        const deviceId = context.authInfo?.deviceid || context.device_id;

        let { description } = opts;
        if (opts.errorThrown instanceof Error) {
            // Code error with a stack
            description = `Error: ${opts.errorThrown}\n`;
            description += `Stack: ${opts.errorThrown.stack}`;
        }

        const message = `${opts.alertType}: ${context.domain || ''} ${context.route?.name}`.trim();

        const response = await context.fetch('https://api.opsgenie.com/v2/alerts', {
            name: 'opsgenie-create-alert',
            method: 'POST',
            body: JSON.stringify({
                message, // 130 characters
                alias: alertDedupKey, // 512 - alert deduplication
                description, // 15000 characters
                tags: [
                    // 20 x 50 characters
                    context.appName,
                    partner,
                    context.domain,
                    context.route?.name,
                ],
                details: {
                    // 8000 characters in total
                    // Application
                    Application: context.appName,
                    Version: context.appVersion,
                    Instance: getInstanceId(),
                    Platform: context.platform,
                    Domain: context.domain,
                    RayID: context.request?.headers.get('cf-ray'),

                    // User/Session
                    Partner: partner,
                    'Device ID': deviceId,

                    // HTTP route
                    'Route Name': routeName,
                    'Route Path': context.route?.path,

                    // Request
                    'Request URL': context.request?.url,
                    'Request Method': context.req?.method,
                    'Request Params':
                        context.req?.params ?
                            Object.entries(context.req?.params)
                                .map(([key, value]) => `${key}=${value}`)
                                .join('; ')
                        :   undefined,

                    // Response error
                    'Response Code': context.res?.body?.code,
                    'Response Error': context.res?.body?.error,
                    'Response Error Description': context.res?.body?.description,

                    // Useful links
                    Trace: getHoneyCombTrace(context),
                    'Traces from same device': getHoneyCombWithFilter(context, { device_id: deviceId }),
                    'Traces from same alert': getHoneyCombWithFilter(context, { alert_dedup_key: alertDedupKey }),
                    'Traces from same domain': getHoneyCombWithFilter(context, { domain: context.domain }),
                    'Traces from same partner': getHoneyCombWithFilter(context, { partner: context.authInfo?.sub }),
                },
                entity: context.route?.name, // 512 characters
                source: context.authInfo?.sub, // 100 characters.
                priority, // P1, P2, P3, P4 and P5
            }),
            headers: {
                authorization: `GenieKey ${context.env.GENIE_KEY}`,
                'content-type': 'application/json',
            },
        });

        if (response.status >= 300) {
            logger.error('Failed to post alert to OpsGenie', response.status, await response.text());
        }
    } catch (e) {
        logger.error('ALERT - Error while calling OpsGenie', e instanceof Error ? JSON.stringify(e, Object.getOwnPropertyNames(e)) : e);
    }
}
