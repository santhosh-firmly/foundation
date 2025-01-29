import { describe, expect, it, vi } from 'vitest';

import orStrategyAuth from '../../../auth/or-strategy-auth.js';
import createContextMock from '../mocks/context.js';

describe('Auth Strategy', () => {
    describe('Or Strategy', () => {
        it('Should succeed if one strategy succeeds', async () => {
            // Mocks
            const context = createContextMock();
            const strategy1 = vi.fn();
            const strategy2 = vi.fn().mockRejectedValueOnce(new Error('Strategy 2 failed'));

            // Test
            const strategy = orStrategyAuth(strategy1, strategy2);
            await expect(strategy(context)).resolves.toBeUndefined();
            expect(strategy1).toHaveBeenCalled();
            expect(strategy2).not.toHaveBeenCalled();
        });

        it('Should fail if no strategies are provided', async () => {
            expect(() => orStrategyAuth()).toThrow(new Error('No strategies provided'));
        });

        it('Should fail if all strategies fail', async () => {
            // Mocks
            const strategy1 = vi.fn().mockRejectedValueOnce(new Error('Strategy 1 failed'));
            const strategy2 = vi.fn().mockRejectedValueOnce(new Error('Strategy 2 failed'));

            // Test
            const strategy = orStrategyAuth(strategy1, strategy2);
            const context = createContextMock();
            await expect(strategy(context)).rejects.toEqual(new Error('Strategy 2 failed'));
        });

        it('Should support any number of strategies', async () => {
            // Mocks
            const strategy1 = vi.fn().mockRejectedValueOnce(new Error('Strategy 1 failed'));
            const strategy2 = vi.fn().mockRejectedValueOnce(new Error('Strategy 2 failed'));
            const strategy3 = vi.fn().mockRejectedValueOnce(new Error('Strategy 3 failed'));
            const strategy4 = vi.fn().mockRejectedValueOnce(new Error('Strategy 4 failed'));

            // Test
            const strategy = orStrategyAuth(strategy1, strategy2, strategy3, strategy4);
            const context = createContextMock();
            await expect(strategy(context)).rejects.toEqual(new Error('Strategy 4 failed'));
        });
    });
});
