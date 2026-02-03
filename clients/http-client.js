import { userAgent } from '../constants.js';
import { buildCookieHeader, updateJar } from '../managers/cookie-manager.js';
import { isEmpty } from '../utils/dash.js';
import { sendFetchToDebugger } from '../utils/debug-utils.js';
import { getLogger } from '../utils/log.js';

import { getWebBotAuthSignatureHeaders, shouldUseWebBotAuth } from './web-bot-auth.js';

const logger = getLogger('HttpClient');

// Adds secret headers for destination hostname
// Secret headers from env vars follow the pattern 'SECRET_HEADERS_<hostname>'
// Format in env vars should be JSON array of {name, value} objects
function addSecretHeaders(context, url, headers) {
    let headersEnv = getSecretHeader(url, context);
    const newUrl = context.shopConfig?.store_info?.api_url;
    if (!headersEnv && newUrl) {
        headersEnv = getSecretHeader(newUrl, context);
    }
    if (headersEnv) {
        try {
            const secretHeaders = JSON.parse(headersEnv);
            if (Array.isArray(secretHeaders)) {
                secretHeaders.forEach(({ name, value }) => {
                    headers[name] = value;
                });
            }
        } catch (e) {
            logger.error('addSecretHeaders', 'Failed to parse secret headers', e);
        }
    }
}

export function getSecretHeader(url, context) {
    return context.env?.[`SECRET_HEADERS_${new URL(url).hostname}`];
}

function appendProxyHeaders(context, url, headers, useHomeProxy = false) {
    const urlObj = new URL(url);
    headers['x-firmly-host'] = urlObj.host;
    headers['x-firmly-key'] = useHomeProxy ? context.env.HOME_PROXY_KEY : context.env.PROXY_KEY;
    headers['x-firmly-env'] = context.env.FIRMLY_ENV;
}

async function callEgress(context, url, headers, action) {
    appendProxyHeaders(context, url, headers);
    if (context.env.egress) {
        logger.info('Calling egress via service binding');
        const fetcher = (url, opts) => {
            const request = new Request(url, opts);
            return context.env.egress.fetch(request);
        };
        return action(fetcher, url, headers);
    }

    if (context.env.EGRESS_URL) {
        logger.info('Calling egress via url');
        const urlObj = new URL(url);
        urlObj.protocol = 'https:';
        urlObj.host = context.env.EGRESS_URL;
        return action(context.fetch.bind(context.fetch), urlObj.toString(), headers);
    }

    logger.warn('Tried using egress, but no URL or service binding found');
}

/**
 * Gets merchant identifier for logging, sanitizing context.domain if used.
 * store_id is trusted (from database), but domain may come from request headers.
 * @param {object} context - Request context
 * @returns {string} Merchant identifier safe for logging
 */
function getMerchantForLogging(context) {
    // store_id is trusted (from database)
    if (context.shopConfig?.store_id) {
        return context.shopConfig.store_id;
    }

    // domain may come from untrusted sources (Host header), sanitize it
    if (context.domain && typeof context.domain === 'string') {
        // Remove control characters, newlines, and non-printable characters
        // Keep only alphanumeric, hyphens, dots, underscores
        const sanitized = context.domain.replace(/[^\w.-]/g, '_').slice(0, 100);
        return sanitized || 'unknown';
    }

    return 'unknown';
}

// Proxy-specific error codes that should trigger immediate proxy rotation
const PROXY_SPECIFIC_ERROR_CODES = new Set([
    403, // Forbidden - IP whitelisting/blocking
    429, // Too Many Requests - rate limiting
    500, // Internal Server Error
    502, // Bad Gateway
    503, // Service Unavailable
    504, // Gateway Timeout
    520, // Web server returns unknown error (Cloudflare)
    522, // Connection timed out (Cloudflare)
    524, // A timeout occurred (Cloudflare)
]);

/**
 * Determines if the response error is proxy-specific and should trigger trying the next proxy.
 * Proxy-specific errors include:
 * - 403 Forbidden: Merchant IP whitelisting/blocking (merchant restricts specific proxy IPs)
 * - 429 Too Many Requests: Rate limiting (might be proxy-specific)
 * - 5xx Server Errors: Temporary server issues, proxy connectivity problems
 * - Cloudflare errors: 520, 522, 524 (connection/timeout issues)
 */
function shouldTryNextProxy(response) {
    return PROXY_SPECIFIC_ERROR_CODES.has(response.status);
}

