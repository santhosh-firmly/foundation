import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('App Auth', () => {
        it('Should correctly redirect the request to the api token auth', async () => {
            const apiTokenAuthMock = {
                default: jest.fn(),
            };
            jest.unstable_mockModule('../../auth/api-token-auth.js', () => apiTokenAuthMock);

            const appAuth = (await import('../../auth/app-auth.js')).default;

            const context = createContextMock();
            await appAuth(context);
            expect(apiTokenAuthMock.default).toHaveBeenCalledTimes(1);
            expect(apiTokenAuthMock.default).toHaveBeenCalledWith(context);
        });
    });
});
