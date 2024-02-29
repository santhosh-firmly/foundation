import { jest, expect } from '@jest/globals';

describe('D1 Strategy', () => {
    describe('getData', () => {
        it('Should get data from D1 when requested', async () => {
            const sqlResults = [
                {
                    key: 'butter-skin.com',
                    info: '{"store_id": "butter-skin.com"}',
                },
            ];

            const allMock = jest.fn().mockResolvedValue({ results: sqlResults });

            const bindMock = jest.fn().mockReturnValue({
                all: allMock,
            });

            const prepareMock = jest.fn().mockReturnValue({
                bind: bindMock,
            });

            const context = {
                env: {
                    firmlyConfigs: {
                        prepare: prepareMock,
                    },
                },
            };

            const { default: strategy } = await import('../../../data-management/strategies/d1.js');
            const result = await strategy.getData(context, 'store', 'butter-skin.com');
            expect(prepareMock).toHaveBeenCalledWith('SELECT info FROM store WHERE key = ?1');
            expect(bindMock).toHaveBeenCalledWith('butter-skin.com');
            expect(result).toEqual({
                data: {
                    store_id: 'butter-skin.com',
                },
                fallback: false,
            });
        });

        it('Should return fallback false if no data is returned but query ran successfully', async () => {
            const allMock = jest.fn().mockResolvedValue({ results: [] });

            const bindMock = jest.fn().mockReturnValue({
                all: allMock,
            });

            const prepareMock = jest.fn().mockReturnValue({
                bind: bindMock,
            });

            const context = {
                env: {
                    firmlyConfigs: {
                        prepare: prepareMock,
                    },
                },
            };

            const { default: strategy } = await import('../../../data-management/strategies/d1.js');
            const result = await strategy.getData(context, 'store', 'invalid-merchant.com');
            expect(prepareMock).toHaveBeenCalledWith('SELECT info FROM store WHERE key = ?1');
            expect(bindMock).toHaveBeenCalledWith('invalid-merchant.com');
            expect(result.data).toBeFalsy();
            expect(result.fallback).toEqual(false);
        });

        it('Should return fallback true if query fails', async () => {
            const { default: strategy } = await import('../../../data-management/strategies/d1.js');
            const result = await strategy.getData({}, 'store', 'firmlyai.myshopify.com');
            expect(result).toEqual({
                fallback: true,
            });
        });
    });
});
