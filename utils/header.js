export function getAPISecretHeaders(context) {
    const baseUrl = context.shopConfig.base_url;

    const hostName = new URL(baseUrl).hostname;
    return context.env[`SECRET_HEADERS_${hostName}`];
}