async function callHomeProxy(context, url, headers, action) {
    appendProxyHeaders(context, url, headers, true);
    const availableProxies = Object.keys(context.env).filter((key) => key.startsWith('HOME_PROXY_') && key !== 'HOME_PROXY_KEY');

    if (availableProxies.length === 0) {
        throw new Error('ALERT: No HOME_PROXY_ environment variables configured.');
    }

    const randomSortedProxies = availableProxies.toSorted(() => Math.random() - 0.5);
    const merchant = getMerchantForLogging(context);
    const attemptedProxies = [];

    let proxy = randomSortedProxies.shift();

    while (proxy) {
        const urlObj = new URL(url);
        urlObj.protocol = 'https:';
        urlObj.host = context.env[proxy];

        const response = await action(context.fetch.bind(context.fetch), urlObj.toString(), headers);
        attemptedProxies.push({ proxy, status: response.status });

        if (shouldTryNextProxy(response)) {
            proxy = randomSortedProxies.shift();
            // If no more proxies available, log error and throw
            if (!proxy) {
                logger.error('callHomeProxy', 'All home proxies exhausted', {
                    merchant,
                    totalAttempts: attemptedProxies.length,
                    attemptedProxies,
                    lastStatus: response.status,
                });
                throw new Error(`ALERT: All home proxies exhausted for merchant ${merchant}. ` + `Tried ${attemptedProxies.length} proxies. Last status: ${response.status}`);
            }

            continue;
        }

        // Success - only log if we had to retry (indicates proxy compatibility issue)
        if (attemptedProxies.length > 1) {
            logger.info('callHomeProxy', 'Found working proxy after retries', {
                merchant,
                proxy,
                totalAttempts: attemptedProxies.length,
            });
        }

        return response;
    }

    // This line should never be reached because of the earlier checks
    throw new Error('ALERT: Failed to process request through home proxy.');
}

/**
 * Handles proxy routing for HTTP requests based on various proxy configurations.
 */
async function useProxy(context, url, headers, opts, action) {
    const proxyV2 = context.proxyV2 || opts.proxyV2;
    const proxyThrough = context.proxyThrough || opts.proxyThrough;
    const useHomeProxy = context.useHomeProxy || opts.useHomeProxy;

    if (proxyV2) {
        return callEgress(context, url, headers, action);
    }

    if (context.env.CF_ACCESS_CLIENT_ID && context.env.CF_ACCESS_CLIENT_SECRET) {
        headers['cf-access-client-id'] = context.env.CF_ACCESS_CLIENT_ID;
        headers['cf-access-client-secret'] = context.env.CF_ACCESS_CLIENT_SECRET;
    }

    if (useHomeProxy) {
        return callHomeProxy(context, url, headers, action);
    }

    if (proxyThrough) {
        return handleProxyThroughRequest(context, url, headers, action);
    }

    return action(context.fetch.bind(context.fetch), url, headers);
}

/**
 * Handles proxy rotation for proxyThrough requests (mTLS-based proxies).
 */
async function handleProxyThroughRequest(context, url, headers, action) {
    const availableProxies = Object.keys(context.env).filter((key) => key.startsWith('PROXY_') && key !== 'PROXY_KEY');

    if (availableProxies.length === 0) {
        throw new Error('ALERT: No PROXY_ environment variables configured.');
    }

    const randomSortedProxies = availableProxies.toSorted(() => Math.random() - 0.5);
    const merchant = getMerchantForLogging(context);
    const attemptedProxies = [];

    let proxy = randomSortedProxies.shift();
    const urlObj = new URL(url);
    appendProxyHeaders(context, url, headers);

    // HTTP is not allowed by firmly policies.
    urlObj.protocol = 'https:';

    while (proxy) {
        urlObj.host = context.env[proxy];

        // For the proxy we need to use mTLS for authentication.
        const fetcher = context.env.service_certificate.fetch.bind(context.env.service_certificate);

        const response = await action(fetcher, urlObj.toString(), headers);
        attemptedProxies.push({ proxy, status: response.status });

        if (shouldTryNextProxy(response)) {
            proxy = randomSortedProxies.shift();

            if (!proxy) {
                logger.error('handleProxyThroughRequest', 'All proxies exhausted', {
                    merchant,
                    totalAttempts: attemptedProxies.length,
                    attemptedProxies,
                    lastStatus: response.status,
                });
                throw new Error(`ALERT: All proxies exhausted for merchant ${merchant}. ` + `Tried ${attemptedProxies.length} proxies. Last status: ${response.status}`);
            }

            continue;
        }

        // Success - only log if we had to retry (indicates proxy compatibility issue)
        if (attemptedProxies.length > 1) {
            logger.info('handleProxyThroughRequest', 'Found working proxy after retries', {
                merchant,
                proxy,
                totalAttempts: attemptedProxies.length,
            });
        }

        return response;
    }
}

