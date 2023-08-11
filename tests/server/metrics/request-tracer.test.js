import { jest } from '@jest/globals';

describe('Request Tracer', () => {
    it('Should create a tracer with request information and name', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));

        const originalCrypto = globalThis.crypto;
        const randomValuesMock = jest.fn().mockImplementation((inputArray) => inputArray.map((e) => 1));
        globalThis.crypto = {
            subtle: originalCrypto.subtle,
            getRandomValues: randomValuesMock,
        };

        const { RequestTracer } = await import('../../../server/metrics/honeycomb/request-tracer.js');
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
                    url: 'http://awesome.site/',
                    user_agent: null,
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
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));

        const originalCrypto = globalThis.crypto;
        const randomValuesMock = jest.fn().mockImplementation((inputArray) => inputArray.map((e) => 1));
        globalThis.crypto = {
            subtle: originalCrypto.subtle,
            getRandomValues: randomValuesMock,
        };

        const { RequestTracer } = await import('../../../server/metrics/honeycomb/request-tracer.js');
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
        };

        const requestTracer = new RequestTracer(request, config, 'requestName');
        jest.useFakeTimers().setSystemTime(new Date('2023-01-02'));
        requestTracer.finish(response);

        expect(requestTracer.toHoneycombEvents()).toEqual([
            {
                additionalData: '123',
                client: {
                    ip: null,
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
                    url: 'http://awesome.site/',
                    user_agent: null,
                },
                server: {},
                response: {
                    headers: {
                        'content-type': 'application/json',
                        'x-custom-header': '123',
                    },
                    ok: true,
                    redirected: false,
                    status: 200,
                    statusText: '',
                    url: '',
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
                },
            },
        ]);
    });

    // it('Should add information about errors', async () => {
    //     jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));

    //     const originalCrypto = globalThis.crypto;
    //     const randomValuesMock = jest.fn().mockImplementation((inputArray) => inputArray.map((e) => 1));
    //     globalThis.crypto = {
    //         subtle: originalCrypto.subtle,
    //         getRandomValues: randomValuesMock,
    //     };

    //     const { RequestTracer } = await import('../../../server/metrics/honeycomb/request-tracer.js');
    //     const request = new Request('http://awesome.site');
    //     const error = new Error('Error for testing');

    //     const config = {
    //         serviceName: 'serviceName',
    //         data: {
    //             additionalData: '123',
    //         },
    //     };

    //     const requestTracer = new RequestTracer(request, config, 'requestName');
    //     jest.useFakeTimers().setSystemTime(new Date('2023-01-02'));
    //     requestTracer.finish(null, error);

    //     expect(requestTracer.toHoneycombEvents()).toEqual([
    //         {
    //             additionalData: '123',
    //             client: {
    //                 ip: null,
    //             },
    //             duration_ms: 86400000,
    //             exception: true,
    //             name: 'requestName',
    //             ray: null,
    //             request: {
    //                 headers: {},
    //                 method: 'GET',
    //                 origin: null,
    //                 proto: null,
    //                 redirect: 'follow',
    //                 referer: null,
    //                 url: 'http://awesome.site/',
    //                 user_agent: null,
    //             },
    //             response_exception:
    //                 '{"stack":"Error: Error for testing\\n    at Object.<anonymous> (/Users/firmly-romeu/rep/firmly/foundation-edge/tests/server/metrics/request-tracer.test.js:153:23)","message":"Error for testing"}',
    //             stacktrace:
    //                 'Error: Error for testing\n    at Object.<anonymous> (/Users/firmly-romeu/rep/firmly/foundation-edge/tests/server/metrics/request-tracer.test.js:153:23)',
    //             server: {},
    //             service: {
    //                 name: 'serviceName',
    //             },
    //             timestamp: 1672531200000,
    //             trace: {
    //                 sampled: true,
    //                 span_id: '0000000000000000',
    //                 trace_id: '00000000000000000000000000000000',
    //                 version: 0,
    //             },
    //         },
    //     ]);
    // });
});
