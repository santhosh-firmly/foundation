import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import * as originalJwt from '../../auth/jwt.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Application or Device Auth', () => {
        it('Should correctly authorize the request if the JWT was issued by identity service', async () => {
            const mockJwt = {
                ...originalJwt,
                verifyIdentityServiceToken: jest.fn().mockReturnValue('claims'),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAzureADIssuer: jest.fn().mockReturnValue('adIssuer'),
                getIdentityServiceIssuer: jest.fn().mockReturnValue('identityIssuer'),
                getIssuerFromUnverifiedClaims: jest.fn().mockReturnValue('identityIssuer'),
                getAuthorizationHeader: jest.fn().mockReturnValue('jwt'),
            };
            jest.unstable_mockModule('../../auth/jwt.js', () => mockJwt);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appOrDeviceAuth = (await import('../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await appOrDeviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledWith(context, 'jwt');
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith('claims', ['appid', 'aud', 'deviceid']);
        });

        it('Should correctly authorize the request if the JWT was issued by Azure idP service', async () => {
            const mockJwt = {
                ...originalJwt,
                verifyAdToken: jest.fn().mockReturnValue('claims'),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAzureADIssuer: jest.fn().mockReturnValue('adIssuer'),
                getIdentityServiceIssuer: jest.fn().mockReturnValue('identityIssuer'),
                getIssuerFromUnverifiedClaims: jest.fn().mockReturnValue('adIssuer'),
                getAuthorizationHeader: jest.fn().mockReturnValue('jwt'),
            };
            jest.unstable_mockModule('../../auth/jwt.js', () => mockJwt);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appOrDeviceAuth = (await import('../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await appOrDeviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockJwt.verifyAdToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyAdToken).toHaveBeenCalledWith(context, 'jwt', undefined);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith('claims', ['appid', 'aud'], ['']);
        });

        it('Should throw error if the issuer is not identified', async () => {
            const mockAuthUtils = {
                ...originalAuthUtils,
                getAzureADIssuer: jest.fn().mockReturnValue('adIssuer'),
                getIdentityServiceIssuer: jest.fn().mockReturnValue('identityIssuer'),
                getIssuerFromUnverifiedClaims: jest.fn().mockReturnValue('unknownIssuer'),
                getAuthorizationHeader: jest.fn().mockReturnValue('jwt'),
            };
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appOrDeviceAuth = (await import('../../auth/app-or-device-auth.js')).default;

            const context = createContextMock();
            await expect(appOrDeviceAuth(context)).rejects.toEqual({
                code: 400,
                description: 'Jwt token is invalid.',
                error: 'InvalidToken',
            });
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
        });
    });
});
