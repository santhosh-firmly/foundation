import { jwtVerify, SignJWT, createRemoteJWKSet, importSPKI, importPKCS8, createLocalJWKSet } from 'jose';
import { InvalidToken } from '../errors.js';
import { getLogger } from '../utils/log.js';

import { getAzureADIssuer, getIdentityServiceIssuer } from './auth-utils.js';

const DEFAULT_JWT_EXP = '1 hour';

const logger = getLogger('jwt');

function _wrapError(e) {
    return {
        code: 401,
        error: 'InvalidJWTToken',
        description: e.toString(),
    };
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
    const version = context.env[`SECRET_${keyName}_version`];
    const result = await new SignJWT(payload)
        .setProtectedHeader({ alg, kid: version })
        .setIssuedAt()
        .setExpirationTime(expirationTime.toString())
        .sign(pk);
    return result;
}

export async function verify(jwt, publicKey, opts) {
    try {
        let key;
        if (typeof publicKey === 'string') {
            key = await importSPKI(publicKey, 'RS256');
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
        throw InvalidToken;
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

export async function verifyIdentityServiceToken(context, jwt, audience) {
    const issuer = getIdentityServiceIssuer(context);
    // In cloudflare we can leverage the service binding to retrieve the key from Identity.
    // TODO: Move this to cloudflare specific code.
    // TODO: Add metrics for more visibility here.
    let jwks;
    if (context.env.identity) {
        logger.info('Retrieving key from identity service through binding');
        const getKeyRequest = new Request(context.env.ID_SERVICE_JWK_URI);
        let response = await caches.default.match(getKeyRequest);
        if (!response) {
            response = await context.env.identity.fetch(getKeyRequest);
            context.ctx.waitUntil(caches.default.put(getKeyRequest, response.clone()));
        }
        jwks = createLocalJWKSet(await response.json());
    } else {
        logger.warn('Retrieving key from identity service through HTTP');
        jwks = createRemoteJWKSet(new URL(context.env.ID_SERVICE_JWK_URI));
    }

    return verify(jwt, jwks, { issuer, audience });
}
