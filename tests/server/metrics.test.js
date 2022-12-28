import { jest } from '@jest/globals';
import createContextMock from '../mocks/context.js';
import originalWorkersHoneyCombLogger from '@cloudflare/workers-honeycomb-logger';

describe('Metrics', () => {
    it('Should warp the request entry point successfuly', async () => {
        const workersHoneyCombLoggerMock = {
            ...originalWorkersHoneyCombLogger,
            wrapModule: jest.fn().mockReturnValue('warppedFunc'),
        };
        jest.unstable_mockModule('@cloudflare/workers-honeycomb-logger', () => workersHoneyCombLoggerMock);

        const { default: wrapRequest } = await import('../../server/metrics.js');
        const entryPoint = jest.fn();
        const warppedService = wrapRequest('serviceName', 'version', entryPoint);
        expect(warppedService).toBe('warppedFunc');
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
