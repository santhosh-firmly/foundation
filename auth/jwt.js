import { jwtVerify, SignJWT, createRemoteJWKSet, importSPKI, importPKCS8, createLocalJWKSet } from 'jose';

import { getNewestPublicKey } from '../crypto/key-manager.js';
import { FirmlyError, ErrorInvalidJWTToken, ErrorInvalidToken } from '../errors.js';
import { getLogger } from '../utils/log.js';

import { getAzureADIssuer } from './auth-utils.js';

// Expose JWT functions through foundation
export * from 'jose';

export const DEFAULT_JWT_EXP = 3600;

const SUPPORTED_JWT_SIGNATURE_ALGS = ['EdDSA', 'ES256', 'ES256K', 'ES384', 'ES512', 'PS256', 'PS384', 'PS512', 'RS256', 'RS384', 'RS512'];

const logger = getLogger('JWT');

function _wrapError(e) {
    if (e instanceof FirmlyError) {
        return e;
    }

    return ErrorInvalidJWTToken.extend({
        description: e.toString(),
    });
}

export async function sign(context, payload, keyName = 'IdentityServiceSigningKey') {
    const exp = context.authInfo?.partnerTokenExpiration ?? DEFAULT_JWT_EXP;
    const alg = 'RS256';
    const pkcs8 = context.env[`SECRET_${keyName}`];
    const pk = await importPKCS8(pkcs8, alg);
    const version = context.env[`${keyName}_version`];
    return new SignJWT(payload).setProtectedHeader({ alg, kid: version }).setIssuedAt().setExpirationTime(`${exp.toString()} secs`).sign(pk);
}

export function getHeader(jwt) {
    try {
        const [header] = jwt.split('.');
        return JSON.parse(atob(header));
    } catch {
        throw ErrorInvalidToken;
    }
}

export async function verify(jwt, publicKey, opts) {
    try {
        let key;
        if (typeof publicKey === 'string') {
            const header = getHeader(jwt);
            if (SUPPORTED_JWT_SIGNATURE_ALGS.indexOf(header.alg) < 0) {
                throw `Algorithm not supported (${header.alg}). Use one of ${SUPPORTED_JWT_SIGNATURE_ALGS.join(', ')}.`;
            }
            key = await importSPKI(publicKey, header.alg);
        } else {
            key = publicKey;
        }
        const { payload } = await jwtVerify(jwt, key, opts);
        return payload;
    } catch (e) {
        logger.error('Failed to validate JWT', e);
        throw _wrapError(e);
    }
}

export function getClaims(jwt) {
    try {
        const [, payload] = jwt.split('.');
        return JSON.parse(atob(payload));
    } catch {
        throw ErrorInvalidToken;
    }
}

export async function verifyAdToken(context, adToken, audience, v2 = false) {
    const jwks = createRemoteJWKSet(new URL(v2 ? 'https://login.microsoftonline.com/common/discovery/v2.0/keys' : 'https://login.microsoftonline.com/common/discovery/keys'));
    return verify(adToken, jwks, { issuer: getAzureADIssuer(context), audience });
}

/**
 * Verifies an identity service JWT token.
 * Key resolution priority:
 * 1. Direct keys parameter (if provided)
 * 2. IdentityPublicKey* env variables from envLoader (loaded via envLoader.getEnvVars() in router)
 *    Uses getNewestPublicKey to get the newest key
 * 3. Remote JWK endpoint (fallback to ID_SERVICE_JWK_URI)
 *
 * @param {Object} context - Request context with env variables
 * @param {string} jwt - JWT token to verify
 * @param {Object|string} keys - Optional direct JWK keys (bypasses env lookup)
 * @param {Object} opts - JWT verification options
 * @returns {Promise<Object>} Verified JWT payload
 */
export async function verifyIdentityServiceToken(context, jwt, keys, opts) {
    let jwks;
    if (keys) {
        logger.info('Using provided keys parameter for JWT verification');
        jwks = createLocalJWKSet(keys);
    } else {
        const newestKey = await getNewestPublicKey(context, 'IdentityPublicKey', 'JWK');
        if (newestKey) {
            logger.info('Using IdentityPublicKey* env variables from envLoader for JWT verification', { keyId: newestKey.id });
            jwks = createLocalJWKSet({ keys: [newestKey.data] });
        } else {
            logger.info('Falling back to remote JWK endpoint for JWT verification');
            jwks = createRemoteJWKSet(new URL(context.env.ID_SERVICE_JWK_URI));
        }
    }

    return verify(jwt, jwks, opts);
}
