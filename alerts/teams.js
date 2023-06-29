import { post } from '../clients/http-client.js';
import { getLogger } from '../utils/log.js';

const logger = getLogger('teams');

const ONE_HOUR_IN_SECONDS = 3600;

function buildMessageHeader(request) {
    const type = request.cron ? 'Cron' : 'Request';
    return [
        {
            type: 'TextBlock',
            text: `Error - ${type}`,
            weight: 'Bolder',
            size: 'Default',
            wrap: true,
            style: 'heading',
            color: 'Attention',
        },
    ];
}

function parseParamsFromJson(params) {
    let result = '';
    for (const key in params) {
        if (Object.prototype.hasOwnProperty.call(params, key)) {
            result += `${key}: ${params[key]}  \n`;
        }
    }
    return result;
}

function buildCronDetails(request) {
    return [
        {
            title: 'Time',
            value: request.scheduledTime,
        },
        {
            title: 'Cron',
            value: request.cron,
        },
    ];
}

function buildRequestDetails(context, request) {
    return [
        {
            title: 'Status',
            value: context.res?.status || '',
        },
        {
            title: 'Method',
            value: context.req?.method || '',
        },
        {
            title: 'URL',
            value: request?.url || '',
        },
        {
            title: 'Params',
            value: parseParamsFromJson(context.req?.params),
        },
    ];
}

function buildSpecificErrorDetails(context, request) {
    if (request.scheduleTime && request.cron) {
        return buildCronDetails(request);
    }
    return buildRequestDetails(context, request);
}

function buildBaseErrorDetails(context, error, routeName, appName, appVersion) {
    return [
        {
            title: 'Description',
            value: error?.message || error?.description,
        },
        {
            title: 'Stack',
            value: error?.stack?.replaceAll?.('\n', '  \n'),
        },

        {
            title: 'App Name',
            value: appName,
        },
        {
            title: 'App Version',
            value: appVersion,
        },
        {
            title: 'Environment',
            value: context.env?.FIRMLY_ENV,
        },
        {
            title: 'Route name',
            value: routeName,
        },
    ];
}

function formatErrorDetails(baseErrorDetails, specificErrorDetails) {
    return [
        {
            type: 'Container',
            separator: true,
            items: [
                {
                    type: 'FactSet',
                    facts: [...baseErrorDetails, ...specificErrorDetails].flat().filter((entry) => entry.value),
                },
            ],
        },
    ];
}

function formatLocation(city, regionCode, country) {
    return [city, regionCode, country].filter(Boolean).join(', ');
}

function buildClientInformation(context, request) {
    const clientInformation = [
        {
            title: 'IP',
            value: context.req?.headers?.['CF-Connecting-IP'],
        },
        {
            title: 'Location',
            value: formatLocation(request.cf?.city, request.cf?.regionCode, request.cf?.country),
        },
        {
            title: 'Colo',
            value: request.cf?.colo,
        },
        {
            title: 'Partner',
            value: context.authInfo?.sub,
        },
        {
            title: 'Device Id',
            value: context.authInfo?.deviceid,
        },
        {
            title: 'Trace Id',
            value: context.tracer?.getTraceId?.(),
        },
        {
            title: 'User Agent',
            value: context.req?.headers?.['User-Agent'],
        },
    ].filter((entry) => entry.value);

    if (clientInformation.length > 0) {
        return [
            {
                type: 'Container',
                separator: true,
                items: [
                    {
                        type: 'TextBlock',
                        text: 'For whom it is happening',
                        weight: 'Bolder',
                        wrap: true,
                        size: 'Default',
                        isSubtle: true,
                        color: 'Accent',
                    },
                    {
                        type: 'FactSet',
                        facts: clientInformation,
                    },
                ],
            },
        ];
    }

    return [];
}

function buildTeamsActions(context) {
    const actions = [];
    const traceId = context.tracer?.getTraceId?.();
    const timestampInSeconds = Math.floor((context.tracer?.getTimestamp?.() ?? 0) / 1000);
    const deviceId = context.authInfo?.deviceid;
    const firmlyEnv = context.env?.FIRMLY_ENV;
    const honeycombDataset = context.env?.HONEYCOMB_DATASET;

    if (firmlyEnv && honeycombDataset) {
        if (traceId) {
            // Get 2 hours after the event
            const finalTimestampInSeconds = timestampInSeconds + 2 * ONE_HOUR_IN_SECONDS;
            actions.push({
                type: 'Action.OpenUrl',
                title: 'View Trace',
                // eslint-disable-next-line max-len
                url: `https://ui.honeycomb.io/firmly/environments/${firmlyEnv}/datasets/${honeycombDataset}/trace?trace_id=${context.tracer?.getTraceId?.()}&trace_start_ts=${timestampInSeconds}&trace_end_ts=${finalTimestampInSeconds}`,
            });
        }

        if (deviceId) {
            // Get 2 hours before and 2 hours after the event
            const initialTimestamp = timestampInSeconds - 2 * ONE_HOUR_IN_SECONDS;
            const finalTimestamp = timestampInSeconds + 2 * ONE_HOUR_IN_SECONDS;
            actions.push({
                type: 'Action.OpenUrl',
                title: 'View all entries from this device id',
                // eslint-disable-next-line max-len
                url: `https://ui.honeycomb.io/firmly/environments/${firmlyEnv}/datasets/${honeycombDataset}?query=%7B%22start_time%22%3A${initialTimestamp}%2C%22end_time%22%3A${finalTimestamp}%2C%22granularity%22%3Anull%2C%22breakdowns%22%3A%5B%5D%2C%22calculations%22%3A%5B%5D%2C%22filters%22%3A%5B%7B%22column%22%3A%22device_id%22%2C%22op%22%3A%22%3D%22%2C%22value%22%3A%22${deviceId}%22%7D%5D%2C%22filter_combination%22%3A%22AND%22%2C%22orders%22%3A%5B%5D%2C%22havings%22%3A%5B%5D%2C%22limit%22%3A100%7D`,
            });
        }
    }

    return actions;
}

function buildTeamsMessage(bodies = [], actions = []) {
    return {
        type: 'message',
        attachments: [
            {
                contentType: 'application/vnd.microsoft.card.adaptive',
                contentUrl: null,
                content: {
                    $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
                    type: 'AdaptiveCard',
                    version: '1.5',
                    msteams: {
                        width: 'Full',
                    },
                    body: [...bodies.flat()],
                    actions: [...actions.flat()],
                    padding: 'Small',
                },
            },
        ],
    };
}

export async function postAlertToTeams(context, request, error, routeName, appName, appVersion) {
    const url = context.env?.TEAMS_URL;
    if (!url) {
        logger.error('Teams URL is required to post the alert on Teams');
        return;
    }

    const baseErrorDetails = buildBaseErrorDetails(context, error, routeName, appName, appVersion);
    const specificErrorDetails = buildSpecificErrorDetails(context, request);

    const header = buildMessageHeader(request);
    const details = formatErrorDetails(baseErrorDetails, specificErrorDetails);
    const client = buildClientInformation(context, request);
    const actions = buildTeamsActions(context);
    const teamsMessage = buildTeamsMessage([header, details, client], actions);

    try {
        if (teamsMessage) {
            await post(context, url, {
                name: 'teams-alert',
                json: teamsMessage,
                noCookieJar: true,
                processResponse: false,
            });
        }
    } catch (e) {
        logger.error('Error posting alert to Teams', e);
    }
}
