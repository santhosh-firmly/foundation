import { jest } from '@jest/globals';
import createContextMock from '../mocks/context.js';
import originalWorkersHoneyCombLogger from '@cloudflare/workers-honeycomb-logger';

describe.skip('Metrics', () => {
    it('Should wrap the request entry point successfuly', async () => {
        const metricReporterEntryPoint = {
            fetch: jest.fn(),
        };
        const workersHoneyCombLoggerMock = {
            ...originalWorkersHoneyCombLogger,
            wrapModule: jest.fn().mockReturnValue(metricReporterEntryPoint),
        };
        jest.unstable_mockModule('@cloudflare/workers-honeycomb-logger', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const entryPoint = jest.fn();
        const wrappedService = wrapRequest('serviceName', 'version', entryPoint);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(metricReporterEntryPoint.fetch).toHaveBeenCalledTimes(1);
        expect(metricReporterEntryPoint.fetch).toHaveBeenCalledWith('request', env, 'ctx');
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalledTimes(1);
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: ['authorization', 'cookie', 'x-firmly-authorization'],
                serviceName: 'serviceName',
            },
            entryPoint,
        );
    });

    it('Should not wrap the request entry point if the environment variable HONEYCOMB_API_KEY is not set', async () => {
        const metricReporterEntryPoint = {
            fetch: jest.fn(),
        };
        const workersHoneyCombLoggerMock = {
            ...originalWorkersHoneyCombLogger,
            wrapModule: jest.fn().mockReturnValue(metricReporterEntryPoint),
        };
        jest.unstable_mockModule('@cloudflare/workers-honeycomb-logger', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const entryPoint = {
            fetch: jest.fn(),
        };
        const wrappedService = wrapRequest('serviceName', 'version', entryPoint);

        const env = {
            HONEYCOMB_DATASET: 'HONEYCOMB_DATASET',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(entryPoint.fetch).toHaveBeenCalledTimes(1);
        expect(metricReporterEntryPoint.fetch).toHaveBeenCalledTimes(0);
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalledTimes(1);
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: ['authorization', 'cookie', 'x-firmly-authorization'],
                serviceName: 'serviceName',
            },
            entryPoint,
        );
    });

    it('Should not wrap the request entry point if the environment variable HONEYCOMB_DATASET is not set', async () => {
        const metricReporterEntryPoint = {
            fetch: jest.fn(),
        };
        const workersHoneyCombLoggerMock = {
            ...originalWorkersHoneyCombLogger,
            wrapModule: jest.fn().mockReturnValue(metricReporterEntryPoint),
        };
        jest.unstable_mockModule('@cloudflare/workers-honeycomb-logger', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const entryPoint = {
            fetch: jest.fn(),
        };
        const wrappedService = wrapRequest('serviceName', 'version', entryPoint);

        const env = {
            HONEYCOMB_API_KEY: 'HONEYCOMB_API_KEY',
        };
        await wrappedService.fetch('request', env, 'ctx');

        expect(entryPoint.fetch).toHaveBeenCalledTimes(1);
        expect(metricReporterEntryPoint.fetch).toHaveBeenCalledTimes(0);
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalled();
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalledTimes(1);
        expect(workersHoneyCombLoggerMock.wrapModule).toHaveBeenCalledWith(
            {
                data: {
                    version: 'version',
                },
                redactRequestHeaders: ['authorization', 'cookie', 'x-firmly-authorization'],
                serviceName: 'serviceName',
            },
            entryPoint,
        );
    });
});
