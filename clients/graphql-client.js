import { get } from './http-client.js';

export async function gql(context, url, opts) {
    const queryParams = new URLSearchParams({
        operationName: opts.operationName,
        variables: JSON.stringify(opts.variables),
        extensions: JSON.stringify(opts.extensions),
    });

    const response = await get(context, `${url}?${queryParams.toString()}`, {
        ...opts,
    });

    return response.json.data;
}
