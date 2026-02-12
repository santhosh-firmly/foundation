import { describe, expect, it, vi } from 'vitest';

describe('Request Tracer', () => {
    it('Should create a tracer with request information and name', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));

        const originalCrypto = globalThis.crypto;
        const randomValuesMock = vi.fn().mockImplementation((inputArray) => inputArray.map(() => 1));
        globalThis.crypto = {
            subtle: originalCrypto.subtle,
            getRandomValues: randomValuesMock,
        };

        const { RequestTracer } = await import('../../../../server/metrics/honeycomb/request-tracer.js');
        const request = new Request('http://awesome.site', {
            method: 'PUT',
            headers: {
                'x-header': 'x-header-value',
            },
        });

        const config = {
            serviceName: 'serviceName',
            data: {
                additionalData: '123',
            },
            environment: 'dev',
        };

        const requestTracer = new RequestTracer(request, config, 'requestName');

        expect(requestTracer.toHoneycombEvents()).toEqual([
            {
                additionalData: '123',
                client: {
                    ip: null,
                },
                name: 'requestName',
                ray: null,
                request: {
                    headers: {
                        'x-header': 'x-header-value',
                    },
                    method: 'PUT',
                    origin: null,
                    proto: null,
                    redirect: 'follow',
                    referer: null,
                    url: 'http://awesome.site',
                    user_agent: null,
                    body: null,
                    body_size: 0,
                },
                server: {},
                service: {
                    name: 'serviceName',
                },
                timestamp: 1672531200000,
                trace: {
                    sampled: true,
                    span_id: '0000000000000000',
                    trace_id: '00000000000000000000000000000000',
                    version: 0,
                },
            },
        ]);
    });

    it('Should add information about the response', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));

        const originalCrypto = globalThis.crypto;
        const randomValuesMock = vi.fn().mockImplementation((inputArray) => inputArray.map(() => 1));
        globalThis.crypto = {
            subtle: originalCrypto.subtle,
            getRandomValues: randomValuesMock,
        };

        const { RequestTracer } = await import('../../../../server/metrics/honeycomb/request-tracer.js');
        const request = new Request('http://awesome.site');
        const response = new Response('Response contents', {
            headers: {
                'Content-Type': 'application/json',
                'x-custom-header': '123',
            },
        });

        const config = {
            serviceName: 'serviceName',
            data: {
                additionalData: '123',
            },
            environment: 'dev',
        };

        const requestTracer = new RequestTracer(request, config, 'requestName');
        vi.useFakeTimers().setSystemTime(new Date('2023-01-02'));
        await requestTracer.finish(response);

        expect(requestTracer.toHoneycombEvents()).toEqual([
            {
                additionalData: '123',
                client: {
                    ip: null,
                    as_organization: undefined,
                    asn: undefined,
                    city: undefined,
                    continent: undefined,
                    country: undefined,
                    latitude: undefined,
                    longitude: undefined,
                    metro_code: undefined,
                    postal_code: undefined,
                    region: undefined,
                    region_code: undefined,
                },
                duration_ms: 86400000,
                name: 'requestName',
                ray: null,
                request: {
                    headers: {},
                    method: 'GET',
                    origin: null,
                    proto: null,
                    redirect: 'follow',
                    referer: null,
                    url: 'http://awesome.site',
                    user_agent: null,
                    body: null,
                    body_size: 0,
                    edge_request_keep_alive_status: undefined,
                    http_protocol: undefined,
                    tls_version: undefined,
                },
                server: {
                    colo: undefined,
                },
                response: {
                    headers: {
                        'content-type': 'application/json',
                        'x-custom-header': '123',
                    },
                    ok: true,
                    redirected: false,
                    status: 200,
                    statusText: 'OK',
                    url: '',
                    body: 'Response contents',
                    body_size: 17,
                },
                service: {
                    name: 'serviceName',
                },
                timestamp: 1672531200000,
                trace: {
                    sampled: true,
                    span_id: '0000000000000000',
                    trace_id: '00000000000000000000000000000000',
                    version: 0,
                    parent_id: undefined,
                },
            },
        ]);
    });

    it('Should add the trace information to the console for R2 collection', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));

        const originalCrypto = globalThis.crypto;
        const randomValuesMock = vi.fn().mockImplementation((inputArray) => inputArray.map(() => 1));
        globalThis.crypto = {
            subtle: originalCrypto.subtle,
            getRandomValues: randomValuesMock,
        };

        const { RequestTracer } = await import('../../../../server/metrics/honeycomb/request-tracer.js');
        const request = new Request('http://awesome.site');
        const response = new Response('Response contents', {
            headers: {
                'Content-Type': 'application/json',
                'x-custom-header': '123',
            },
        });

        const config = {
            serviceName: 'serviceName',
            data: {
                additionalData: '123',
            },
            environment: 'dev',
        };

        const mockConsole = {
            info: vi.fn(),
        };

        const beforeConsole = globalThis.originalConsole;
        try {
            globalThis.originalConsole = mockConsole;

            const requestTracer = new RequestTracer(request, config, 'requestName');
            vi.useFakeTimers().setSystemTime(new Date('2023-01-02'));
            await requestTracer.finish(response);

            expect(mockConsole.info).toHaveBeenCalled();
            expect(mockConsole.info).toHaveBeenCalledWith(
                '{"additionalData":"123","request":{"headers":{},"method":"GET","redirect":"follow","referer":null,"origin":null,"url":"http://awesome.site","user_agent":null,"proto":null,"body":null,"body_size":0},"ray":null,"client":{"ip":null},"server":{},"response":{"headers":{"content-type":"application/json","x-custom-header":"123"},"ok":true,"redirected":false,"status":200,"statusText":"OK","url":"","body":"Response contents","body_size":17},"timestamp":1672531200000,"name":"requestName","trace":{"version":0,"trace_id":"00000000000000000000000000000000","span_id":"0000000000000000","sampled":true},"service":{"name":"serviceName"},"duration_ms":86400000}',
                'trace-span',
                'event',
            );
        } finally {
            globalThis.originalConsole = beforeConsole;
        }
    });

    it('Should add information about errors', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));

        const originalCrypto = globalThis.crypto;
        const randomValuesMock = vi.fn().mockImplementation((inputArray) => inputArray.map(() => 1));
        globalThis.crypto = {
            subtle: originalCrypto.subtle,
            getRandomValues: randomValuesMock,
        };

        const { RequestTracer } = await import('../../../../server/metrics/honeycomb/request-tracer.js');
        const request = new Request('http://awesome.site');
        const error = new Error('Error for testing');

        const config = {
            serviceName: 'serviceName',
            data: {
                additionalData: '123',
            },
            environment: 'dev',
        };

        const requestTracer = new RequestTracer(request, config, 'requestName');
        vi.useFakeTimers().setSystemTime(new Date('2023-01-02'));
        await requestTracer.finish(null, error);

        const honeyCombEvents = requestTracer.toHoneycombEvents();
        expect(honeyCombEvents[0].response_exception).not.toBeFalsy();
        expect(honeyCombEvents[0].exception).toBe(true);
    });

    describe('traceOnErrorOnly', () => {
        const createTracer = async () => {
            const { RequestTracer } = await import('../../../../server/metrics/honeycomb/request-tracer.js');
            const request = new Request('http://awesome.site');
            const config = {
                serviceName: 'serviceName',
                dataset: 'test-dataset',
                apiKey: 'test-key',
                data: {},
                environment: 'dev',
            };
            return new RequestTracer(request, config, 'requestName');
        };

        it('Should skip sending events when traceOnErrorOnly is enabled and no error occurred', async () => {
            const tracer = await createTracer();
            tracer.enableTraceOnErrorOnly();

            const sendBatchSpy = vi.spyOn(tracer, 'sendBatch').mockResolvedValue();
            const processEventsSpy = vi.spyOn(tracer, 'processEvents').mockResolvedValue();

            const response = new Response('ok', { status: 200 });
            await tracer.finish(response);
            await tracer.sendEvents(null, {});

            expect(sendBatchSpy).not.toHaveBeenCalled();
            expect(processEventsSpy).not.toHaveBeenCalled();
        });

        it('Should send events when traceOnErrorOnly is enabled and response status is >= 400', async () => {
            const tracer = await createTracer();
            tracer.enableTraceOnErrorOnly();

            const sendBatchSpy = vi.spyOn(tracer, 'sendBatch').mockResolvedValue();
            const processEventsSpy = vi.spyOn(tracer, 'processEvents').mockResolvedValue();

            const response = new Response('error', { status: 400 });
            await tracer.finish(response);
            await tracer.sendEvents(null, {});

            expect(sendBatchSpy).toHaveBeenCalled();
            expect(processEventsSpy).toHaveBeenCalled();
        });

        it('Should send events when traceOnErrorOnly is enabled and error data is present', async () => {
            const tracer = await createTracer();
            tracer.enableTraceOnErrorOnly();

            const sendBatchSpy = vi.spyOn(tracer, 'sendBatch').mockResolvedValue();
            const processEventsSpy = vi.spyOn(tracer, 'processEvents').mockResolvedValue();

            tracer.addData({ error: { code: 400, error: 'BadRequest' } });
            await tracer.sendEvents(null, {});

            expect(sendBatchSpy).toHaveBeenCalled();
            expect(processEventsSpy).toHaveBeenCalled();
        });

        it('Should send events when traceOnErrorOnly is enabled and setError was called', async () => {
            const tracer = await createTracer();
            tracer.enableTraceOnErrorOnly();

            const sendBatchSpy = vi.spyOn(tracer, 'sendBatch').mockResolvedValue();
            const processEventsSpy = vi.spyOn(tracer, 'processEvents').mockResolvedValue();

            tracer.setError(new Error('unexpected'));
            await tracer.sendEvents(null, {});

            expect(sendBatchSpy).toHaveBeenCalled();
            expect(processEventsSpy).toHaveBeenCalled();
        });

        it('Should send events when traceOnErrorOnly is enabled and exception data is present', async () => {
            const tracer = await createTracer();
            tracer.enableTraceOnErrorOnly();

            const sendBatchSpy = vi.spyOn(tracer, 'sendBatch').mockResolvedValue();
            const processEventsSpy = vi.spyOn(tracer, 'processEvents').mockResolvedValue();

            await tracer.finish(null, new Error('exception'));
            await tracer.sendEvents(null, {});

            expect(sendBatchSpy).toHaveBeenCalled();
            expect(processEventsSpy).toHaveBeenCalled();
        });
    });
});
