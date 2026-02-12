import { describe, expect, it } from 'vitest';

import serviceBindingAuth from '../../../auth/service-binding-auth.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Service Binding Auth', () => {
        it('Should fail if the hostname is not internal', async () => {
            const context = createContextMock({
                request: new Request('https://example.com/path'),
            });
            await expect(serviceBindingAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });

        it('Should fail if the device id header is missing', async () => {
            const context = createContextMock({
                request: new Request('https://internal/path', {
                    headers: {
                        'x-firmly-app-id': 'test-app-id',
                    },
                }),
            });
            await expect(serviceBindingAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });

        it('Should fail if the app id header is missing', async () => {
            const context = createContextMock({
                request: new Request('https://internal/path', {
                    headers: {
                        'x-firmly-device-id': 'test-device-id',
                    },
                }),
            });
            await expect(serviceBindingAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });

        it('Should fail if both headers are missing', async () => {
            const context = createContextMock({
                request: new Request('https://internal/path'),
            });
            await expect(serviceBindingAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });

        it('Should succeed and set authInfo when hostname is internal and both headers are present', async () => {
            const context = createContextMock({
                request: new Request('https://internal/path', {
                    headers: {
                        'x-firmly-device-id': 'test-device-id',
                        'x-firmly-app-id': 'test-app-id',
                    },
                }),
            });

            await expect(serviceBindingAuth(context)).resolves.toBeUndefined();
            expect(context.authInfo).toEqual({
                authName: 'serviceBinding',
                deviceid: 'test-device-id',
                appid: 'test-app-id',
                sub: 'internal-service',
            });
        });
    });
});
