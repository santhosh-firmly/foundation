import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import * as originalJwt from '../../auth/jwt.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Application Auth', () => {
        it('Should throw error if the JWT issues does not match', async () => {
            const mockAuthUtils = {
                ...originalAuthUtils,
                getIssuerFromUnverifiedClaims: jest.fn().mockReturnValue('issuer'),
                getAzureADIssuer: jest.fn().mockReturnValue('different_issuer'),
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue('jwt'),
            };
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appAuth = (await import('../../auth/ms-idp-auth.js')).default;
            const context = createContextMock();
            await expect(appAuth(context)).rejects.toEqual({
                code: 400,
                description: 'Jwt token is invalid.',
                error: 'InvalidToken',
            });

            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockAuthUtils.getIssuerFromUnverifiedClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getIssuerFromUnverifiedClaims).toBeCalledWith('jwt');
            expect(mockAuthUtils.getAzureADIssuer).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAzureADIssuer).toHaveBeenCalledWith(context);
        });

        it('Should successfully validate the JWT', async () => {
            const mockJwt = {
                ...originalJwt,
                verifyAdToken: jest.fn().mockReturnValue('claims'),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                getIssuerFromUnverifiedClaims: jest.fn().mockReturnValue('issuer'),
                getAzureADIssuer: jest.fn().mockReturnValue('issuer'),
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue('jwt'),
            };
            jest.unstable_mockModule('../../auth/jwt.js', () => mockJwt);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const appAuth = (await import('../../auth/ms-idp-auth.js')).default;

            const context = createContextMock();
            await appAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockAuthUtils.getIssuerFromUnverifiedClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getIssuerFromUnverifiedClaims).toBeCalledWith('jwt');
            expect(mockAuthUtils.getAzureADIssuer).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAzureADIssuer).toHaveBeenCalledWith(context);
            expect(mockJwt.verifyAdToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyAdToken).toHaveBeenCalledWith(context, 'jwt', undefined);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith('claims', ['appid', 'aud'], ['']);
        });
    });
});
