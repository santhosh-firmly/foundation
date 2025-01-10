import { beforeEach, describe, expect, it, vi } from 'vitest';

import createContextMock from '../mocks/context.js';

vi.mock('../../../platforms/cloudflare/cache.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Cache', () => {
    it('Should return a cache wrapper', async () => {
        const cache = await import('../../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');
    });

    it('Should call supplier immediately if no TTL is provided', async () => {
        const cache = await import('../../../server/cache.js');
        const cacheWrapper = cache.alwaysCache();
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        const supplier = vi.fn();
        await cacheWrapper(context, supplier);

        expect(supplier).toHaveBeenCalledTimes(1);
    });

    it('Should save the response to cache if no cached information is returned', async () => {
        const cacheMock = await import('../../../platforms/cloudflare/cache.js');
        cacheMock.saveToCache = vi.fn();
        cacheMock.getFromCache = vi.fn();

        const cache = await import('../../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        const supplier = vi.fn().mockReturnValue('calculatedResponse');
        const response = await cacheWrapper(context, supplier);

        expect(response).toBe('calculatedResponse');
        expect(cacheMock.getFromCache).toHaveBeenCalledTimes(1);
        expect(cacheMock.getFromCache).toHaveBeenCalledWith(context, 300);
        expect(supplier).toHaveBeenCalledTimes(1);
        expect(cacheMock.saveToCache).toHaveBeenCalledTimes(1);
        expect(cacheMock.saveToCache).toHaveBeenCalledWith(context, 300, 'calculatedResponse');
    });

    it('Should not call supplier nor save to cache if the cached response is returned', async () => {
        const cacheMock = await import('../../../platforms/cloudflare/cache.js');
        cacheMock.saveToCache = vi.fn();
        cacheMock.getFromCache = vi.fn().mockReturnValue('cachedResponse');

        const cache = await import('../../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        const supplier = vi.fn().mockReturnValue('calculatedResponse');
        const response = await cacheWrapper(context, supplier);

        expect(response).toBe('cachedResponse');
        expect(cacheMock.getFromCache).toHaveBeenCalledTimes(1);
        expect(cacheMock.getFromCache).toHaveBeenCalledWith(context, 300);
        expect(supplier).toHaveBeenCalledTimes(0);
        expect(cacheMock.saveToCache).toHaveBeenCalledTimes(0);
    });

    it('Should add metrics for the cache miss result', async () => {
        const cacheMock = await import('../../../platforms/cloudflare/cache.js');
        cacheMock.saveToCache = vi.fn();
        cacheMock.getFromCache = vi.fn();

        const cache = await import('../../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        context.tracer = {
            addData: vi.fn(),
        };
        const supplier = vi.fn().mockReturnValue('calculatedResponse');
        await cacheWrapper(context, supplier);

        expect(context.tracer.addData).toHaveBeenCalled();
        expect(context.tracer.addData).toHaveBeenCalledWith({
            cache: 'MISS',
        });
    });

    it('Should add metrics for the cache hit result', async () => {
        const cacheMock = await import('../../../platforms/cloudflare/cache.js');
        cacheMock.saveToCache = vi.fn();
        cacheMock.getFromCache = vi.fn().mockReturnValue('cachedResponse');

        const cache = await import('../../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        context.tracer = {
            addData: vi.fn(),
        };
        const supplier = vi.fn().mockReturnValue('calculatedResponse');
        await cacheWrapper(context, supplier);

        expect(context.tracer.addData).toHaveBeenCalled();
        expect(context.tracer.addData).toHaveBeenCalledWith({
            cache: 'HIT',
        });
    });
});
