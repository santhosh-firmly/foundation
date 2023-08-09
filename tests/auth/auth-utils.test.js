import {
    assertClaims,
    getAppIdHeader,
    getAuthorizationHeader,
    getAzureADIssuer,
    getBearerToken,
    getIdentityServiceIssuer,
    getIssuerFromUnverifiedClaims,
} from '../../auth/auth-utils.js';
import createContextMock from '../mocks/context.js';

describe('Auth Utils', () => {
    describe('getBearerToken', () => {
        it.concurrent('Should correctly extract the token from the Authorization header', async () => {
            const headers = {
                authorization: 'Bearer 123',
            };
            expect(getBearerToken(headers)).toEqual('123');
        });

        it.concurrent('Should correctly extract the token from the Authorization header (Scope case insensitive)', async () => {
            const headers = {
                authorization: 'bearer 123',
            };
            expect(getBearerToken(headers)).toEqual('123');
        });

        it.concurrent('Should not extract if the scope does not match', async () => {
            const headers = {
                authorization: 'Basic 123',
            };
            expect(getBearerToken(headers)).toBeNull();
        });

        it.concurrent('Should return null if the header does not exist', async () => {
            const headers = {};
            expect(getBearerToken(headers)).toBeNull();
        });

        it.concurrent('Should return null if the header does not contain space', async () => {
            const headers = {
                authorization: 'Invalid',
            };
            expect(getBearerToken(headers)).toBeNull();
        });
    });

    describe('getAppIdHeader', () => {
        it.concurrent('Should extract the contents of x-firmly-app-id', async () => {
            const context = {
                req: {
                    headers: {
                        'x-firmly-app-id': 'appId',
                    },
                },
            };
            expect(getAppIdHeader(context)).toEqual('appId');
        });

        it.concurrent('Should throw invalid token if no token can be found', async () => {
            const context = {
                req: {
                    headers: {},
                },
            };
            await expect(async () => getAppIdHeader(context)).rejects.toEqual({
                code: 400,
                description: 'x-firmly-app-id header is missing or invalid.',
                error: 'ErrorMissingAppId',
            });
        });
    });

    describe('getAuthorizationHeader', () => {
        it.concurrent('Should extract the contents of x-firmly-authorization', async () => {
            const context = {
                req: {
                    headers: {
                        'x-firmly-authorization': 'token',
                    },
                },
            };
            expect(getAuthorizationHeader(context)).toEqual('token');
        });

        it.concurrent('Should fallback to the Authorization header', async () => {
            const context = {
                req: {
                    headers: {
                        authorization: 'Bearer 123',
                    },
                },
            };
            expect(getAuthorizationHeader(context)).toEqual('123');
        });

        it.concurrent('Should throw invalid token if no token can be found', async () => {
            const context = {
                req: {
                    headers: {},
                },
            };
            await expect(async () => getAuthorizationHeader(context)).rejects.toEqual({
                code: 400,
                description: 'x-firmly-authorization header is missing or invalid.',
                error: 'MissingAuthHeader',
            });
        });
    });

    describe('getAzureADIssuer', () => {
        it.concurrent('Should componse the issues based on the configured tenant id', async () => {
            const context = createContextMock();
            expect(getAzureADIssuer(context)).toEqual('https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/');
        });
    });

    describe('getIdentityServiceIssuer', () => {
        it.concurrent('Should retrieve the configured issuer in the environment variable', async () => {
            const context = createContextMock();
            expect(getIdentityServiceIssuer(context)).toEqual('https://keyissues.firmly.ai');
        });
    });

    describe('getIssuerFromUnverifiedClaims', () => {
        it.concurrent('Should retrieve issuer from a JWT', async () => {
            const jwt =
                'eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsIng1dCI6Ii1LSTNROW5OUjdiUm9meG1lWm9YcWJIWkdldyIsImtpZCI6Ii1LSTNROW5OUjdiUm9meG1lWm9YcWJIWkdldyJ9.' +
                'eyJhdWQiOiJmNDgwNDk1Ny02OGQyLTQzODQtYTBiYS1kOWVjNTljNGI4YTciLCJpc3MiOiJodHRwczovL3N0cy53aW5kb3dzLm5ldC85ODE4NjMyMC00OGFjLTRiMTEtYjFhZi05ZjZiM' +
                'GIxNDBhNDUvIiwiaWF0IjoxNjcyMDk3NTUyLCJuYmYiOjE2NzIwOTc1NTIsImV4cCI6MTY3MjEwMTQ1MiwiYWlvIjoiRTJaZ1lOakp5ZGltcXpoN2wwTGhoN25zQ2k2ekFRPT0iLCJhcH' +
                'BpZCI6ImFkNjVmYzQ0LTNjZDYtNDIxMC1iOTQwLTIyYTdhNDY3YzdmOCIsImFwcGlkYWNyIjoiMSIsImdyb3VwcyI6WyJiMTU3NmQ0Ny00MmZlLTQ0ZTAtOGU2My1iZmM2NWJmNTYxMmI' +
                'iXSwiaWRwIjoiaHR0cHM6Ly9zdHMud2luZG93cy5uZXQvOTgxODYzMjAtNDhhYy00YjExLWIxYWYtOWY2YjBiMTQwYTQ1LyIsIm9pZCI6IjI1OTgwYWMyLWNiNjYtNGFkMi04ZjI2LWRk' +
                'Yjk1ZTQyYzZjNiIsInJoIjoiMC5BWHdBSUdNWW1LeElFVXV4cjU5ckN4UUtSVmRKZ1BUU2FJUkRvTHJaN0ZuRXVLZDhBQUEuIiwic3ViIjoiMjU5ODBhYzItY2I2Ni00YWQyLThmMjYtZ' +
                'GRiOTVlNDJjNmM2IiwidGlkIjoiOTgxODYzMjAtNDhhYy00YjExLWIxYWYtOWY2YjBiMTQwYTQ1IiwidXRpIjoiSThWMFNyelo3MEtuTzB3TVliTnpBUSIsInZlciI6IjEuMCJ9.' +
                'ovkddZMKqzSt9Q6DkqnYnF5yVhr7N79exSHf-k3i3IfdtSP4bmsfJ_nG3VfpJWdtnSif8dcxBaFLIX26nfHiHiPJ8t6qRbT-1aC9mhs7neTkB5Qv3j-XIkhdJWdjGikBdrYpZHtE8bauS' +
                'lycQgWr9RXHnuQ9gmOsMU_A0XkN-r9PI-6XLf4zkSj1TiMpo8bm7hgwuq1OMwSJnAeuLBQXKOe94Hg-bk1PokIjwePCojM4CAEa5SdCnUryUeIliNPdzL1_8W9ds-vLeXfO8dz7i6Luaz' +
                'GxwpWxx0tCs5RaJIxOaTvPeqRgR0dXwL-IAGUqBtBSNZQRe9Y50ozKUgHVdg';

            expect(getIssuerFromUnverifiedClaims(jwt)).toEqual('https://sts.windows.net/98186320-48ac-4b11-b1af-9f6b0b140a45/');
        });

        it.concurrent('Should throw error if the token is invalid', async () => {
            const jwt = 'invalidJwt';

            await expect(async () => getIssuerFromUnverifiedClaims(jwt)).rejects.toEqual({
                code: 400,
                description: 'Jwt token is invalid.',
                error: 'InvalidToken',
            });
        });
    });

    describe('assertClaims', () => {
        it.concurrent('Should not throw if all claims are present', async () => {
            const claims = {
                aud: 'audience',
                iss: 'issuer',
                customClaim: '123',
            };

            assertClaims(claims, ['aud', 'iss', 'customClaim']);
        });

        it.concurrent('Should enforce mandatory claims', async () => {
            const claims = {
                aud: 'audience',
                iss: 'issuer',
                customClaim: '123',
            };

            await expect(async () => assertClaims(claims, ['aud', 'iss', 'customClaim', 'missingClaim'])).rejects.toEqual({
                code: 401,
                description: 'Caller is not authorized to make this call',
                error: 'Unauthorized',
            });
        });

        it.concurrent('Should not throw if all groups are present', async () => {
            const claims = {
                aud: 'audience',
                iss: 'issuer',
                groups: ['group1', 'group2'],
            };

            assertClaims(claims, null, ['group1', 'group2']);
        });

        it.concurrent('Should enforce mandatory groups', async () => {
            const claims = {
                aud: 'audience',
                iss: 'issuer',
                groups: ['group1', 'group2'],
            };

            await expect(async () => assertClaims(claims, null, ['group1', 'group2', 'missingGroup'])).rejects.toEqual({
                code: 401,
                description: 'Caller is not authorized to make this call',
                error: 'Unauthorized',
            });
        });

        it.concurrent('Should not crash if groups are not present', async () => {
            const claims = {
                aud: 'audience',
                iss: 'issuer',
                groups: ['group1', 'group2'],
            };

            assertClaims(claims, null);
        });
    });
});
