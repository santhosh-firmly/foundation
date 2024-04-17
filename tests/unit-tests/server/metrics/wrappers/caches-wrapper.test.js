import { describe, expect, it, vi } from 'vitest';
import { wrapCaches } from '../../../../../server/metrics/honeycomb/wrappers/caches-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('Caches Wrapper', () => {
    it('Should wrap the global caches.default object for success matches call', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        const wrappedAccessor = wrapCaches(tracer);

        const matchesSpy = vi.spyOn(globalThis.originalCaches.default, 'match');
        await wrappedAccessor.default.match(new Request('http://awesome.site/cache-test'));

        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(matchesSpy).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the global caches.default object for failed matches call', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        const wrappedAccessor = wrapCaches(tracer);

        const error = new Error('Error for testing');
        const matchesSpy = vi.spyOn(globalThis.originalCaches.default, 'match').mockImplementation(async () => {
            throw error;
        });

        await expect(wrappedAccessor.default.match(new Request('http://awesome.site/cache-test'))).rejects.toThrowError(
            'Error for testing',
        );

        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(matchesSpy).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
        expect(spans[0].addData).toHaveBeenCalledWith({
            exception: error,
        });
    });

    it('Should not wrap the global.caches element more than once for matches', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        wrapCaches(tracer);
        const wrappedAccessor = wrapCaches(tracer);

        const matchesSpy = vi.spyOn(globalThis.originalCaches.default, 'match');
        await wrappedAccessor.default.match(new Request('http://awesome.site/cache-test'));

        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(matchesSpy).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the global caches.default object for success put call', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        const wrappedAccessor = wrapCaches(tracer);

        const putSpy = vi.spyOn(globalThis.originalCaches.default, 'put');
        await wrappedAccessor.default.put(new Request('http://awesome.site/cache-test'), new Response());

        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(putSpy).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the global caches.default object for failed put call', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        const wrappedAccessor = wrapCaches(tracer);

        const error = new Error('Error for testing');
        const putSpy = vi.spyOn(globalThis.originalCaches.default, 'put').mockImplementation(async () => {
            throw error;
        });
        await expect(wrappedAccessor.default.put(new Request('http://awesome.site/cache-test'), new Response())).rejects.toThrowError(
            'Error for testing',
        );

        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(putSpy).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
        expect(spans[0].addData).toHaveBeenCalledWith({
            exception: error,
        });
    });

    it('Should not wrap the global.caches element more than once for put', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        wrapCaches(tracer);
        const wrappedAccessor = wrapCaches(tracer);

        const putSpy = vi.spyOn(globalThis.originalCaches.default, 'put');
        await wrappedAccessor.default.put(new Request('http://awesome.site/cache-test'), new Response());

        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(putSpy).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should disable direct cache access', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        wrapCaches(tracer);

        expect(() => {
            globalThis.caches.default.match(new Request('http://awesome.site'));
        }).toThrowError();
    });
});
