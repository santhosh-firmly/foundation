import { describe, expect, it, vi } from 'vitest';

import { wrapFetcher } from '../../../../../server/metrics/honeycomb/wrappers/fetcher-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('Fetcher Wrapper', () => {
    it('Should wrap the fetch function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalFetcher = {
            fetch: vi.fn(),
        };
        const wrappedAccessor = wrapFetcher(tracer, 'bindingName', originalFetcher, 'bindingType', { id: 'id' });
        await wrappedAccessor.fetch(new Request('http://awesome.site/cache-test'));

        expect(originalFetcher.fetch).toHaveBeenCalledTimes(1);
        const requestSent = originalFetcher.fetch.mock.calls[0][0];

        // Verify if tracing headers are present
        expect(requestSent.headers.get('traceparent')).toEqual('traceparent');
        expect(requestSent.headers.get('tracestate')).toEqual('tracestate');

        // Verify if additional data was correctly reported
        expect(spans[0].addData).toHaveBeenCalledWith({ id: 'id' });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the fetch function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalFetcher = {
            fetch: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapFetcher(tracer, 'bindingName', originalFetcher, 'bindingType', { id: 'id' });
        await expect(wrappedAccessor.fetch(new Request('http://awesome.site/cache-test'))).rejects.toThrowError('Error for testing');

        expect(originalFetcher.fetch).toHaveBeenCalledTimes(1);
        const requestSent = originalFetcher.fetch.mock.calls[0][0];

        // Verify if tracing headers are present
        expect(requestSent.headers.get('traceparent')).toEqual('traceparent');
        expect(requestSent.headers.get('tracestate')).toEqual('tracestate');

        // Verify if additional data was correctly reported
        expect(spans[0].addData).toHaveBeenCalledWith({ id: 'id' });

        // Verify if the error is reported correctly
        expect(spans[0].addData).toHaveBeenCalledWith({ exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    describe('RPC method proxying', () => {
        it('Should wrap RPC methods and report success', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalBinding = {
                fetch: vi.fn(),
                customMethod: vi.fn().mockResolvedValue({ result: 'success' }),
            };

            const wrappedBinding = wrapFetcher(tracer, 'bindingName', originalBinding, 'bindingType');
            const result = await wrappedBinding.customMethod('arg1', 'arg2');

            expect(result).toEqual({ result: 'success' });
            expect(originalBinding.customMethod).toHaveBeenCalledWith('arg1', 'arg2');
            expect(tracer.startChildSpan).toHaveBeenCalledWith('rpc-customMethod', 'bindingName');
            expect(spans[0].addData).toHaveBeenCalledWith({
                binding_name: 'bindingName',
                method_name: 'customMethod',
                args_length: 2,
            });
            expect(spans[0].finish).toHaveBeenCalledTimes(1);
        });

        it('Should wrap RPC methods and report failure', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const error = new Error('RPC method failed');
            const originalBinding = {
                fetch: vi.fn(),
                customMethod: vi.fn().mockRejectedValue(error),
            };

            const wrappedBinding = wrapFetcher(tracer, 'bindingName', originalBinding, 'bindingType');

            await expect(wrappedBinding.customMethod('arg1')).rejects.toThrowError('RPC method failed');

            expect(originalBinding.customMethod).toHaveBeenCalledWith('arg1');
            expect(spans[0].addData).toHaveBeenCalledWith({
                binding_name: 'bindingName',
                method_name: 'customMethod',
                args_length: 1,
            });
            expect(spans[0].addData).toHaveBeenCalledWith({
                exception: error,
            });
            expect(spans[0].finish).toHaveBeenCalledTimes(1);
        });
    });

    describe('Fetch naming logic', () => {
        it('Should use init.name when provided', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalFetcher = {
                fetch: vi.fn(),
            };
            const wrappedAccessor = wrapFetcher(tracer, 'bindingName', originalFetcher, 'bindingType');

            await wrappedAccessor.fetch('http://example.com', { name: 'customName' });

            expect(tracer.startChildSpan).toHaveBeenCalledWith('bindingName_customName', 'bindingType');
        });

        it('Should use input.name when provided as Request object', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalFetcher = {
                fetch: vi.fn(),
            };
            const wrappedAccessor = wrapFetcher(tracer, 'bindingName', originalFetcher, 'bindingType');

            const request = new Request('http://example.com');
            request.name = 'requestName';

            await wrappedAccessor.fetch(request);

            expect(tracer.startChildSpan).toHaveBeenCalledWith('bindingName_requestName', 'bindingType');
        });

        it('Should prioritize init.name over input.name', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalFetcher = {
                fetch: vi.fn(),
            };
            const wrappedAccessor = wrapFetcher(tracer, 'bindingName', originalFetcher, 'bindingType');

            const request = new Request('http://example.com');
            request.name = 'requestName';

            await wrappedAccessor.fetch(request, { name: 'initName' });

            expect(tracer.startChildSpan).toHaveBeenCalledWith('bindingName_initName', 'bindingType');
        });
    });

    describe('Property access', () => {
        it('Should return non-function properties directly', () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalBinding = {
                fetch: vi.fn(),
                someProperty: 'value',
                numberProperty: 42,
                objectProperty: { nested: 'object' },
            };

            const wrappedBinding = wrapFetcher(tracer, 'bindingName', originalBinding, 'bindingType');

            expect(wrappedBinding.someProperty).toBe('value');
            expect(wrappedBinding.numberProperty).toBe(42);
            expect(wrappedBinding.objectProperty).toEqual({ nested: 'object' });
            expect(tracer.startChildSpan).not.toHaveBeenCalled();
        });

        it('Should not wrap special methods (toJSON, toString, inspect)', () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalBinding = {
                fetch: vi.fn(),
                toJSON: vi.fn().mockReturnValue('json'),
                toString: vi.fn().mockReturnValue('string'),
                inspect: vi.fn().mockReturnValue('inspect'),
            };

            const wrappedBinding = wrapFetcher(tracer, 'bindingName', originalBinding, 'bindingType');

            // These methods should be returned directly, not wrapped
            expect(wrappedBinding.toJSON).toBe(originalBinding.toJSON);
            expect(wrappedBinding.toString).toBe(originalBinding.toString);
            expect(wrappedBinding.inspect).toBe(originalBinding.inspect);

            // Call them to ensure they work
            wrappedBinding.toJSON();
            wrappedBinding.toString();
            wrappedBinding.inspect();

            // No spans should be created for these special methods
            expect(tracer.startChildSpan).not.toHaveBeenCalled();
        });
    });

    describe('Tracestate header handling', () => {
        it('Should handle missing tracestate header gracefully', async () => {
            const tracerWithoutTracestate = {
                startChildSpan: vi.fn(() => ({
                    eventMeta: {
                        trace: {
                            getHeaders: vi.fn(() => ({
                                traceparent: 'traceparent-only',
                                // No tracestate
                            })),
                        },
                    },
                    addRequest: vi.fn(),
                    addResponse: vi.fn(),
                    addData: vi.fn(),
                    finish: vi.fn(),
                })),
            };

            const originalFetcher = {
                fetch: vi.fn().mockResolvedValue(new Response()),
            };

            const wrappedAccessor = wrapFetcher(tracerWithoutTracestate, 'bindingName', originalFetcher, 'bindingType');
            await wrappedAccessor.fetch(new Request('http://example.com'));

            const requestSent = originalFetcher.fetch.mock.calls[0][0];
            expect(requestSent.headers.get('traceparent')).toEqual('traceparent-only');
            expect(requestSent.headers.get('tracestate')).toBeNull();
        });
    });

    describe('Additional data handling', () => {
        it('Should handle missing additional data', async () => {
            const spans = [];
            const tracer = createTracerMock(spans);

            const originalFetcher = {
                fetch: vi.fn(),
            };

            // No additionalData parameter
            const wrappedAccessor = wrapFetcher(tracer, 'bindingName', originalFetcher, 'bindingType');
            await wrappedAccessor.fetch(new Request('http://example.com'));

            // Should not call addData for additional data
            const addDataCalls = spans[0].addData.mock.calls;
            expect(addDataCalls).toHaveLength(0);
        });
    });
});
