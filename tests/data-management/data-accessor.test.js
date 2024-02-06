import { expect, it, jest } from '@jest/globals';

describe('dataAccessor', () => {
    describe('accessData', () => {
        it('Should get data from the first strategy', async () => {
            jest.unstable_mockModule('../../data-management/strategies/data-access-strategy-factory.js', () => ({
                getDataAccessStrategy: jest.fn().mockReturnValue({
                    getData: jest.fn().mockResolvedValue({
                        data: {
                            store_id: 'butter-skin.com',
                        },
                        fallback: false,
                    }),
                }),
            }));

            const { accessData } = await import('../../data-management/data-accessor.js');
            const context = {};
            const result = await accessData(context, 'store', 'firmlyai.myshopify.com');
            expect(result).toEqual({
                store_id: 'butter-skin.com',
            });
        });

        it('Should fallback to the second strategy if the first one fails', async () => {
            const strategies = jest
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

            jest.unstable_mockModule('../../data-management/strategies/data-access-strategy-factory.js', () => ({
                getDataAccessStrategy: jest.fn().mockReturnValue({
                    getData: strategies,
                }),
            }));

            const { accessData } = await import('../../data-management/data-accessor.js');
            const context = {};
            const result = await accessData(context, 'store', 'firmlyai.myshopify.com');

            expect(strategies).toHaveBeenCalledTimes(2);
            expect(result).toEqual({
                store_id: 'butter-skin.com',
            });
        });
    });
});
