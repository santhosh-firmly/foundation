import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import * as originalJwt from '../../auth/jwt.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Device Auth', () => {
        it('Should correctly identify the JWT signed by identity service', async () => {
            const mockJwt = {
                ...originalJwt,
                verifyIdentityServiceToken: jest.fn().mockReturnValue('claims'),
            };

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue('jwt'),
            };
            jest.unstable_mockModule('../../auth/jwt.js', () => mockJwt);
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const deviceAuth = (await import('../../auth/device-auth.js')).default;

            const context = createContextMock();
            await deviceAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledTimes(1);
            expect(mockJwt.verifyIdentityServiceToken).toHaveBeenCalledWith(context, 'jwt');
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.assertClaims).toHaveBeenCalledWith('claims', ['appid', 'aud', 'deviceid']);
        });
    });
});
