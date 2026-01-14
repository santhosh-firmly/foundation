import * as webBotAuth from 'web-bot-auth';
// eslint-disable-next-line import/extensions, import/no-unresolved
import * as webBotAuthCrypto from 'web-bot-auth/crypto';

const { signatureHeaders } = webBotAuth;
const { signerFromJWK } = webBotAuthCrypto;

import { getLogger } from '../utils/log.js';

const logger = getLogger('WebBotAuth');

/**
 * Get Web Bot Auth keys from environment
 * Environment variables are already loaded into env by the foundation library
 * @param {Object} env - Worker environment (env vars already loaded)
 * @returns {Object|null} Keys object with privateKey, publicKey, and keyDirectoryUrl, or null
 */
function getWebBotAuthKeys(env) {
    if (!env.WEB_BOT_PRIVATE_KEY) {
        return null;
    }

    // Trim whitespace from secrets
    const privateKey = typeof env.WEB_BOT_PRIVATE_KEY === 'string' ? env.WEB_BOT_PRIVATE_KEY.trim() : env.WEB_BOT_PRIVATE_KEY;

    if (!privateKey) {
        return null;
    }

    // Get public key from env if available, otherwise we'll derive it
    const publicKey = env.WEB_BOT_PUBLIC_KEY
        ? (typeof env.WEB_BOT_PUBLIC_KEY === 'string' ? env.WEB_BOT_PUBLIC_KEY.trim() : env.WEB_BOT_PUBLIC_KEY)
        : null;

    // Key directory URL from env (required)
    const keyDirectoryUrl = env.WEB_BOT_AUTH_KEY_DIRECTORY_URL;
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
        const keys = getWebBotAuthKeys(env);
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
        logger.error('getWebBotAuthSignatureHeaders', 'Failed to generate Web Bot Auth headers', error.message);
        return null;
    }
}

/**
 * Check if Web Bot Auth should be enabled for a request
 * Environment variables are already loaded into env by the foundation library
 * @param {Object} env - Worker environment (env vars already loaded)
 * @returns {boolean} True if Web Bot Auth should be enabled
 */
export function shouldUseWebBotAuth(env = {}) {
    // Check environment variable (enables globally if set to 'true' or '1')
    const envEnabled = env.WEB_BOT_AUTH_ENABLED;
    return envEnabled === 'true' || envEnabled === '1' || envEnabled === true;
}
