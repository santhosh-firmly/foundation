import { get, post } from './http-client.js';

function getQueryParam(queryParams) {
    if (queryParams) {
        return `?${queryParams.toString()}`;
    }

    return '';
}

export async function gql(context, url, opts, returnWithHeaders = false) {
    let queryParams;

    context.tracer?.addData?.({
        gql_operation_name: opts.operationName,
    });

    if (opts.useGet || opts.addQueryParam) {
        queryParams = new URLSearchParams({
            operationName: opts.operationName,
        });
    }

    if (opts.useGet) {
        if (opts.variables) {
            queryParams.set('variables', JSON.stringify(opts.variables));
        }

        if (opts.extensions) {
            queryParams.set('extensions', JSON.stringify(opts.extensions));
        }

        const response = await get(context, `${url}?${queryParams.toString()}`, {
            ...opts,
        });

        return response.json.data;
    }

    const response = await post(context, `${url}${getQueryParam(queryParams)}`, {
        ...opts,
        json: {
            operationName: opts.operationName,
            variables: opts.variables,
            extensions: opts.extensions,
            query: opts.query,
        },
    });

    if (response?.json?.errors || response?.json?.error) {
        throw response.json.errors || response.json.error;
    }

    if (returnWithHeaders) {
        return response;
    }

    return response.json.data;
}
