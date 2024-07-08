import { describe, expect, it, vi } from 'vitest';
import sleep from '../../../utils/sleep.js';

describe('sleep', () => {
    it('should wait for the specified time in milliseconds', async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(async (resolveFunc) => resolveFunc());
        await sleep(50000);
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
        expect(setTimeoutSpy.mock.calls[0][1]).toBe(50000);
    });
});

