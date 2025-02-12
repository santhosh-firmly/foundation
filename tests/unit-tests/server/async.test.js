import { describe, expect, it, vi } from 'vitest';

import { initializeLocalStorage } from '../../../data-management/strategies/local-storage.js';
import { asyncWrapper } from '../../../server/async.js';

function getContext(async = false, mockDo) {
    return {
        req: {
            headers: {
                'x-firmly-async': async ? 'true' : undefined,
                'x-firmly-correlation-id': 'correlation-id',
                'cf-ray': 'ray-id',
            },
        },
        env: {
            transaction_session: {
                idFromName: vi.fn(),
                get: vi.fn().mockResolvedValueOnce(mockDo),
                createTransaction: vi.fn(),
                updateTransactionSuccess: vi.fn(),
                updateTransactionError: vi.fn(),
            },
        },
        ctx: {
            waitUntil: vi.fn().mockImplementation((fn) => fn()),
        },
    };
}

describe('Async', () => {
    it('Should execute the request synchronously when no async is requested', async () => {
        const context = getContext();

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: true,
        };

        await asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb);

        expect(executeRequestCb).toHaveBeenCalledTimes(1);
        expect(handleErrorCb).not.toHaveBeenCalled();
    });
    it('Should fail when no transaction session binding is available', async () => {
        const context = getContext(true);
        delete context.env.transaction_session;
        context.authInfo = {
            deviceid: '123456',
            appid: '123456',
        };
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: true,
        };

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();

        await expect(asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb)).rejects.toEqual({
            code: 500,
            description: 'Unexpected server error.',
            error: 'Unexpected',
        });
    });
    it('Should fail when the route does not allow async requests', async () => {
        const context = getContext(true);
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: false,
        };

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();

        await expect(asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb)).rejects.toEqual({
            code: 400,
            description: 'Async requests are not allowed for this route',
            error: 'BadRequest',
        });
    });
    it('Should fail when no app id is available', async () => {
        const context = getContext(true);
        context.authInfo = {
            deviceid: '123456',
        };
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: true,
        };

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();

        await expect(asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb)).rejects.toEqual({
            code: 400,
            description: 'App ID is invalid.',
            error: 'ErrorInvalidAppId',
        });
    });
    it('Should fail when there is no app id in the current auth scheme', async () => {
        const context = getContext(true);
        delete context.env.transaction_session;
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: true,
        };

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();

        await expect(asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb)).rejects.toEqual({
            code: 400,
            description: 'Async requests must be authenticated in the context of a device authentication',
            error: 'BadRequest',
        });
    });
    it('Should fail when no webhook url is available', async () => {
        const context = getContext(true);
        context.authInfo = {
            deviceid: '123456',
            appid: '123456',
        };
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: true,
        };
        const localStorage = {
            app_identifiers: {
                123456: {},
            },
        };

        initializeLocalStorage(localStorage);

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();

        await expect(asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb)).rejects.toEqual({
            code: 400,
            description: 'No Webhook URL configured for this AppId',
            error: 'BadRequest',
        });
    });
    it('Should execute request asynchronously', async () => {
        const mockDo = {
            createTransaction: vi.fn(),
        };
        const context = getContext(true, mockDo);
        context.authInfo = {
            deviceid: '123456',
            appid: '123456',
        };
        const routeDefinition = {
            name: 'complete-order',
            allowAsync: true,
        };
        const localStorage = {
            app_identifiers: {
                123456: {
                    async_callback: {
                        default_url: 'https://example.com/webhook',
                    },
                },
            },
        };

        initializeLocalStorage(localStorage);

        const executeRequestCb = vi.fn();
        const handleErrorCb = vi.fn();

        const response = await asyncWrapper(context, routeDefinition, executeRequestCb, handleErrorCb);

        expect(mockDo.createTransaction).toHaveBeenCalledWith('123456-ray-id', 'complete-order', {
            app_id: '123456',
            correlation_id: 'correlation-id',
            device_id: '123456',
        });
        expect(response.status).toEqual(200);
        expect(response.headers.get('Content-Type')).toEqual('application/json');
        expect(await response.json()).toEqual({
            transaction_id: '123456-ray-id',
        });
    });
});
