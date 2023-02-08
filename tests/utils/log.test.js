import { jest } from '@jest/globals';
import { getLogger } from '../../utils/log.js';
import { ErrorUnexpected } from '../../errors.js';

describe('Log module', () => {
    it('should correctly log with debug level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'debug');
        getLogger('1.0.0').debug('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'v1.0.0', 'test');
    });

    it('should correctly log with info level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'info');
        getLogger('1.0.0').info('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'v1.0.0', 'test');
    });

    it('should correctly log with warn level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'warn');
        getLogger('1.0.0').warn('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'v1.0.0', 'test');
    });

    it('should correctly log with error level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'error');
        getLogger('1.0.0').error('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'v1.0.0', 'test');
    });

    describe('logEnrichAndThrowError', () => {
        it('should correctly log with error level and throw it', async () => {
            jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
            const spy = jest.spyOn(console, 'error');
            const version = '1.0.0';
            const logger = getLogger(version);

            const methodName = 'methodName';
            const message = 'additional message error';

            try {
                logger.logEnrichAndThrowError({}, methodName, ErrorUnexpected, message);
            } catch (error) {
                expect(error.description).toBe('Unexpected server error. additional message error');
            }

            expect(spy).toHaveBeenCalledTimes(1);
            expect(spy).toHaveBeenCalledWith(
                new Date('2023-01-01T00:00:00.000Z').toISOString(),
                `v${version}#${methodName}`,
                ErrorUnexpected.error,
                message,
            );
        });

        it('should correctly log with error level and throw it when error is not mapped', async () => {
            jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
            const spy = jest.spyOn(console, 'error');
            const version = '1.0.0';
            const logger = getLogger(version);

            const methodName = 'methodName';
            const message = 'additional message error';

            try {
                logger.logEnrichAndThrowError({}, methodName, ErrorUnexpected, message, false);
            } catch (error) {
                expect(error.description).toBe('Unexpected server error. additional message error');
            }

            expect(spy).toHaveBeenCalledTimes(1);
            expect(spy).toHaveBeenCalledWith(
                new Date('2023-01-01T00:00:00.000Z').toISOString(),
                `v${version}#${methodName}`,
                `Error not mapped. Error thrown: ${ErrorUnexpected.error}`,
                message,
            );
        });
    });
});
