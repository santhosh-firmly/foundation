import { jest } from '@jest/globals';
import sleep from '../../utils/sleep';

describe('sleep', () => {
    it('should wait for the specified time in milliseconds', async () => {
        const setTimeoutSpy = jest.spyOn(globalThis, 'setTimeout').mockImplementation(async (resolveFunc) => resolveFunc());
        await sleep(50000);
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
        expect(setTimeoutSpy.mock.calls[0][1]).toBe(50000);
    });
});
