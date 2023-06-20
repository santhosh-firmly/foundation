import { jest } from '@jest/globals';
import { getLogger } from '../../utils/log.js';

describe('Log module', () => {
    it('should correctly log with debug level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'debug');
        const version = '1.0.0.';
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope, version).debug(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), `v${version}#${scope}`, message);
    });

    it('should correctly log with info level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'info');
        const version = '1.0.0.';
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope, version).info(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), `v${version}#${scope}`, message);
    });

    it('should correctly log with warn level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'warn');
        const version = '1.0.0.';
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope, version).warn(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), `v${version}#${scope}`, message);
    });

    it('should correctly log with error level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'error');
        const version = '1.0.0.';
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope, version).error(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), `v${version}#${scope}`, message);
    });

    describe('unmappedError', () => {
        it('should correctly log the unmmaped error', async () => {
            jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
            const context = {
                tracer: {
                    addData: jest.fn(() => {}),
                },
            };
            const version = '1.0.0';
            const scope = 'Log-Test';
            const logger = getLogger(scope, version);

            const methodName = 'methodName';
            const message = 'additional message error';
            const errorThrown = {
                error: 'ErrorExample',
            };

            expect(() => logger.unmappedError(context, methodName, message, errorThrown)).toThrow();
            expect(context.tracer.addData).toHaveBeenCalledTimes(1);

            // prettier-ignore
            const expectedLog = `${new Date().toISOString()} v${version}#${scope}.${methodName}; ErrorNotMapped; Error thrown: ${errorThrown?.error}; Message: ${message}`;

            expect(context.tracer.addData).toHaveBeenCalledWith({
                unmapped_error: expectedLog,
            });
        });
    });
});
