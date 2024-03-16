import { get, post } from './http-client.js';

export async function gql(context, url, opts) {
    const queryParams = new URLSearchParams({
        operationName: opts.operationName,
    });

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

    const response = await post(context, `${url}?${queryParams.toString()}`, {
        ...opts,
        json: {
            operationName: opts.operationName,
            variables: opts.variables,
            extensions: opts.extensions,
        },
    });

    return response.json.data;
}
