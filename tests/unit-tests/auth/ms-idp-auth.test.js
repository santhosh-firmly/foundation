import { beforeEach, describe, expect, it, vi } from 'vitest';

import createContextMock from '../mocks/context.js';

vi.mock('../../../auth/auth-utils.js', async (importOriginal) => ({ ...(await importOriginal()) }));

vi.mock('../../../auth/jwt.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Auth Strategy', () => {
    describe('Application Auth', () => {
        it('Should throw error if the JWT issues does not match', async () => {
            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.getIssuerFromUnverifiedClaims = vi.fn().mockReturnValue('issuer');
            mockAuthUtils.getAzureADIssuer = vi.fn().mockReturnValue('different_issuer');
            mockAuthUtils.assertClaims = vi.fn();
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue('jwt');

            const appAuth = (await import('../../../auth/ms-idp-auth.js')).default;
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
            const mockClaims = { appid: 'test-app', aud: 'test-audience' };
            const mockJwt = await import('../../../auth/jwt.js');
            mockJwt.verifyAdToken = vi.fn().mockReturnValue(mockClaims);

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.getIssuerFromUnverifiedClaims = vi.fn().mockReturnValue('issuer');
            mockAuthUtils.getAzureADIssuer = vi.fn().mockReturnValue('issuer');
            mockAuthUtils.assertClaims = vi.fn();
            mockAuthUtils.getAuthorizationHeader = vi.fn().mockReturnValue('jwt');

            const appAuth = (await import('../../../auth/ms-idp-auth.js')).default;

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
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith({ ...mockClaims, authName: 'azureAD' }, ['appid', 'aud'], ['']);
            expect(context.authInfo.authName).toBe('azureAD');
        });
    });
});
