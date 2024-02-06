describe('D1 Strategy', () => {
    describe('getData', () => {
        it('Should get data from D1 when requested', async () => {
            const sqlResults = [
                {
                    key: 'butter-skin.com',
                    info: '{"store_id": "butter-skin.com"}',
                },
            ];

            const context = {
                env: {
                    firmlyConfigs: {
                        prepare: () => ({
                            bind: () => ({
                                all: () => {
                                    return { results: sqlResults };
                                },
                            }),
                        }),
                    },
                },
            };

            const { default: strategy } = await import('../../../data-management/strategies/d1.js');
            const result = await strategy.getData(context, 'store', 'butter-skin.com');
            expect(result).toEqual({
                data: {
                    store_id: 'butter-skin.com',
                },
                fallback: false,
            });
        });

        it('Should return fallback false if no data is returned but query ran successfully', async () => {
            const context = {
                env: {
                    firmlyConfigs: {
                        prepare: () => ({
                            bind: () => ({
                                all: () => {
                                    return { results: [] };
                                },
                            }),
                        }),
                    },
                },
            };

            const { default: strategy } = await import('../../../data-management/strategies/d1.js');
            const result = await strategy.getData(context, 'store', 'invalid-merchant.com');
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
