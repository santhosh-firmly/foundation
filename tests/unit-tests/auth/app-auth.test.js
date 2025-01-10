import { beforeEach, describe, expect, it, vi } from 'vitest';

import createContextMock from '../mocks/context.js';

vi.mock('../../../auth/api-token-auth.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Auth Strategy', () => {
    describe('App Auth', () => {
        it('Should correctly redirect the request to the api token auth', async () => {
            const apiTokenAuthMock = await import('../../../auth/api-token-auth.js');
            apiTokenAuthMock.default = vi.fn();

            const appAuth = (await import('../../../auth/app-auth.js')).default;

            const context = createContextMock();
            await appAuth(context);
            expect(apiTokenAuthMock.default).toHaveBeenCalledTimes(1);
            expect(apiTokenAuthMock.default).toHaveBeenCalledWith(context);
        });
    });
});
