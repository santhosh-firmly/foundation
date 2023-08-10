import { jest } from '@jest/globals';

import * as originalModuleWrapper from '../../server/metrics/honeycomb/wrappers/module-wrapper.js';

describe('Metrics', () => {
    it('Should wrap the request entry point successfuly', async () => {
        const originalService = {
            fetch: jest.fn(),
        };
        const wrappedFetch = {
            fetch: jest.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = {
            ...originalModuleWrapper,
            cloudflareWorkerWrapper: jest.fn().mockReturnValue(wrappedFetch),
        };
        jest.unstable_mockModule('../../server/metrics/honeycomb/wrappers/module-wrapper.js', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(originalService.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).toHaveBeenCalled();
        expect(wrappedFetch.fetch).toHaveBeenCalledTimes(1);
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key'],
                redactResponseHeaders: ['set-cookie'],
                serviceName: 'serviceName',
            },
            originalService,
        );
    });

    it('Should not wrap the request entry point if the environment variable HONEYCOMB_API_KEY is not set', async () => {
        const originalService = {
            fetch: jest.fn(),
        };
        const wrappedFetch = {
            fetch: jest.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = {
            ...originalModuleWrapper,
            cloudflareWorkerWrapper: jest.fn().mockReturnValue(wrappedFetch),
        };
        jest.unstable_mockModule('../../server/metrics/honeycomb/wrappers/module-wrapper.js', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(originalService.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).not.toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key'],
                redactResponseHeaders: ['set-cookie'],
                serviceName: 'serviceName',
            },
            originalService,
        );
    });

    it('Should not wrap the request entry point if the environment variable HONEYCOMB_DATASET is not set', async () => {
        const originalService = {
            fetch: jest.fn(),
        };
        const wrappedFetch = {
            fetch: jest.fn().mockImplementation((...args) => originalService.fetch(...args)),
        };

        const workersHoneyCombLoggerMock = {
            ...originalModuleWrapper,
            cloudflareWorkerWrapper: jest.fn().mockReturnValue(wrappedFetch),
        };
        jest.unstable_mockModule('../../server/metrics/honeycomb/wrappers/module-wrapper.js', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const wrappedService = wrapRequest('serviceName', 'version', originalService);

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(originalService.fetch).toHaveBeenCalledTimes(1);
        expect(originalService.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledTimes(1);
        expect(wrappedFetch.fetch).not.toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.cloudflareWorkerWrapper).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: ['authorization', 'cookie', 'x-hava-alpa', 'x-firmly-authorization', 'x-firmly-key'],
                redactResponseHeaders: ['set-cookie'],
                serviceName: 'serviceName',
            },
            originalService,
        );
    });
});
