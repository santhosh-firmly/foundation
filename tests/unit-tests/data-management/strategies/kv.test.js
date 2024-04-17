import { describe, expect, it } from 'vitest';

describe('KV Strategy', () => {
    describe('getData', () => {
        it('Should get data when it is available', async () => {
            const kvResult = {
                store_id: 'butter-skin.com',
            };

            const context = {
                env: {
                    stores: {
                        get: () => kvResult,
                    },
                },
            };

            const { default: strategy } = await import('../../../../data-management/strategies/kv.js');
            const result = await strategy.getData(context, 'stores', 'butter-skin.com');
            expect(result).toEqual({
                data: {
                    store_id: 'butter-skin.com',
                },
                fallback: false,
            });
        });

        it('Should return fallback false if data is not available but lookup was successful', async () => {
            const context = {
                env: {
                    stores: {
                        get: () => undefined,
                    },
                },
            };

            const { default: strategy } = await import('../../../../data-management/strategies/kv.js');
            const result = await strategy.getData(context, 'stores', 'butter-skin.com');
            expect(result.data).toBeFalsy();
            expect(result.fallback).toEqual(false);
        });

        it('Should return fallback true if lookup fails', async () => {
            const context = {
                env: {},
            };

            const { default: strategy } = await import('../../../../data-management/strategies/kv.js');
            const result = await strategy.getData(context, 'stores', 'butter-skin.com');
            expect(result.fallback).toEqual(true);
        });
    });
});
