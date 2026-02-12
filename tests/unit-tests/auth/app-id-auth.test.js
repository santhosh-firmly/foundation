import { describe, expect, it, vi } from 'vitest';

import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('App ID Auth', () => {
        it('Should correctly retrive the App identifiers from the KV binding', async () => {
            const appId = 'd7d29cdf-b442-4aa8-80c0-6644025f2cdb';

            const appIdAuth = (await import('../../../auth/app-id-auth.js')).default;

            const context = createContextMock({
                req: {
                    headers: {
                        'x-firmly-app-id': appId,
                    },
                },
            });
            context.env.app_identifiers = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                    disableOrderSaving: true,
                }),
            };
            await appIdAuth(context);
            expect(context.env.app_identifiers.get).toHaveBeenCalledTimes(1);
            expect(context.env.app_identifiers.get).toHaveBeenCalledWith(appId, { type: 'json' });
            expect(context.authInfo).toEqual({
                authName: 'appId',
                appid: 'clientId',
                sub: 'subject',
                disableOrderSaving: true,
            });
        });

        it('Should throw an eror if the key is not present in the KV', async () => {
            const appId = 'd7d29cdf-b442-4aa8-80c0-6644025f2cdb';

            const appIdAuth = (await import('../../../auth/app-id-auth.js')).default;

            const context = createContextMock({
                req: {
                    headers: {
                        'x-firmly-app-id': appId,
                    },
                },
            });
            context.env.app_identifiers = {
                get: vi.fn().mockReturnValue(null),
            };
            await expect(appIdAuth(context)).rejects.toEqual({
                code: 400,
                description: 'App ID is invalid.',
                error: 'ErrorInvalidAppId',
            });
            expect(context.env.app_identifiers.get).toHaveBeenCalledTimes(1);
            expect(context.env.app_identifiers.get).toHaveBeenCalledWith(appId, { type: 'json' });
        });

        it('Should throw an error if the length is greater than 512', async () => {
            const longAppId =
                'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY1NGMzYjc4ZDc0NjQ2MzQ4NWIzMjM2MjUzOWYyMWYwIn0.' +
                'eyJkZXZpY2VpZCI6IjJlYWFlNGNhLTg2MDgtNGUyMy05MjlhLTRhZGI2Y2I4NTM0MyIsImFwcGlk' +
                'IjoiMWNiNDQ3ZjgtZDhmZS00OTg3LWE2ODctMzkyOGU2YTI4NjIwIiwic3ViIjoiRmlybWx5IEFw' +
                'cCIsImVudiI6ImRldiIsImlhdCI6MTY3MzMzNDAwMiwiZXhwIjoxNjczMzM3NjAyfQ.BzCmrXaXe' +
                'icBU-W1UYXx3eHFTBFhvZ6w3S9foomKk9GxwScl553FyLcJ7z9tIxmm-lQxFJVbN6c3TrJb2ElQ6' +
                'dprwZLtJ65HJhGbYVvwYMjyNWfAeT-EG61brTAF89FS1rVmZCp_uKsacitGePfaBKx5Anx5Zxehe' +
                'wcJaqjAOC-s51ItvwA23lQHzIDjarNycVB8DcgQpA9ArDDqPIGCFIkUyKjg2HknjW5fqIRug4Nxi' +
                'k3PSe7S9B_QUAjx0piEj1mPSwZVBg-zn1ds5OyimHjxLhEkAFiuMaf5Ovv_D9T8ueVZjhRaKUCwI' +
                'Jr0fijsWsD1A43DmDiSa9ootLvUVg';

            const appIdAuth = (await import('../../../auth/app-id-auth.js')).default;

            const context = createContextMock({
                req: {
                    headers: {
                        'x-firmly-app-id': longAppId,
                    },
                },
            });
            await expect(appIdAuth(context)).rejects.toEqual({
                code: 400,
                description: 'App ID is invalid.',
                error: 'ErrorInvalidAppId',
            });
        });

        it('Should correctly retrieve the App identifiers when appId is passed as query parameter', async () => {
            const appId = 'd7d29cdf-b442-4aa8-80c0-6644025f2cdb';

            const appIdAuth = (await import('../../../auth/app-id-auth.js')).default;

            const context = createContextMock({
                req: {
                    query: {
                        appId: appId,
                    },
                },
            });
            context.env.app_identifiers = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                    disableOrderSaving: true,
                    saveThankYouPageContent: false,
                    partnerTokenExpiration: 3600,
                    legoType: 'standard',
                }),
            };
            await appIdAuth(context);
            expect(context.env.app_identifiers.get).toHaveBeenCalledTimes(1);
            expect(context.env.app_identifiers.get).toHaveBeenCalledWith(appId, { type: 'json' });
            expect(context.authInfo).toEqual({
                authName: 'appId',
                appid: 'clientId',
                sub: 'subject',
                disableOrderSaving: true,
                saveThankYouPageContent: false,
                partnerTokenExpiration: 3600,
                legoType: 'standard',
            });
        });

        it('Should correctly retrieve the App identifiers when appId is passed directly as parameter', async () => {
            const appId = 'd7d29cdf-b442-4aa8-80c0-6644025f2cdb';

            const appIdAuth = (await import('../../../auth/app-id-auth.js')).default;

            const context = createContextMock({
                req: {
                    query: {
                        // No appId in query
                    },
                    headers: {
                        // No appId in headers
                    },
                },
            });
            context.env.app_identifiers = {
                get: vi.fn().mockReturnValue({
                    clientId: 'clientId',
                    subject: 'subject',
                    disableOrderSaving: true,
                    saveThankYouPageContent: false,
                    partnerTokenExpiration: 3600,
                    legoType: 'standard',
                }),
            };
            await appIdAuth(context, appId);
            expect(context.env.app_identifiers.get).toHaveBeenCalledTimes(1);
            expect(context.env.app_identifiers.get).toHaveBeenCalledWith(appId, { type: 'json' });
            expect(context.authInfo).toEqual({
                authName: 'appId',
                appid: 'clientId',
                sub: 'subject',
                disableOrderSaving: true,
                saveThankYouPageContent: false,
                partnerTokenExpiration: 3600,
                legoType: 'standard',
            });
        });
    });
});
