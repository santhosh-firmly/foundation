import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('API Token Auth', () => {
        it('Should correctly retrive the API keys from the KV binding', async () => {
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue(apiToken),
            };
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const apiTokenAuth = (await import('../../auth/api-token-auth.js')).default;

            const context = createContextMock();
            context.env.api_token = {
                get: jest.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                    disableOrderSaving: true,
                }),
            };
            await apiTokenAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(context.env.api_token.get).toHaveBeenCalledTimes(1);
            expect(context.env.api_token.get).toHaveBeenCalledWith(apiToken, { type: 'json' });
            expect(context.authInfo).toEqual({
                scopes: [],
                appid: 'clientId',
                sub: 'subject',
                disableOrderSaving: true,
            });
        });

        it('Should correctly add the scopes to the authInfo object', async () => {
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue(apiToken),
            };
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const apiTokenAuth = (await import('../../auth/api-token-auth.js')).default;

            const context = createContextMock();
            context.env.api_token = {
                get: jest.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                    scope_import_merchant: true,
                }),
            };
            await apiTokenAuth(context);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(context.env.api_token.get).toHaveBeenCalledTimes(1);
            expect(context.env.api_token.get).toHaveBeenCalledWith(apiToken, { type: 'json' });
            expect(context.authInfo).toEqual({
                scopes: [],
                appid: 'clientId',
                sub: 'subject',
                scopes: ['scope_import_merchant'],
            });
        });

        it('Should throw an eror if the key is not present in the KV', async () => {
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue(apiToken),
            };
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const apiTokenAuth = (await import('../../auth/api-token-auth.js')).default;

            const context = createContextMock();
            context.env.api_token = {
                get: jest.fn().mockReturnValue(null),
            };
            await expect(apiTokenAuth(context)).rejects.toEqual({
                code: 400,
                description: 'API token is invalid.',
                error: 'InvalidAPIToken',
            });
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
            expect(context.env.api_token.get).toHaveBeenCalledTimes(1);
            expect(context.env.api_token.get).toHaveBeenCalledWith(apiToken, { type: 'json' });
        });

        it('Should throw an error if the length is greater than 512', async () => {
            const longToken =
                'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1NGMzYjc4ZDc0NjQ2MzQ4NWIzMjM2MjUzOWYyMWYwIn0.' +
                'eyJkZXZpY2VpZCI6IjJlYWFlNGNhLTg2MDgtNGUyMy05MjlhLTRhZGI2Y2I4NTM0MyIsImFwcGlk' +
                'IjoiMWNiNDQ3ZjgtZDhmZS00OTg3LWE2ODctMzkyOGU2YTI4NjIwIiwic3ViIjoiRmlybWx5IEFw' +
                'cCIsImVudiI6ImRldiIsImlhdCI6MTY3MzMzNDAwMiwiZXhwIjoxNjczMzM3NjAyfQ.BzCmrXaXe' +
                'icBU-W1UYXx3eHFTBFhvZ6w3S9foomKk9GxwScl553FyLcJ7z9tIxmm-lQxFJVbN6c3TrJb2ElQ6' +
                'dprwZLtJ65HJhGbYVvwYMjyNWfAeT-EG61brTAF89FS1rVmZCp_uKsacitGePfaBKx5Anx5Zxehe' +
                'wcJaqjAOC-s51ItvwA23lQHzIDjarNycVB8DcgQpA9ArDDqPIGCFIkUyKjg2HknjW5fqIRug4Nxi' +
                'k3PSe7S9B_QUAjx0piEj1mPSwZVBg-zn1ds5OyimHjxLhEkAFiuMaf5Ovv_D9T8ueVZjhRaKUCwI' +
                'Jr0fijsWsD1A43DmDiSa9ootLvUVg';

            const mockAuthUtils = {
                ...originalAuthUtils,
                assertClaims: jest.fn(),
                getAuthorizationHeader: jest.fn().mockReturnValue(longToken),
            };
            jest.unstable_mockModule('../../auth/auth-utils.js', () => mockAuthUtils);

            const apiTokenAuth = (await import('../../auth/api-token-auth.js')).default;

            const context = createContextMock();
            await expect(apiTokenAuth(context)).rejects.toEqual({
                code: 400,
                description: 'API token is invalid.',
                error: 'InvalidAPIToken',
            });
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledTimes(1);
            expect(mockAuthUtils.getAuthorizationHeader).toHaveBeenCalledWith(context);
        });
    });
});
