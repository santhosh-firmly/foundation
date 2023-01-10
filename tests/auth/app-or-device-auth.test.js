import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import * as originalJwt from '../../auth/jwt.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Application or Device Auth', () => {
        it('Should throw error if the token is not a key, nor a JWT', async () => {
            const mockAppAuth = {
                default: jest.fn(),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                getAuthorizationHeader: jest.fn().mockReturnValue('123'),
            };
            jest.unstable_mockModule('../../auth/app-auth.js', () => mockAppAuth);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appOrDeviceAuth = (await import('../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await expect(appOrDeviceAuth(context)).rejects.toEqual({
                code: 400,
                description: 'Jwt token is invalid.',
                error: 'InvalidToken',
            });
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalled();
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
        });

        it('Should call device auth if the token is a JWT', async () => {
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

            const mockDeviceAuth = {
                default: jest.fn(),
            };

            const mockAppAuth = {
                default: jest.fn(),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                getAuthorizationHeader: jest.fn().mockReturnValue(jwt),
            };
            jest.unstable_mockModule('../../auth/app-auth.js', () => mockAppAuth);
            jest.unstable_mockModule('../../auth/device-auth.js', () => mockDeviceAuth);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appOrDeviceAuth = (await import('../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await appOrDeviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockDeviceAuth.default).toHaveBeenCalledTimes(1);
            expect(mockAppAuth.default).not.toHaveBeenCalled();
        });

        it('should call device auth if the token is a JWT', async () => {
            const mockDeviceAuth = {
                default: jest.fn(),
            };

            const mockAppAuth = {
                default: jest.fn(),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                getAuthorizationHeader: jest.fn().mockReturnValue('imuunUummWji0I5tnGP+XBmKyJE7Tpmw'),
            };
            jest.unstable_mockModule('../../auth/app-auth.js', () => mockAppAuth);
            jest.unstable_mockModule('../../auth/device-auth.js', () => mockDeviceAuth);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appOrDeviceAuth = (await import('../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await appOrDeviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockAppAuth.default).toHaveBeenCalledTimes(1);
            expect(mockDeviceAuth.default).not.toHaveBeenCalled();
        });
    });
});
