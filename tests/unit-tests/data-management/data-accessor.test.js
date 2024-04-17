import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../data-management/strategies/data-access-strategy-factory.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('dataAccessor', () => {
    describe('accessData', () => {
        it('Should get data from the first strategy', async () => {
            const getDataAccessStrategyMock = await import('../../../data-management/strategies/data-access-strategy-factory.js');
            getDataAccessStrategyMock.getDataAccessStrategy = vi.fn().mockReturnValue({
                getData: vi.fn().mockResolvedValue({
                    data: {
                        store_id: 'butter-skin.com',
                    },
                    fallback: false,
                }),
            });

            const { accessData } = await import('../../../data-management/data-accessor.js');
            const context = {};
            const result = await accessData(context, 'store', 'firmlyai.myshopify.com');
            expect(result).toEqual({
                store_id: 'butter-skin.com',
            });
        });

        it('Should fallback to the second strategy if the first one fails', async () => {
            const strategies = vi
                .fn()
                .mockResolvedValueOnce({
                    fallback: true,
                })
                .mockResolvedValueOnce({
                    data: {
                        store_id: 'butter-skin.com',
                    },
                    fallback: false,
                });

            const getDataAccessStrategyMock = await import('../../../data-management/strategies/data-access-strategy-factory.js');
            getDataAccessStrategyMock.getDataAccessStrategy = vi.fn().mockReturnValue({
                getData: strategies,
            });

            const { accessData } = await import('../../../data-management/data-accessor.js');
            const context = {};
            const result = await accessData(context, 'store', 'firmlyai.myshopify.com');

            expect(strategies).toHaveBeenCalledTimes(2);
            expect(result).toEqual({
                store_id: 'butter-skin.com',
            });
        });
    });
});