async function fetchWithOptionalProxy(context, url, method, headers, body, opts, retryCount) {
    addSecretHeaders(context, url, headers);

    return useProxy(context, url, headers, opts, async (fetcher, urlToBeFetched, headers) => {
        if (shouldUseWebBotAuth(context.env)) {
            const signatureHeaders = await getWebBotAuthSignatureHeaders(urlToBeFetched, method, headers, context.env, {
                expiresInMs: opts.webBotAuthExpiresInMs,
                created: opts.webBotAuthCreated,
                expires: opts.webBotAuthExpires,
            });
            if (signatureHeaders) {
                Object.assign(headers, signatureHeaders);
            }
        }

        const response = await fetcher(urlToBeFetched, {
            ...opts,
            method,
            body,
            headers,
            redirect: 'manual',
            retryCount,
        });

        // Capture response data for debugging
        sendFetchToDebugger(context, method, url, headers, body, response);

        return response;
    });
}

async function createBodyAndHeaders(context, url, opts) {
    const headers =
        !opts.noUserAgent ?
            {
                'User-Agent': userAgent,
                ...opts.headers,
            }
        :   { ...opts.headers };

    let body;
    if (opts.json) {
        body = JSON.stringify(opts.json);
        headers['Content-Type'] = 'application/json';
    } else if (opts.formData) {
        body = new URLSearchParams(opts.formData);
        headers['Content-Type'] = 'application/x-www-form-urlencoded';
    } else if (opts.body) {
        body = opts.body;
        headers['Content-Type'] = headers['Content-Type'] || 'text/plain';
    }
    return { body, headers };
}

// Non-retriable client error codes - these indicate problems with the request itself
const NON_RETRIABLE_ERROR_CODES = new Set([
    400, // Bad Request
    401, // Unauthorized
    404, // Not Found
    405, // Method Not Allowed
    422, // Unprocessable Entity
]);

// Retriable error codes - temporary issues that might resolve with retry
const RETRIABLE_ERROR_CODES = new Set([
    408, // Request Timeout
    429, // Too Many Requests (after proxy rotation)
    500, // Internal Server Error
    502, // Bad Gateway
    503, // Service Unavailable
    504, // Gateway Timeout
    520, // Web server returns unknown error (Cloudflare)
    522, // Connection timed out (Cloudflare)
    524, // A timeout occurred (Cloudflare)
]);

/**
 * Determines if a response should be retried after all proxies have been exhausted.
 * This is called by retryWrapper AFTER proxy rotation has completed.
 *
 * Non-retriable client errors (4xx) that indicate invalid requests:
 * - 400 Bad Request: Invalid request structure
 * - 401 Unauthorized: Authentication failure
 * - 404 Not Found: Resource doesn't exist
 * - 405 Method Not Allowed: Wrong HTTP method
 * - 422 Unprocessable Entity: Business logic validation failure
 *
 * Retriable errors include:
 * - 408 Request Timeout
 * - 429 Too Many Requests (after all proxies tried)
 * - 500 Internal Server Error
 * - 502 Bad Gateway
 * - 503 Service Unavailable
 * - 504 Gateway Timeout
 * - Cloudflare errors: 520, 522, 524
 *
 * Note: 403 is handled by proxy rotation, not general retry
 */
function isRetriable(response) {
    // Non-retriable client errors - fail immediately
    if (NON_RETRIABLE_ERROR_CODES.has(response.status)) {
        return false;
    }

    // Retriable errors - temporary issues that might resolve with retry
    return RETRIABLE_ERROR_CODES.has(response.status);
}

async function retryWrapper(maxRetryCount, action) {
    let tryCount = 1;
    do {
        try {
            const response = await action(tryCount);
            if (!isRetriable(response)) {
                return response;
            }

            if (++tryCount > maxRetryCount) {
                return response;
            }
        } catch (e) {
            logger.error('retryWrapper', 'Exception while performing http request', e);
            if (++tryCount > maxRetryCount) {
                throw e;
            }
        }
    } while (tryCount <= maxRetryCount);

    throw new Error('ALERT: Should never reach this point. Max retry count reached');
}

