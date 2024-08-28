import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../../../server/metrics/honeycomb/request-tracer', async (importOriginal) => ({ ...(await importOriginal()) }));

describe("waitUntilWrapper",()=>{
    it('should properly insert waitUntil traces',async ()=>{
        const response = new Response();
        const originalModule = {
            fetch: vi.fn(async (request,env,ctx) =>{
                ctx.waitUntil(()=>{return setTimeout(()=>{},100)})
                return response
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer');
        requestTracerMock.RequestTracer = class MockRequestTracer extends requestTracerMock.RequestTracer{
            constructor(request, config, name){
                super(request, config, name);
                tracers.push(this)
            }
        }

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({serviceName: "test"}, originalModule);
        const result = await wrappedAccessor.fetch(new Request('http://someUrl'), env, ctx);
        console.log(tracers[0])

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers).toHaveLength(1);
        expect(tracers[0].childSpans).toHaveLength(1)
        expect(tracers[0].childSpans[0].childSpans).toHaveLength(0)
    });
    it('should properly insert inner waitUntil traces',async ()=>{
        const response = new Response();
        const originalModule = {
            fetch: vi.fn(async (request,env,ctx) =>{
                ctx.waitUntil(()=>{ const childSpan = request.tracer.startChildSpan()
                                    childSpan.finish()
                                    return setTimeout(()=>{},100)})
                return response
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer');
        requestTracerMock.RequestTracer = class MockRequestTracer extends requestTracerMock.RequestTracer{
            constructor(request, config, name){
                super(request, config, name);
                tracers.push(this)
            }
        }

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({serviceName: "test"}, originalModule);
        const result = await wrappedAccessor.fetch(new Request('http://someUrl'), env, ctx);
        //console.log(tracer[0])

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers[0].childSpans[0].childSpans).toHaveLength(1)
    });
    it('should properly insert multiple inner waitUntil traces',async ()=>{
        const response = new Response();
        const originalModule = {
            fetch: vi.fn(async (request,env,ctx) =>{
                ctx.waitUntil(()=>{ 
                                    for (let i=0; i<14;i++){
                                        const childSpan = request.tracer.startChildSpan()
                                        childSpan.finish()
                                    }
                                    
                                    return setTimeout(()=>{},100)})
                return response
            }),
        };

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };

        const ctx = {
            waitUntil: vi.fn(),
        };

        const tracers = [];
        const requestTracerMock = await import('../../../../../server/metrics/honeycomb/request-tracer');
        requestTracerMock.RequestTracer = class MockRequestTracer extends requestTracerMock.RequestTracer{
            constructor(request, config, name){
                super(request, config, name);
                tracers.push(this)
            }
        }

        const { cloudflareWorkerWrapper } = await import('../../../../../server/metrics/honeycomb/wrappers/module-wrapper.js');
        const wrappedAccessor = cloudflareWorkerWrapper({serviceName: "test"}, originalModule);
        const result = await wrappedAccessor.fetch(new Request('http://someUrl'), env, ctx);
        //console.log(tracer[0])

        expect(result).toEqual(response);
        expect(originalModule.fetch).toHaveBeenCalledTimes(1);
        expect(tracers[0].childSpans[0].childSpans).toHaveLength(14)
    });

});
