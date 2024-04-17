import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../crypto/decryptor.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('LocalStorage Strategy', () => {
    describe('getData', () => {
        it('Should execute decrypt logic only once for the same encrypted entity', async () => {
            const ksmDecryptMock = vi.fn().mockResolvedValue({
                1234: { subject: 'Test 1', scopeOnboardStore: true, clientId: 'dummy_uuid', env: 'dev', key: 'dummy_key' },
                5678: { subject: 'Test 2', clientId: 'dummy_uuid', env: 'dev', key: 'dummy_key' },
            });

            const decryptorMock = await import('../../../../crypto/decryptor.js');
            decryptorMock.ksmDecrypt = ksmDecryptMock;

            const { default: strategy, initializeLocalStorage } = await import('../../../../data-management/strategies/local-storage.js');
            initializeLocalStorage({
                api_token: {
                    data: 'data',
                    metadata: 'metadata',
                },
            });
            const firstCallResult = await strategy.getData({}, 'api_token', '1234');
            const secondCallResult = await strategy.getData({}, 'api_token', '1234');

            expect(firstCallResult).toEqual({
                data: { subject: 'Test 1', scopeOnboardStore: true, clientId: 'dummy_uuid', env: 'dev', key: 'dummy_key' },
                fallback: false,
            });
            expect(firstCallResult).toEqual(secondCallResult);
            expect(ksmDecryptMock).toHaveBeenCalledTimes(1);
        });

        it('Should return undefined and fallback true when data does not exist', async () => {
            const { default: strategy, initializeLocalStorage } = await import('../../../../data-management/strategies/local-storage.js');
            initializeLocalStorage({
                store: {
                    'butter-skin.com': {
                        store_id: 'butter-skin.com',
                    },
                },
            });
            const result = await strategy.getData({}, 'store', 'invalid-store.com');
            expect(result.data).toBeFalsy();
            expect(result.fallback).toEqual(true);
        });

        it('Should get data from local storage when its available', async () => {
            const { default: strategy, initializeLocalStorage } = await import('../../../../data-management/strategies/local-storage.js');
            initializeLocalStorage({
                store: {
                    'butter-skin.com': {
                        store_id: 'butter-skin.com',
                    },
                },
            });
            const result = await strategy.getData({}, 'store', 'butter-skin.com');
            expect(result.data).toEqual({
                store_id: 'butter-skin.com',
            });
            expect(result.fallback).toEqual(false);
        });

        it('Should return fallback true when decrypt fails', async () => {
            const ksmDecryptMock = vi.fn().mockRejectedValue();

            const decryptorMock = await import('../../../../crypto/decryptor.js');
            decryptorMock.ksmDecrypt = ksmDecryptMock;

            const { default: strategy, initializeLocalStorage } = await import('../../../../data-management/strategies/local-storage.js');
            initializeLocalStorage({
                api_token: {
                    data: 'data',
                    metadata: 'metadata',
                },
            });
            const result = await strategy.getData({}, 'api_token', '1234');
            expect(result).toEqual({
                fallback: true,
            });
        });
    });
});
