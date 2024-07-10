import { describe, expect, it, vi } from 'vitest';
import sleep from '../../../utils/sleep.js';
import { Tracer } from '../../../server/metrics/honeycomb/tracer.js';
import { TraceContext } from '../../../server/metrics/honeycomb/trace-context.js';
import { contextStore } from '../../../server/stores.js';
import { createTracerMock } from '../mocks/tracer.js';
import { createFetchMock } from '../mocks/fetch.js';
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
describe('sleep & tracer integration',async () => {
    it('should retry and have the trace get updated',async ()=>{

        //better way to do this?
        createFetchMock("https://api.honeycomb.io").post("/1/batch/notDataset").reply(400,{ok: false});
        createFetchMock("https://api.honeycomb.io").post("/1/batch/notDataset").reply(400,{ok: false});
        createFetchMock("https://api.honeycomb.io").post("/1/batch/notDataset").reply(400,{ok: false});
        createFetchMock("https://api.honeycomb.io").post("/1/batch/notDataset").reply(400,{ok: false});
        createFetchMock("https://api.honeycomb.io").post("/1/batch/notDataset").reply(400,{ok: false});

        const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout').mockImplementation(async (resolveFunc) => resolveFunc());

        const mockCtx = {};
        const config = {
            data: {
                1:'2',
                3:'4'
            },
            dataset: 'notDataset',
            apiKey:'notAPIKey'
        }
        const init = {
            name: 'sleepTest',
            trace_context: TraceContext.newTraceContext(),
            service: 'sleepTest'       
        }
        mockCtx.tracer= new Tracer(init,config)
        await contextStore.run(mockCtx, async () => {
            const events= [
                {
                    timestamp:1
                },
            ]
            //defaulting sample rate to 1
            await mockCtx.tracer.sendBatch(events,1)
        });
        console.log(mockCtx.tracer.childSpans)
        expect(mockCtx.tracer.childSpans).toHaveLength(5)
        expect(mockCtx.tracer.childSpans[0].eventMeta.name).toBe('sleep')
        expect(setTimeoutSpy).toHaveBeenCalledTimes(5);

    })
})
