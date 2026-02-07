import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FirmlyAlertableError } from '../../../errors.js';
import createContextMock from '../mocks/context.js';

vi.mock('../../../auth/auth-utils.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../auth/jwt.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Auth Strategy', () => {
    describe('Device Auth', () => {
        it('Should correctly identify the JWT signed by identity service', async () => {
            const jwt =
                'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1NGMzYjc4ZDc0NjQ2MzQ4NWIzMjM2MjUzOWYyMWYwIn0.' +
                'eyJkZXZpY2VpZCI6IjJlYWFlNGNhLTg2MDgtNGUyMy05MjlhLTRhZGI2Y2I4NTM0MyIsImFwcGlk' +
                'IjoiMWNiNDQ3ZjgtZDhmZS00OTg3LWE2ODctMzkyOGU2YTI4NjIwIiwic3ViIjoiRmlybWx5IEFw' +
                'cCIsImVudiI6ImRldiIsImlhdCI6MTY3MzMzNDAwMiwiZXhwIjoxNjczMzM3NjAyfQ.BzCmrXaXe' +
                'icBU-W1UYXx3eHFTBFhvZ6w3S9foomKk9GxwScl553FyLcJ7z9tIxmm-lQxFJVbN6c3TrJb2ElQ6' +
                'dprwZLtJ65HJhGbYVvwYMjyNWfAeT-EG61brTAF89FS1rVmZCp_uKsacitGePfaBKx5Anx5Zxehe' +
                'wcJaqjAOC-s51ItvwA23lQHzIDjarNycVB8DcgQpA9ArDDqPIGCFIkUyKjg2HknjW5fqIRug4Nxi' +
                'k3PSe7S9B_QUAjx0piEj1mPSwZVBg-zn1ds5OyimHjxLhEkAFiuMaf5Ovv_D9T8ueVZjhRaKUCwI' +
                'Jr0fijsWsD1A43DmDiSa9ootLvUVg';

            const mockClaims = { appid: 'test-app', deviceid: 'test-device' };
            const mockJwt = await import('../../../auth/jwt.js');
            mockJwt.verifyIdentityServiceToken = vi.fn().mockReturnValue(mockClaims);

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue(jwt);

            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            await deviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledWith(context, jwt);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith({ ...mockClaims, authName: 'device' }, ['appid', 'deviceid']);
            expect(context.authInfo.authName).toBe('device');
        });

        it('Should correctly extract the JWT from the cookies', async () => {
            const jwt =
                'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1NGMzYjc4ZDc0NjQ2MzQ4NWIzMjM2MjUzOWYyMWYwIn0.' +
                'eyJkZXZpY2VpZCI6IjJlYWFlNGNhLTg2MDgtNGUyMy05MjlhLTRhZGI2Y2I4NTM0MyIsImFwcGlk' +
                'IjoiMWNiNDQ3ZjgtZDhmZS00OTg3LWE2ODctMzkyOGU2YTI4NjIwIiwic3ViIjoiRmlybWx5IEFw' +
                'cCIsImVudiI6ImRldiIsImlhdCI6MTY3MzMzNDAwMiwiZXhwIjoxNjczMzM3NjAyfQ.BzCmrXaXe' +
                'icBU-W1UYXx3eHFTBFhvZ6w3S9foomKk9GxwScl553FyLcJ7z9tIxmm-lQxFJVbN6c3TrJb2ElQ6' +
                'dprwZLtJ65HJhGbYVvwYMjyNWfAeT-EG61brTAF89FS1rVmZCp_uKsacitGePfaBKx5Anx5Zxehe' +
                'wcJaqjAOC-s51ItvwA23lQHzIDjarNycVB8DcgQpA9ArDDqPIGCFIkUyKjg2HknjW5fqIRug4Nxi' +
                'k3PSe7S9B_QUAjx0piEj1mPSwZVBg-zn1ds5OyimHjxLhEkAFiuMaf5Ovv_D9T8ueVZjhRaKUCwI' +
                'Jr0fijsWsD1A43DmDiSa9ootLvUVg';

            const mockClaims = { appid: 'test-app', deviceid: 'test-device' };
            const mockJwt = await import('../../../auth/jwt.js');
            mockJwt.verifyIdentityServiceToken = vi.fn().mockReturnValue(mockClaims);

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue(jwt);

            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            context.request = new Request('http://awesome.site', { headers: { cookie: `fsession=${jwt}` } });
            await deviceAuth(context);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledWith(context, jwt);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith({ ...mockClaims, authName: 'device' }, ['appid', 'deviceid']);
            expect(context.authInfo.authName).toBe('device');
        });

        it('Should throw error if no auth information if available', async () => {
            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            context.request = new Request('http://awesome.site');
            await expect(deviceAuth(context)).rejects.toEqual(
                new FirmlyAlertableError({
                    code: 400,
                    description: 'Jwt token is invalid.',
                    error: 'InvalidToken',
                }),
            );
        });

        it('Should use fallback strategy when device auth fails', async () => {
            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            context.request = new Request('http://awesome.site');

            // Create a mock fallback strategy that succeeds
            const fallbackStrategy = vi.fn().mockImplementation(async (ctx) => {
                ctx.authInfo = { authName: 'fallback', appid: 'fallback-app' };
            });

            await deviceAuth(context, fallbackStrategy);

            expect(fallbackStrategy).toHaveBeenCalledTimes(1);
            expect(fallbackStrategy).toHaveBeenCalledWith(context);
            expect(context.authInfo.authName).toBe('fallback');
        });

        it('Should try multiple fallback strategies in order', async () => {
            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            context.request = new Request('http://awesome.site');

            // First fallback fails, second succeeds
            const fallbackStrategy1 = vi.fn().mockRejectedValue(new Error('First fallback failed'));
            const fallbackStrategy2 = vi.fn().mockImplementation(async (ctx) => {
                ctx.authInfo = { authName: 'secondFallback', appid: 'second-app' };
            });

            await deviceAuth(context, fallbackStrategy1, fallbackStrategy2);

            expect(fallbackStrategy1).toHaveBeenCalledTimes(1);
            expect(fallbackStrategy2).toHaveBeenCalledTimes(1);
            expect(context.authInfo.authName).toBe('secondFallback');
        });

        it('Should throw error if all fallback strategies fail', async () => {
            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            context.request = new Request('http://awesome.site');

            // All fallbacks fail
            const fallbackStrategy1 = vi.fn().mockRejectedValue(new Error('First fallback failed'));
            const fallbackStrategy2 = vi.fn().mockRejectedValue(new Error('Second fallback failed'));

            await expect(deviceAuth(context, fallbackStrategy1, fallbackStrategy2)).rejects.toEqual(
                new FirmlyAlertableError({
                    code: 400,
                    description: 'Jwt token is invalid.',
                    error: 'InvalidToken',
                }),
            );

            expect(fallbackStrategy1).toHaveBeenCalledTimes(1);
            expect(fallbackStrategy2).toHaveBeenCalledTimes(1);
        });

        it('Should not use fallback strategies when device auth succeeds', async () => {
            const jwt =
                'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1NGMzYjc4ZDc0NjQ2MzQ4NWIzMjM2MjUzOWYyMWYwIn0.' +
                'eyJkZXZpY2VpZCI6IjJlYWFlNGNhLTg2MDgtNGUyMy05MjlhLTRhZGI2Y2I4NTM0MyIsImFwcGlk' +
                'IjoiMWNiNDQ3ZjgtZDhmZS00OTg3LWE2ODctMzkyOGU2YTI4NjIwIiwic3ViIjoiRmlybWx5IEFw' +
                'cCIsImVudiI6ImRldiIsImlhdCI6MTY3MzMzNDAwMiwiZXhwIjoxNjczMzM3NjAyfQ.BzCmrXaXe' +
                'icBU-W1UYXx3eHFTBFhvZ6w3S9foomKk9GxwScl553FyLcJ7z9tIxmm-lQxFJVbN6c3TrJb2ElQ6' +
                'dprwZLtJ65HJhGbYVvwYMjyNWfAeT-EG61brTAF89FS1rVmZCp_uKsacitGePfaBKx5Anx5Zxehe' +
                'wcJaqjAOC-s51ItvwA23lQHzIDjarNycVB8DcgQpA9ArDDqPIGCFIkUyKjg2HknjW5fqIRug4Nxi' +
                'k3PSe7S9B_QUAjx0piEj1mPSwZVBg-zn1ds5OyimHjxLhEkAFiuMaf5Ovv_D9T8ueVZjhRaKUCwI' +
                'Jr0fijsWsD1A43DmDiSa9ootLvUVg';

            const mockClaims = { appid: 'test-app', deviceid: 'test-device' };
            const mockJwt = await import('../../../auth/jwt.js');
            mockJwt.verifyIdentityServiceToken = vi.fn().mockReturnValue(mockClaims);

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue(jwt);

            const deviceAuth = (await import('../../../auth/device-auth.js')).default;

            const context = createContextMock();
            const fallbackStrategy = vi.fn();

            await deviceAuth(context, fallbackStrategy);

            // Fallback should not be called when device auth succeeds
            expect(fallbackStrategy).not.toHaveBeenCalled();
            expect(context.authInfo.authName).toBe('device');
        });
    });
});
