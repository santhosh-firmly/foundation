import { beforeEach, describe, expect, it, vi } from 'vitest';

import createContextMock from '../mocks/context.js';

vi.mock('../../../auth/auth-utils.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../auth/app-auth.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../auth/device-auth.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Auth Strategy', () => {
    describe('Application or Device Auth', () => {
        it('Should throw error if the token is not a key, nor a JWT', async () => {
            const mockAppAuth = await import('../../../auth/app-auth.js');
            mockAppAuth.default = vi.fn();

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue('123');

            const appOrDeviceAuth = (await import('../../../auth/app-or-device-auth.js')).default;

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

            const mockDeviceAuth = await import('../../../auth/device-auth.js');
            mockDeviceAuth.default = vi.fn();

            const mockAppAuth = await import('../../../auth/app-auth.js');
            mockAppAuth.default = vi.fn();

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue(jwt);

            const appOrDeviceAuth = (await import('../../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await appOrDeviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockDeviceAuth.default).toHaveBeenCalledTimes(1);
            expect(mockAppAuth.default).not.toHaveBeenCalled();
        });

        it('should call device auth if the token is a JWT', async () => {
            const mockDeviceAuth = await import('../../../auth/device-auth.js');
            mockDeviceAuth.default = vi.fn();

            const mockAppAuth = await import('../../../auth/app-auth.js');
            mockAppAuth.default = vi.fn();

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue('imuunUummWji0I5tnGP+XBmKyJE7Tpmw');

            const appOrDeviceAuth = (await import('../../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await appOrDeviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockAppAuth.default).toHaveBeenCalledTimes(1);
            expect(mockDeviceAuth.default).not.toHaveBeenCalled();
        });
    });
});
