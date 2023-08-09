import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import * as originalJwt from '../../auth/jwt.js';
import createContextMock from '../mocks/context.js';
import { FirmlyAlertableError } from '../../errors.js';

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

            const mockJwt = {
                ...originalJwt,
                verifyIdentityServiceToken: jest.fn().mockReturnValue('claims'),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue(jwt),
            };
            jest.unstable_mockModule('../../auth/jwt.js', () => mockJwt);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const deviceAuth = (await import('../../auth/device-auth.js')).default;

            const context = createContextMock();
            await deviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledWith(context, jwt);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith('claims', ['appid', 'deviceid']);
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

            const mockJwt = {
                ...originalJwt,
                verifyIdentityServiceToken: jest.fn().mockReturnValue('claims'),
            };
            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue(jwt),
            };

            jest.unstable_mockModule('../../auth/jwt.js', () => mockJwt);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const deviceAuth = (await import('../../auth/device-auth.js')).default;

            const context = createContextMock();
            context.request = new Request('http://awesome.site', { headers: { cookie: `fsession=${jwt}` } });
            await deviceAuth(context);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledWith(context, jwt);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith('claims', ['appid', 'deviceid']);
        });

        it('Should throw error if no auth information if available', async () => {
            const deviceAuth = (await import('../../auth/device-auth.js')).default;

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
    });
});
