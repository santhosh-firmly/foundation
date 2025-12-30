import { signatureHeaders } from 'web-bot-auth';
import { signerFromJWK } from 'web-bot-auth/crypto';
import { getLogger } from '../utils/log.js';

const logger = getLogger('WebBotAuth');

/**
 * Get Web Bot Auth keys from envLoader service binding or environment
 * @param {Object} env - Worker environment (may contain envLoader service binding)
 * @returns {Promise<Object|null>} Keys object with privateKey, publicKey, and keyDirectoryUrl, or null
 */
async function getWebBotAuthKeys(env) {
    let envVars = env;

    // Load keys from envLoader service binding if available
    if (env.envLoader && typeof env.envLoader.getEnvVars === 'function') {
        try {
            const loadedEnvVars = await env.envLoader.getEnvVars();
            if (loadedEnvVars) {
                // Merge envLoader vars with local env (local env takes priority)
                envVars = {
                    ...loadedEnvVars,
                    ...env,
                };
            }
        } catch (error) {
            logger.warn('getWebBotAuthKeys', 'Failed to load env vars from envLoader', error);
            // Fall back to direct env access
        }
    }

    if (!envVars.WEB_BOT_PRIVATE_KEY || !envVars.WEB_BOT_PUBLIC_KEY) {
        return null;
    }

    // Trim whitespace from secrets
    const privateKey = typeof envVars.WEB_BOT_PRIVATE_KEY === 'string' 
        ? envVars.WEB_BOT_PRIVATE_KEY.trim() 
        : envVars.WEB_BOT_PRIVATE_KEY;
    const publicKey = typeof envVars.WEB_BOT_PUBLIC_KEY === 'string'
        ? envVars.WEB_BOT_PUBLIC_KEY.trim()
        : envVars.WEB_BOT_PUBLIC_KEY;

    if (!privateKey || !publicKey) {
        return null;
    }

    // Key directory URL from env (required)
    const keyDirectoryUrl = envVars.WEB_BOT_AUTH_KEY_DIRECTORY_URL;
    if (!keyDirectoryUrl) {
        logger.warn('getWebBotAuthKeys', 'WEB_BOT_AUTH_KEY_DIRECTORY_URL not configured');
        return null;
    }

    return {
        privateKey,
        publicKey,
        keyDirectoryUrl,
    };
}

/**
 * Get Web Bot Auth signature headers for a request
 * @param {string} url - The request URL
 * @param {string} method - The HTTP method
 * @param {Object} headers - The request headers
 * @param {Object} env - Worker environment containing Web Bot Auth keys
 * @param {Object} opts - Options for signing (expires, created, etc.)
 * @returns {Promise<Object|null>} Object with signature headers or null if not configured
 */
export async function getWebBotAuthSignatureHeaders(url, method, headers, env, opts = {}) {
    try {
        const keys = await getWebBotAuthKeys(env);
        if (!keys) {
            logger.debug('getWebBotAuthSignatureHeaders', 'Web Bot Auth keys not configured, skipping signature');
            return null;
        }

        const jwk = {
            kty: 'OKP',
            crv: 'Ed25519',
            d: keys.privateKey,
            x: keys.publicKey,
        };

        const signer = await signerFromJWK(jwk);

        const now = opts.created || new Date();
        const expires = opts.expires || new Date(now.getTime() + (opts.expiresInMs || 60_000)); // Default 1 minute

        const requestWithAgent = new Request(url, {
            method,
            headers: {
                ...headers,
                'Signature-Agent': `"${keys.keyDirectoryUrl}"`,
            },
        });

        // Get signature headers
        const signatureHeadersObj = await signatureHeaders(requestWithAgent, signer, {
            created: now,
            expires: expires,
            tag: 'web-bot-auth',
        });

        return {
            'Signature-Agent': `"${keys.keyDirectoryUrl}"`,
            'Signature-Input': signatureHeadersObj['Signature-Input'],
            'Signature': signatureHeadersObj['Signature'],
            'User-Agent': 'FirmlyBot/1.0',
        };
    } catch (error) {
        logger.error('getWebBotAuthSignatureHeaders', 'Failed to generate Web Bot Auth headers', error);
        return null;
    }
}

/**
 * Check if Web Bot Auth should be enabled for a request
 * Checks envLoader service binding first, then falls back to direct env access
 * @param {Object} env - Worker environment (may contain envLoader service binding)
 * @returns {Promise<boolean>} True if Web Bot Auth should be enabled
 */
export async function shouldUseWebBotAuth(env = {}) {
    let envVars = env;

    // Load from envLoader service binding if available
    if (env.envLoader && typeof env.envLoader.getEnvVars === 'function') {
        try {
            const loadedEnvVars = await env.envLoader.getEnvVars();
            if (loadedEnvVars) {
                // Merge envLoader vars with local env (local env takes priority)
                envVars = {
                    ...loadedEnvVars,
                    ...env,
                };
            }
        } catch (error) {
            logger.warn('shouldUseWebBotAuth', 'Failed to load env vars from envLoader', error);
            // Fall back to direct env access
        }
    }

    // Check environment variable (enables globally if set to 'true' or '1')
    const envEnabled = envVars.WEB_BOT_AUTH_ENABLED;
    return envEnabled === 'true' || envEnabled === '1' || envEnabled === true;
}

