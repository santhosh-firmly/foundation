import { jest } from '@jest/globals';
import createContextMock from '../mocks/context.js';

describe('Cache', () => {
    it.concurrent('Should return a cache wrapper', async () => {
        const cache = await import('../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');
    });

    it.concurrent('Should call supplier immediately if no TTL is provided', async () => {
        const cache = await import('../../server/cache.js');
        const cacheWrapper = cache.alwaysCache();
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        const supplier = jest.fn();
        await cacheWrapper(context, supplier);

        expect(supplier).toHaveBeenCalledTimes(1);
    });

    it('Should save the response to cache if no cached information is returned', async () => {
        const cacheMock = {
            saveToCache: jest.fn(),
            getFromCache: jest.fn(),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/cache.js', () => cacheMock);
        const cache = await import('../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        const supplier = jest.fn().mockReturnValue('calculatedResponse');
        const response = await cacheWrapper(context, supplier);

        expect(response).toBe('calculatedResponse');
        expect(cacheMock.getFromCache).toHaveBeenCalledTimes(1);
        expect(cacheMock.getFromCache).toHaveBeenCalledWith(context, 300);
        expect(supplier).toHaveBeenCalledTimes(1);
        expect(cacheMock.saveToCache).toHaveBeenCalledTimes(1);
        expect(cacheMock.saveToCache).toHaveBeenCalledWith(context, 300, 'calculatedResponse');
    });

    it('Should not call supplier nor save to cache if the cached response is returned', async () => {
        const cacheMock = {
            saveToCache: jest.fn(),
            getFromCache: jest.fn().mockReturnValue('cachedResponse'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/cache.js', () => cacheMock);
        const cache = await import('../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        const supplier = jest.fn().mockReturnValue('calculatedResponse');
        const response = await cacheWrapper(context, supplier);

        expect(response).toBe('cachedResponse');
        expect(cacheMock.getFromCache).toHaveBeenCalledTimes(1);
        expect(cacheMock.getFromCache).toHaveBeenCalledWith(context, 300);
        expect(supplier).toHaveBeenCalledTimes(0);
        expect(cacheMock.saveToCache).toHaveBeenCalledTimes(0);
    });

    it('Should add metrics for the cache miss result', async () => {
        const cacheMock = {
            saveToCache: jest.fn(),
            getFromCache: jest.fn(),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/cache.js', () => cacheMock);
        const cache = await import('../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        context.tracer = {
            addData: jest.fn(),
        };
        const supplier = jest.fn().mockReturnValue('calculatedResponse');
        await cacheWrapper(context, supplier);

        expect(context.tracer.addData).toHaveBeenCalled();
        expect(context.tracer.addData).toHaveBeenCalledWith({
            cache: 'MISS',
        });
    });

    it('Should add metrics for the cache hit result', async () => {
        const cacheMock = {
            saveToCache: jest.fn(),
            getFromCache: jest.fn().mockReturnValue('cachedResponse'),
        };
        jest.unstable_mockModule('../../platforms/cloudflare/cache.js', () => cacheMock);
        const cache = await import('../../server/cache.js');
        const cacheWrapper = cache.alwaysCache(300);
        expect(typeof cacheWrapper).toBe('function');

        const context = createContextMock();
        context.tracer = {
            addData: jest.fn(),
        };
        const supplier = jest.fn().mockReturnValue('calculatedResponse');
        await cacheWrapper(context, supplier);

        expect(context.tracer.addData).toHaveBeenCalled();
        expect(context.tracer.addData).toHaveBeenCalledWith({
            cache: 'HIT',
        });
    });
});