function shouldRedirect(followRedirect, response) {
    return followRedirect && response.status >= 300 && response.status < 400;
}

function shouldPreserveMethodAndBody(response) {
    return response.status === 307 || response.status === 308;
}

async function followRedirectWrapper(context, followRedirect, maxRedirectCount, opts, performRequest) {
    let redirectCount = 0;
    let url = opts.url;
    let method = opts.method;
    let response;
    let { body, headers } = await createBodyAndHeaders(context, url, opts);
    do {
        response = await performRequest(url, method, headers, body);

        if (shouldRedirect(followRedirect, response)) {
            let dest = response.headers.get('location');
            if (dest) {
                if (dest.startsWith('/')) {
                    dest = `${new URL(url).origin}${dest}`;
                }

                redirectCount++;
                url = dest;
                if (!shouldPreserveMethodAndBody(response)) {
                    delete headers['Content-Type'];
                    body = null;
                    method = 'GET';
                }

                continue;
            }
        }

        break;
    } while (redirectCount < maxRedirectCount);

    return response;
}

async function processResponse(response) {
    let responseBody;
    let isJson = response.headers.get('Content-Type')?.startsWith?.('application/json');
    const text = await response.text();
    if (isJson) {
        responseBody = !isEmpty(text) && response.headers.get('content-length') !== 0 ? JSON.parse(text) : {};
    } else {
        responseBody = text;
    }

    if (!response.status || response.status >= 400) {
        throw {
            statusCode: response.status,
            error: responseBody,
            message: JSON.stringify(responseBody),
            headers: response.headers,
        };
    }

    if (isJson) {
        return {
            headers: response.headers,
            json: responseBody,
            statusCode: response.status,
        };
    }

    return {
        headers: response.headers,
        body: responseBody,
        statusCode: response.status,
    };
}

// Format of opts:
// {
//     name,
//     json,
//     body,
//     method,
//     url,
//     headers,
//     formData,
//     proxyThrough,
//     noCookieJar = false,
//     noUserAgent = false,
//     followRedirect = true,
//     processResponse = true,
//     updateCookieJar = true,
//     redirectCount = 0,
//     retryCount = 0,
//     maxRetryCount = 3,
//     ...opts
// }
//
// Web Bot Auth is enabled via WEB_BOT_AUTH_ENABLED environment variable (set to 'true' or '1')
// Required env vars: WEB_BOT_PRIVATE_KEY, WEB_BOT_PUBLIC_KEY, WEB_BOT_AUTH_KEY_DIRECTORY_URL

export async function request(context, opts) {
    const updateCookieJar = opts.updateCookieJar ?? true;
    const maxRetryCount = opts.maxRetryCount ?? 3;
    const response = await retryWrapper(maxRetryCount, async (retryCount) => {
        const followRedirect = opts.followRedirect ?? true;
        return followRedirectWrapper(context, followRedirect, 10, opts, async (url, method, headers, body) => {
            // Construct cookie header for the request. It may have changed during the redirect.
            if (context.getSessionState && !opts.noCookieJar) {
                headers.cookie = await buildCookieHeader(context, url);
            }

            const response = await fetchWithOptionalProxy(context, url, method, headers, body, opts, retryCount);

            // Save the cookies from the response. It needs to be done before processing redirects.
            if (context.getSessionState && !opts.noCookieJar && updateCookieJar) {
                await updateJar(context, response, url);
            }

            return response;
        });
    });

    const shouldProcessResponse = opts.processResponse ?? true;
    if (shouldProcessResponse) {
        return processResponse(response);
    }

    return response;
}

export async function head(context, url, config = {}) {
    return request(context, { method: 'HEAD', url, ...config });
}

export async function post(context, url, config = {}) {
    return request(context, { method: 'POST', url, ...config });
}

export async function get(context, url, config = {}) {
    return request(context, { method: 'GET', url, ...config });
}

export async function put(context, url, config = {}) {
    return request(context, { method: 'PUT', url, ...config });
}

export async function del(context, url, config = {}) {
    return request(context, { method: 'DELETE', url, ...config });
}

export async function patch(context, url, config = {}) {
    return request(context, { method: 'PATCH', url, ...config });
}
