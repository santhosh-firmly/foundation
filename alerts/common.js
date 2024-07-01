const ONE_HOUR_IN_SECONDS = 3600;

export const AlertTypes = {
    MerchantIntegrationUnavailable: 'MerchantIntegrationUnavailable',
    UnmappedMerchantError: 'UnmappedMerchantError',
    InternalServerError: 'InternalServerError',
    AlertableResponse: 'AlertableResponse',
    PriceError: 'PriceError',
    UnexpectedErrorForRoute: 'UnexpectedErrorForRoute',
    Unknown: 'Unknown',
};

function getHoneycombBaseValues(context) {
    return {
        baseUrl: 'https://ui.honeycomb.io',
        firmlyEnv: context.env.FIRMLY_ENV,
        honeycombDataset: context.env.HONEYCOMB_DATASET,
    };
}

export function getHoneyCombTrace(context) {
    const { baseUrl, firmlyEnv, honeycombDataset } = getHoneycombBaseValues(context);
    const timestampInSeconds = Math.floor((context.tracer?.getTimestamp?.() ?? 0) / 1000);
    const finalTimestampInSeconds = timestampInSeconds + 2 * ONE_HOUR_IN_SECONDS;

    // eslint-disable-next-line max-len
    return `${baseUrl}/firmly/environments/${firmlyEnv}/datasets/${honeycombDataset}/trace?trace_id=${context.tracer?.getTraceId?.()}&trace_start_ts=${timestampInSeconds}&trace_end_ts=${finalTimestampInSeconds}`;
}

export function getHoneyCombWithFilter(context, filter = {}) {
    const filterArray = Object.entries(filter)
        .filter(([, value]) => value)
        .map(([column, value]) => ({ column, op: '=', value }));
    if (!filterArray.length) {
        return undefined;
    }

    const { baseUrl, firmlyEnv, honeycombDataset } = getHoneycombBaseValues(context);
    const timestampInSeconds = Math.floor((context.tracer?.getTimestamp?.() ?? 0) / 1000);

    const initialTimestamp = timestampInSeconds - 2 * ONE_HOUR_IN_SECONDS;
    const finalTimestamp = timestampInSeconds + 2 * ONE_HOUR_IN_SECONDS;
    const searchParams = new URLSearchParams({
        query: JSON.stringify({
            start_time: initialTimestamp,
            end_time: finalTimestamp,
            granularity: null,
            breakdowns: [],
            calculations: [],
            filters: filterArray,
            filter_combination: 'AND',
            orders: [],
            havings: [],
            limit: 100,
        }),
    });

    return `${baseUrl}/firmly/environments/${firmlyEnv}/datasets/${honeycombDataset}?${searchParams.toString()}`;
}
