import { describe, expect, it, vi } from 'vitest';
import sleep from '../../../utils/sleep.js';
import { contextStore } from '../../../server/stores.js';
import { createTracerMock } from '../mocks/tracer.js';
describe('sleep', () => {
    it('should wait for the specified time in milliseconds', async () => {
        const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(async (resolveFunc) => resolveFunc());
        await sleep(50000);
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
        expect(setTimeoutSpy.mock.calls[0][1]).toBe(50000);
    });
    it('should change the tracer after waiting for the specified time in milliseconds', async () => {
        const span = [];
        const mockCtx = {
            tracer: createTracerMock(span),
        };
        const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(async (resolveFunc) => resolveFunc());
        await contextStore.run(mockCtx, async () => {
            await sleep(10000);
        });
        expect(mockCtx.tracer.startChildSpan).toHaveBeenCalledOnce();
        expect(setTimeoutSpy).toHaveBeenCalledTimes(1);
        expect(setTimeoutSpy.mock.calls[0][1]).toBe(10000);
    });
});
