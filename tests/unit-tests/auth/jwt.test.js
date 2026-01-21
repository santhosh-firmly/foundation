import { SignJWT, importSPKI } from 'jose';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { getClaims, sign, verify } from '../../../auth/jwt.js';
import createContextMock from '../mocks/context.js';

vi.mock('jose', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

const jwtPayload = {
    aud: 'f4804957-68d2-4384-a0ba-d9ec59c4b8a7',
    iss: 'https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/',
    nbf: 1671769877,
    aio: 'E2ZgYFDvF0wuVnj76/m0EEYe0+B7AA==',
    appid: 'ad65fc44-3cd6-4210-b940-22a7a467c7f8',
    iat: 1672531200,
    exp: 1672534800,
    appidacr: '1',
    groups: ['b1576d47-42fe-44e0-8e63-bfc65bf5612b'],
    idp: 'https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/',
    oid: '25980ac2-cb66-4ad2-8f26-ddb95e42c6c6',
    rh: '0.AXwAIGMYmKxIEUuxr59rCxQKRVdJgPTSaIRDoLrZ7FnEuKd8AAA.',
    sub: '25980ac2-cb66-4ad2-8f26-ddb95e42c6c6',
    tid: '98186320-48ac-4b11-b1af-9f6b0b140a45',
    uti: 'ccB67jtCHUOLvs7Pd9QGAA',
    ver: '1.0',
};

const pubKey = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA26FV8IWeNPR99CfXiSEp
ThuHSh7NIDIgluhUebNoIM1TeozNDqWZsmlIxfT5EG+Gh0iTM6K7V2Fl5gwFpYf5
TIfO6gBEf7GCS3RhEdvxxpDlwwWZQa8CC/B97aF2ItWhgKyJ9cYJ3UVSbH/svA8e
ksvAc5DT7qdiXaf9wQjYmCXLWfipfUeXrlofN6JRwZCoWbjI1PG/IQipXkNqOxrk
dNCQR0hETY5SxYO09hUTBCMo+BBeCDqVoQIP17sbCE9jkmaBQNZv3eowf1LvJkzW
fXVNsnc9/aiDdPA5M4FlyVyIvS83jJpJZ8KBOTBTnnJFJle2/QcHPFpxzXySQc+u
awIDAQAB
-----END PUBLIC KEY-----`;

const invalidPubKey = await importSPKI(
    '-----BEGIN PUBLIC KEY-----\n' +
        'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAoanQ5pXLcqQTFckLo1PU\n' +
        '4ySHUEuuZSRfwciLeMAtOBtFGUlGna5ShuRGe86G/qQtQddVrY8YtsarZfckaCZT\n' +
        'QlKdWCQ79Qkg1BXGmU5j9cYF2AmrNnLhpxDWJxcWsLxLGjB9UwsxvYvy+xOdrUH4\n' +
        'ee3/ei05UGhc37aBv6BA3qQXWa6PrkyYg85oDXyZO0DxsTKrNhsQlCvaG3Aubefi\n' +
        '6/Rnv5ope9WbJR4Rb7Yonm0PI5OkRA8RP9t+Wmtwpk5UiDX16YaYT5TSOgMUQWrL\n' +
        'DvaPvYJjuXmTh5rpkxlykr3VXPLRifNT2ei0E9E/dwjtK2DfOHs76uTimKldf7Bi\n' +
        '2wIDAQAB\n' +
        '-----END PUBLIC KEY-----\n',
    'RS256',
);

const expiredJwt =
    'eyJhbGciOiJSUzI1NiIsImtpZCI6IjEyMzQ1Njc4OTAifQ.eyJhdWQiOiJmNDgwNDk1Ny02OGQyLTQzODQtYTBiYS1kOWVjNTljNGI4YTciLCJpc3MiOiJodHRwczovL3N0cy53aW5kb3dzLm5ldC85ODE4NjMyMC00OGFjLTRiMTEtYjFhZi05ZjZiMGIxNDBhNDUvIiwiaWF0IjoxNjcxNzgyMTU3LCJuYmYiOjE2NzE3Njk4NzcsImV4cCI6MTY3MTc4NTc1NywiYWlvIjoiRTJaZ1lGRHZGMHd1Vm5qNzYvbTBFRVllMCtCN0FBPT0iLCJhcHBpZCI6ImFkNjVmYzQ0LTNjZDYtNDIxMC1iOTQwLTIyYTdhNDY3YzdmOCIsImFwcGlkYWNyIjoiMSIsImdyb3VwcyI6WyJiMTU3NmQ0Ny00MmZlLTQ0ZTAtOGU2My1iZmM2NWJmNTYxMmIiXSwiaWRwIjoiaHR0cHM6Ly9zdHMud2luZG93cy5uZXQvOTgxODYzMjAtNDhhYy00YjExLWIxYWYtOWY2YjBiMTQwYTQ1LyIsIm9pZCI6IjI1OTgwYWMyLWNiNjYtNGFkMi04ZjI2LWRkYjk1ZTQyYzZjNiIsInJoIjoiMC5BWHdBSUdNWW1LeElFVXV4cjU5ckN4UUtSVmRKZ1BUU2FJUkRvTHJaN0ZuRXVLZDhBQUEuIiwic3ViIjoiMjU5ODBhYzItY2I2Ni00YWQyLThmMjYtZGRiOTVlNDJjNmM2IiwidGlkIjoiOTgxODYzMjAtNDhhYy00YjExLWIxYWYtOWY2YjBiMTQwYTQ1IiwidXRpIjoiY2NCNjdqdENIVU9MdnM3UGQ5UUdBQSIsInZlciI6IjEuMCJ9.qNTfi04uyR0JiStywOcLaPehlUMDOpNIwzKT3tN6QhGkSjv5HZm1NK1cH5KLbQOKZYRUYkKbpVWh-a3lXBAmi5fDvqfeTpw1k8OTu0191iVWWNB-gK_sENuCOm2FnAJD2wJzMVdS0y-4wSWUy8wvItkYFgUwjeDCkzvtSpSjrVNUZrWfxCu5z9nkkjrXHZ8XDsF9_9i-nJdK2vXx74HM98l5pu_nylQGHvo8QBQgguEpLSrX93Extkhfy5zic0x4m_3T7I62zN0ag9HvV-b2sLQUD5YCJ7nEESR_LDNfvLZY0VS05PLiG5Q0PgwVJvCx5W4CtXrU3Dd-accpHsimrQ';

const malformedJwt = 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjEyMzQ1Njc4OTAifQ';

describe('JWT Utils', () => {
    describe('sign', () => {
        afterEach(() => {
            vi.useRealTimers();
        });

        it('should correctly sign the JWT using the provided private key', async () => {
            vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));
            const context = createContextMock();
            const signedJwt = await sign(context, jwtPayload, 'keyName');
            const verifiedJwt = await verify(signedJwt, pubKey);
            expect(verifiedJwt).toEqual(jwtPayload);
        });

        it('should correctly sign the JWT using partnerTokenExpiration as a expiration variable', async () => {
            vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));
            const context = createContextMock({ authInfo: { partnerTokenExpiration: 2000 } });
            const newJwtPayload = { ...jwtPayload };
            delete newJwtPayload.exp;
            const signedJwt = await sign(context, newJwtPayload, 'keyName');

            // set the exp manually for validation
            newJwtPayload.exp = newJwtPayload.iat + context.authInfo.partnerTokenExpiration;

            const claims = getClaims(signedJwt);
            expect(claims.exp - claims.iat).toBe(context.authInfo.partnerTokenExpiration);
            const verifiedJwt = await verify(signedJwt, pubKey);
            expect(verifiedJwt).toEqual(newJwtPayload);
        });
    });

    describe('verify', () => {
        it('should throw error if the keys do not match', async () => {
            const context = createContextMock();
            const signedJwt = await sign(context, jwtPayload);
            await expect(verify(signedJwt, invalidPubKey)).rejects.toEqual({
                code: 401,
                description: 'JWSSignatureVerificationFailed: signature verification failed',
                error: 'InvalidJWTToken',
            });
        });

        it('should throw error if the JWT is expired', async () => {
            await expect(verify(expiredJwt, pubKey)).rejects.toEqual({
                code: 401,
                description: 'JWTExpired: "exp" claim timestamp check failed',
                error: 'InvalidJWTToken',
            });
        });

        it('should throw error if the audience does not match', async () => {
            const context = createContextMock();
            const signedJwt = await sign(context, jwtPayload, 'keyName');
            await expect(verify(signedJwt, pubKey, { audience: 'ad65fc44-3cd6-4210-b940-22a7a467c7f8' })).rejects.toEqual({
                code: 401,
                description: 'JWTClaimValidationFailed: unexpected "aud" claim value',
                error: 'InvalidJWTToken',
            });
        });

        it('should throw error if the expected issuer does not match', async () => {
            const context = createContextMock();
            const signedJwt = await sign(context, jwtPayload, 'keyName');
            await expect(verify(signedJwt, pubKey, { issuer: 'invalid.issuer' })).rejects.toEqual({
                code: 401,
                description: 'JWTClaimValidationFailed: unexpected "iss" claim value',
                error: 'InvalidJWTToken',
            });
        });

        it('should throw error if the JWT is invalid', async () => {
            await expect(verify('invalid', 'pubKey', { issuer: 'invalid.issuer' })).rejects.toEqual({
                code: 400,
                description: 'Jwt token is invalid.',
                error: 'InvalidToken',
            });
        });

        it('should not accept unsecure signature algorithms', async () => {
            const signedJwt = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('1 hour').sign(new Uint8Array(32));

            await expect(verify(signedJwt, pubKey, { issuer: 'invalid.issuer' })).rejects.toEqual({
                code: 401,
                description: 'Algorithm not supported (HS256). Use one of EdDSA, ES256, ES256K, ES384, ES512, PS256, PS384, PS512, RS256, RS384, RS512.',
                error: 'InvalidJWTToken',
            });
        });
    });

    describe('getClaims', () => {
        it('should correct retrieve the JWT claims', async () => {
            const claims = getClaims(expiredJwt);
            expect(claims).toEqual({
                aio: 'E2ZgYFDvF0wuVnj76/m0EEYe0+B7AA==',
                appid: 'ad65fc44-3cd6-4210-b940-22a7a467c7f8',
                appidacr: '1',
                aud: 'f4804957-68d2-4384-a0ba-d9ec59c4b8a7',
                exp: 1671785757,
                groups: ['b1576d47-42fe-44e0-8e63-bfc65bf5612b'],
                iat: 1671782157,
                idp: 'https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/',
                iss: 'https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/',
                nbf: 1671769877,
                oid: '25980ac2-cb66-4ad2-8f26-ddb95e42c6c6',
                rh: '0.AXwAIGMYmKxIEUuxr59rCxQKRVdJgPTSaIRDoLrZ7FnEuKd8AAA.',
                sub: '25980ac2-cb66-4ad2-8f26-ddb95e42c6c6',
                tid: '98186320-48ac-4b11-b1af-9f6b0b140a45',
                uti: 'ccB67jtCHUOLvs7Pd9QGAA',
                ver: '1.0',
            });
        });

        it('should throw error if a malformed token is provided', async () => {
            await expect(async () => getClaims(malformedJwt)).rejects.toEqual({
                code: 400,
                description: 'Jwt token is invalid.',
                error: 'InvalidToken',
            });
        });
    });

    describe('verifyAdToken', () => {
        it('should correctly verify a MS issued token', async () => {
            const context = createContextMock();
            const jwkProviderMock = vi.fn();
            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createRemoteJWKSetMock = vi.spyOn(joseMock, 'createRemoteJWKSet').mockReturnValue(jwkProviderMock);

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyAdToken(context, 'jwt', 'audience', false);
            expect(createRemoteJWKSetMock).toHaveBeenCalled();
            expect(createRemoteJWKSetMock).toHaveBeenCalledWith(new URL('https://login.microsoftonline.com/common/discovery/keys'));
            expect(jwtVerifyMock).toHaveBeenCalled();
            expect(jwtVerifyMock).toHaveBeenCalledWith('jwt', jwkProviderMock, {
                audience: 'audience',
                issuer: 'https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/',
            });
        });

        it('should correctly verify a v2 MS issued token', async () => {
            const context = createContextMock();
            const jwkProviderMock = vi.fn();

            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createRemoteJWKSetMock = vi.spyOn(joseMock, 'createRemoteJWKSet').mockReturnValue(jwkProviderMock);

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyAdToken(context, 'jwt', 'audience', true);
            expect(createRemoteJWKSetMock).toHaveBeenCalled();
            expect(createRemoteJWKSetMock).toHaveBeenCalledWith(new URL('https://login.microsoftonline.com/common/discovery/v2.0/keys'));
            expect(jwtVerifyMock).toHaveBeenCalled();
            expect(jwtVerifyMock).toHaveBeenCalledWith('jwt', jwkProviderMock, {
                audience: 'audience',
                issuer: 'https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/',
            });
        });
    });

    describe('verifyIdentityServiceToken', () => {
        beforeAll(() => {
            vi.useRealTimers();
        });

        it('should use provided keys parameter when available', async () => {
            const context = createContextMock();
            const providedKeys = { keys: [{ kty: 'RSA', kid: 'test-key' }] };
            const jwkProviderMock = vi.fn();

            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createLocalJWKSetMock = vi.spyOn(joseMock, 'createLocalJWKSet').mockReturnValue(jwkProviderMock);

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyIdentityServiceToken(context, 'jwt', providedKeys);
            expect(createLocalJWKSetMock).toHaveBeenCalled();
            expect(createLocalJWKSetMock).toHaveBeenCalledWith(providedKeys);
            expect(jwtVerifyMock).toHaveBeenCalled();
        });

        it('should use IdentityPublicKey* env variables from envLoader when available', async () => {
            const key1 = { kty: 'RSA', kid: 'key1', e: 'AQAB', n: 'modulus1' };
            const key2 = { kty: 'RSA', kid: 'key2', e: 'AQAB', n: 'modulus2' };
            const context = createContextMock(
                {},
                {
                    IdentityPublicKey1: JSON.stringify(key1),
                    IdentityPublicKey2: JSON.stringify(key2),
                },
            );
            const jwkProviderMock = vi.fn();

            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createLocalJWKSetMock = vi.spyOn(joseMock, 'createLocalJWKSet').mockReturnValue(jwkProviderMock);

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyIdentityServiceToken(context, 'jwt');
            expect(createLocalJWKSetMock).toHaveBeenCalled();
            expect(createLocalJWKSetMock).toHaveBeenCalledWith({ keys: [key1, key2] });
            expect(jwtVerifyMock).toHaveBeenCalled();
        });

        it('should use single IdentityPublicKey env variable from envLoader', async () => {
            const key1 = { kty: 'RSA', kid: 'key1', e: 'AQAB', n: 'modulus1' };
            const context = createContextMock(
                {},
                {
                    IdentityPublicKey1: JSON.stringify(key1),
                },
            );
            const jwkProviderMock = vi.fn();

            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createLocalJWKSetMock = vi.spyOn(joseMock, 'createLocalJWKSet').mockReturnValue(jwkProviderMock);

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyIdentityServiceToken(context, 'jwt');
            expect(createLocalJWKSetMock).toHaveBeenCalled();
            expect(createLocalJWKSetMock).toHaveBeenCalledWith({ keys: [key1] });
            expect(jwtVerifyMock).toHaveBeenCalled();
        });

        it('should fall back to remote JWK endpoint when IdentityPublicKey* env variables are not available', async () => {
            const context = createContextMock();
            // Ensure no IdentityPublicKey* variables are set
            const jwkProviderMock = vi.fn();

            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createRemoteJWKSetMock = vi.spyOn(joseMock, 'createRemoteJWKSet').mockReturnValue(jwkProviderMock);

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyIdentityServiceToken(context, 'jwt');
            expect(createRemoteJWKSetMock).toHaveBeenCalled();
            expect(createRemoteJWKSetMock).toHaveBeenCalledWith(new URL('https://keyissues.firmly.ai/key'));
            expect(jwtVerifyMock).toHaveBeenCalled();
        });

        it('should prioritize provided keys parameter over IdentityPublicKey* env variables', async () => {
            const providedKeys = { keys: [{ kty: 'RSA', kid: 'provided-key' }] };
            const key1 = { kty: 'RSA', kid: 'key1', e: 'AQAB', n: 'modulus1' };
            const context = createContextMock(
                {},
                {
                    IdentityPublicKey1: JSON.stringify(key1),
                },
            );
            const jwkProviderMock = vi.fn();

            const joseMock = await import('jose');
            const jwtVerifyMock = vi.spyOn(joseMock, 'jwtVerify').mockReturnValue({ payload: 'payload' });
            const createLocalJWKSetMock = vi.spyOn(joseMock, 'createLocalJWKSet').mockReturnValue(jwkProviderMock);
            const createRemoteJWKSetMock = vi.spyOn(joseMock, 'createRemoteJWKSet');

            const jwt = await import('../../../auth/jwt.js');

            await jwt.verifyIdentityServiceToken(context, 'jwt', providedKeys);
            expect(createLocalJWKSetMock).toHaveBeenCalled();
            expect(createLocalJWKSetMock).toHaveBeenCalledWith(providedKeys);
            expect(createRemoteJWKSetMock).not.toHaveBeenCalled();
            expect(jwtVerifyMock).toHaveBeenCalled();
        });

        it('should test getIdentityPublicKeys function directly', async () => {
            const key1 = { kty: 'RSA', kid: 'key1', e: 'AQAB', n: 'modulus1' };
            const key2 = { kty: 'RSA', kid: 'key2', e: 'AQAB', n: 'modulus2' };
            const env = {
                IdentityPublicKey1: JSON.stringify(key1),
                IdentityPublicKey2: JSON.stringify(key2),
                OtherKey: 'should be ignored',
            };

            const jwt = await import('../../../auth/jwt.js');
            const result = jwt.getIdentityPublicKeys(env);

            expect(result).toEqual({ keys: [key1, key2] });
        });

        it('should return null when no IdentityPublicKey* env variables are found', async () => {
            const env = {
                OtherKey: 'should be ignored',
                AnotherKey: 'also ignored',
            };

            const jwt = await import('../../../auth/jwt.js');
            const result = jwt.getIdentityPublicKeys(env);

            expect(result).toBeNull();
        });
    });
});
