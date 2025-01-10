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
});
