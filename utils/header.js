// This function returns the secret headers for the merchant.
// The secrets are stored in cloudflare environment variables and the syntax is 'SECRET_HEADERS_<base_url_hostname>'
// The response is an array:
// [
//     { "name": <headers_name1>, "value": <headers_secret_value1>},
//     { "name": <headers_name2>, "value": <headers_secret_value2>},
//     ...
// ]
export function getAPISecretHeaders(context, baseUrl) {
    const hostName = new URL(baseUrl).hostname;
    const headersEnv = context.env[`SECRET_HEADERS_${hostName}`];
    if (headersEnv) {
        return JSON.parse(headersEnv);
    }

    return null;
}

export function getSecretHeaders(context) {
    const secretHeader = getAPISecretHeaders(context, context.shopConfig.base_url);
    const headerArray = Array.isArray(secretHeader) ? secretHeader : [];
    return headerArray.reduce((acc, { name, value }) => {
        acc[name] = value;
        return acc;
    }, {});
}
