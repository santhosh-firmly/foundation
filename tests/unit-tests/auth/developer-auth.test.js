import { describe, expect, it } from 'vitest';

import developerAuth from '../../../auth/developer-auth.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Developer Auth', () => {
        it('Should fail if the cookie is not set', async () => {
            const context = createContextMock();
            await expect(developerAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });
        it('Should fail if the environment is not allowed', async () => {
            const context = createContextMock(
                {},
                {
                    FIRMLY_ENV: 'prod',
                },
            );
            await expect(developerAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });
        it('Should fail if the environment key is not set', async () => {
            const context = createContextMock(
                {},
                {
                    FIRMLY_ENV: 'local',
                },
            );
            await expect(developerAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });
        it('Should fail if the cookie value does not match configuration', async () => {
            const context = createContextMock(
                {
                    request: new Request('https://firmly.ai', {
                        headers: {
                            'x-firmly-app-id': '1234567890',
                        },
                    }),
                },
                {
                    FIRMLY_ENV: 'local',
                    FIRMLY_DEV_KEY: '1234567890',
                },
            );
            await expect(developerAuth(context)).rejects.toEqual({
                code: 401,
                error: 'Unauthorized',
                description: 'Caller is not authorized to make this call',
            });
        });
        it('Should succeed if the cookie value matches configuration', async () => {
            const context = createContextMock(
                {
                    request: new Request('https://firmly.ai', {
                        headers: {
                            Cookie: `fdev=1234567890`,
                        },
                    }),
                },
                {
                    FIRMLY_ENV: 'local',
                    FIRMLY_DEV_KEY: '1234567890',
                },
            );

            await expect(developerAuth(context)).resolves.toBeUndefined();
        });
    });
});
