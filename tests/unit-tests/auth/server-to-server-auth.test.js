import { describe, it, expect, vi, beforeEach } from 'vitest';

import createContextMock from '../mocks/context.js';

vi.mock('../../../auth/auth-utils.js', async (importOriginal) => ({
    ...(await importOriginal()),
}));

beforeEach(() => {
    vi.resetModules();
});

describe('Auth Strategy', () => {
    describe('Server-to-Server Auth', () => {
        it('Should successfully authenticate with valid device ID and API token', async () => {
            const deviceId = 'test-device-123';
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            vi.spyOn(mockAuthUtils, 'getAuthorizationHeader').mockReturnValue(apiToken);

            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': deviceId,
                    },
                }),
            });
            context.env.api_token = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                    disableOrderSaving: true,
                }),
            };

            await serverToServerAuth(context);

            expect(context.env.api_token.get).toHaveBeenCalledTimes(1);
            expect(context.env.api_token.get).toHaveBeenCalledWith(apiToken, { type: 'json' });
            expect(context.authInfo).toEqual({
                authName: 'serverToServer',
                scopes: [],
                appid: 'clientId',
                sub: 'subject',
                disableOrderSaving: true,
                deviceId: deviceId,
            });
        });

        it('Should throw error when x-firmly-device-id header is missing', async () => {
            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com'),
            });

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'Missing x-firmly-device-id header',
                error: 'BadRequest',
            });
        });

        it('Should throw error when x-firmly-device-id header is empty', async () => {
            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': '',
                    },
                }),
            });

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'Missing x-firmly-device-id header',
                error: 'BadRequest',
            });
        });

        it('Should throw error when x-firmly-device-id header is whitespace only', async () => {
            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': '   ',
                    },
                }),
            });

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'Missing x-firmly-device-id header',
                error: 'BadRequest',
            });
        });

        it('Should throw error when x-firmly-device-id exceeds 256 characters', async () => {
            const longDeviceId = 'a'.repeat(257);

            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': longDeviceId,
                    },
                }),
            });

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'x-firmly-device-id header exceeds maximum length',
                error: 'BadRequest',
            });
        });

        it('Should accept device ID with exactly 256 characters', async () => {
            const deviceId = 'a'.repeat(256);
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            vi.spyOn(mockAuthUtils, 'getAuthorizationHeader').mockReturnValue(apiToken);

            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': deviceId,
                    },
                }),
            });
            context.env.api_token = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                }),
            };

            await serverToServerAuth(context);

            expect(context.authInfo.deviceId).toBe(deviceId);
        });

        it('Should throw error when x-firmly-device-id contains invalid characters', async () => {
            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': 'device@id#invalid',
                    },
                }),
            });

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'x-firmly-device-id header contains invalid characters',
                error: 'BadRequest',
            });
        });

        it('Should throw error when x-firmly-device-id contains spaces', async () => {
            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': 'device id with spaces',
                    },
                }),
            });

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'x-firmly-device-id header contains invalid characters',
                error: 'BadRequest',
            });
        });

        it('Should accept device ID with alphanumeric, hyphens, and underscores', async () => {
            const deviceId = 'Device_123-abc_XYZ-789';
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            vi.spyOn(mockAuthUtils, 'getAuthorizationHeader').mockReturnValue(apiToken);

            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': deviceId,
                    },
                }),
            });
            context.env.api_token = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                }),
            };

            await serverToServerAuth(context);

            expect(context.authInfo.deviceId).toBe(deviceId);
            expect(context.authInfo.authName).toBe('serverToServer');
        });

        it('Should trim whitespace from device ID', async () => {
            const deviceId = '  test-device-123  ';
            const apiToken = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1';

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            vi.spyOn(mockAuthUtils, 'getAuthorizationHeader').mockReturnValue(apiToken);

            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': deviceId,
                    },
                }),
            });
            context.env.api_token = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                }),
            };

            await serverToServerAuth(context);

            expect(context.authInfo.deviceId).toBe('test-device-123');
        });

        it('Should propagate API token auth errors', async () => {
            const deviceId = 'test-device-123';
            const apiToken = 'invalid-token';

            const mockAuthUtils = await import('../../../auth/auth-utils.js');
            mockAuthUtils.assertClaims = vi.fn();
            vi.spyOn(mockAuthUtils, 'getAuthorizationHeader').mockReturnValue(apiToken);

            const serverToServerAuth = (await import('../../../auth/server-to-server-auth.js')).default;

            const context = createContextMock({
                request: new Request('https://example.com', {
                    headers: {
                        'x-firmly-device-id': deviceId,
                    },
                }),
            });
            context.env.api_token = {
                get: vi.fn().mockReturnValue(null),
            };

            await expect(serverToServerAuth(context)).rejects.toEqual({
                code: 400,
                description: 'API token is invalid.',
                error: 'InvalidAPIToken',
            });
        });
    });
});
