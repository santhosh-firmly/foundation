import { jwtVerify, SignJWT, createRemoteJWKSet, importSPKI, importPKCS8, createLocalJWKSet } from 'jose';
import { FirmlyError, ErrorInvalidJWTToken, ErrorInvalidToken } from '../errors.js';
import { getLogger } from '../utils/log.js';

import { getAzureADIssuer } from './auth-utils.js';

// Expose JWT functions through foundation
export * from 'jose';

export const DEFAULT_JWT_EXP = '1 hour';

const SUPPORTED_JWT_SIGNATURE_ALGS = ['EdDSA', 'ES256', 'ES256K', 'ES384', 'ES512', 'PS256', 'PS384', 'PS512', 'RS256', 'RS384', 'RS512'];

let identityCacheKey;

const logger = getLogger('JWT');

function _wrapError(e) {
    if (e instanceof FirmlyError) {
        return e;
    }

    return ErrorInvalidJWTToken.extend({
        description: e.toString(),
    });
}

export async function sign(
    context,
    payload,
    expirationTime = context.env.ID_SERVICE_JWT_EXP || DEFAULT_JWT_EXP,
    keyName = 'IdentityServiceSigningKey',
) {
    const alg = 'RS256';
    const pkcs8 = context.env[`SECRET_${keyName}`];
    const pk = await importPKCS8(pkcs8, alg);
    const version = context.env[`${keyName}_version`];
    return new SignJWT(payload)
        .setProtectedHeader({ alg, kid: version })
        .setIssuedAt()
        .setExpirationTime(expirationTime.toString())
        .sign(pk);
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
    const jwks = createRemoteJWKSet(
        new URL(
            v2 ? 'https://login.microsoftonline.com/common/discovery/v2.0/keys' : 'https://login.microsoftonline.com/common/discovery/keys',
        ),
    );
    return verify(adToken, jwks, { issuer: getAzureADIssuer(context), audience });
}

export async function verifyIdentityServiceToken(context, jwt, keys, opts) {
    // In cloudflare we can leverage the service binding to retrieve the key from Identity.
    // TODO: Move this to cloudflare specific code.
    let jwks;
    if (keys) {
        jwks = createLocalJWKSet(keys);
    } else if (context.env.identity) {
        if (!identityCacheKey) {
            logger.info('Retrieving key from identity service through binding');
            const getKeyRequest = new Request(context.env.ID_SERVICE_JWK_URI);
            let response = await context.caches.default.match(getKeyRequest);
            if (!response) {
                response = await context.env.identity.fetch(getKeyRequest);
            }
            identityCacheKey = await response.json();
            // TODO: Create expiration time for the key in memory.
        } else {
            logger.info('Retrieving key from isolate cache');
        }
        jwks = createLocalJWKSet(identityCacheKey);
    } else {
        logger.warn('Retrieving key from identity service through HTTP');
        jwks = createRemoteJWKSet(new URL(context.env.ID_SERVICE_JWK_URI));
    }

    return verify(jwt, jwks, opts);
}
