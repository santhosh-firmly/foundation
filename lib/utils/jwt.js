import { jwtVerify, SignJWT, createRemoteJWKSet, importSPKI, importPKCS8 } from 'jose';
import { Errors } from '../../index.js';
import _ from 'lodash';

import AuthUtils from '../auth/auth-utils.js';

const DEFAULT_JWT_EXP = '1 hour';

function _wrapError(e) {
    return {
        code: 401,
        error: 'InvalidJWTToken',
        description: e.toString(),
    };
}

export async function sign(payload, expirationTime = process.env.ID_SERVICE_JWT_EXP || DEFAULT_JWT_EXP, testKeyName = null) {
    const keyName = testKeyName || 'IdentityServiceSigningKey';
    const alg = 'RS256';
    const pkcs8 = process.env[`SECRET_${keyName}`];
    const pk = await importPKCS8(pkcs8, alg)
    const version = process.env[`SECRET_${keyName}_version`];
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
        throw _wrapError(e);
    }
}

export function getClaims(jwt) {
    try {
        const [, payload,] = jwt.split('.');
        return JSON.parse(atob(payload));
    } catch {
        throw Errors.InvalidToken;
    }
}

export async function getJWKSFromVault(testKeyName = null) {
    const keyName = testKeyName || 'IdentityServiceSigningKey';
    const vaultManager = new VaultManager({});
    const result = await vaultManager.getKeyVersions(keyName);
    const keyVersions = _.map(result, 'version');
    const jwkResults = [];
    for (let i = 0; i < keyVersions.length; i++) {
        // eslint-disable-next-line no-await-in-loop
        const keyResult = await vaultManager.getKey(keyName, keyVersions[i]);
        const jwk = {
            kty: keyResult.key.kty,
            kid: keyVersions[i],
            e: keyResult.key.e.toString('base64'),
            n: keyResult.key.n.toString('base64'),
        };
        jwkResults.push(jwk);
    }
    return { keys: jwkResults };
}

export async function verifyAdToken(adToken, audience, v2 = false) {
    const jwks = createRemoteJWKSet(new URL(v2 ?
        'https://login.microsoftonline.com/common/discovery/v2.0/keys' :
        'https://login.microsoftonline.com/common/discovery/keys'));
    return verify(adToken, jwks, { issuer: AuthUtils.getAzureADIssuer(), audience });
}

export async function verifyIdentityServiceToken(jwt, audience) {
    const issuer = AuthUtils.getIdentityServiceIssuer();
    const jwks = createRemoteJWKSet(new URL(process.env.ID_SERVICE_JWK_URI));
    return verify(jwt, jwks, { issuer, audience });
}
