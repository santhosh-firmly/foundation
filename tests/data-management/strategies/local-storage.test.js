import { expect, jest } from '@jest/globals';
import fs from 'fs';

describe('LocalStorage Strategy', () => {
    describe('getData', () => {
        afterEach(() => {
            fs.writeFileSync('data-management/data.json', '{}');
        });

        it('Should execute decrypt logic only once for the same encrypted entity', async () => {
            const ksmDecryptMock = jest.fn().mockResolvedValue({
                1234: { subject: 'Test 1', scopeOnboardStore: true, clientId: 'dummy_uuid', env: 'dev', key: 'dummy_key' },
                5678: { subject: 'Test 2', clientId: 'dummy_uuid', env: 'dev', key: 'dummy_key' },
            });

            jest.unstable_mockModule('../../../crypto/decryptor.js', () => ({
                ksmDecrypt: ksmDecryptMock,
            }));

            fs.writeFileSync(
                'data-management/data.json',
                JSON.stringify({
                    api_token: {
                        data: 'data',
                        metadata: 'metadata',
                    },
                }),
            );

            const { default: strategy } = await import('../../../data-management/strategies/local-storage.js');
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
            fs.writeFileSync(
                'data-management/data.json',
                JSON.stringify({
                    store: {
                        'butter-skin.com': {
                            store_id: 'butter-skin.com',
                        },
                    },
                }),
            );

            const { default: strategy } = await import('../../../data-management/strategies/local-storage.js');
            const result = await strategy.getData({}, 'store', 'invalid-store.com');
            expect(result.data).toBeFalsy();
            expect(result.fallback).toEqual(true);
        });

        it('Should get data from local storage when its available', async () => {
            fs.writeFileSync(
                'data-management/data.json',
                JSON.stringify({
                    store: {
                        'butter-skin.com': {
                            store_id: 'butter-skin.com',
                        },
                    },
                }),
            );

            const { default: strategy } = await import('../../../data-management/strategies/local-storage.js');
            const result = await strategy.getData({}, 'store', 'butter-skin.com');
            expect(result.data).toEqual({
                store_id: 'butter-skin.com',
            });
            expect(result.fallback).toEqual(false);
        });

        it('Should return fallback true when decrypt fails', async () => {
            const ksmDecryptMock = jest.fn().mockRejectedValue();

            jest.unstable_mockModule('../../../crypto/decryptor.js', () => ({
                ksmDecrypt: ksmDecryptMock,
            }));

            fs.writeFileSync(
                'data-management/data.json',
                JSON.stringify({
                    api_token: {
                        data: 'data',
                        metadata: 'metadata',
                    },
                }),
            );

            const { default: strategy } = await import('../../../data-management/strategies/local-storage.js');
            const result = await strategy.getData({}, 'api_token', '1234');
            expect(result).toEqual({
                fallback: true,
            });
        });
    });
});
