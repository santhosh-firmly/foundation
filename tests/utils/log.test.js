import { jest } from '@jest/globals';
import { getLogger } from '../../utils/log.js';

describe('Log module', () => {
    it.concurrent('should correctly log with debug level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'debug');
        getLogger('scope').debug('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'scope', 'test');
    });

    it.concurrent('should correctly log with info level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'info');
        getLogger('scope').info('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'scope', 'test');
    });

    it.concurrent('should correctly log with warn level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'warn');
        getLogger('scope').warn('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'scope', 'test');
    });

    it.concurrent('should correctly log with error level', async () => {
        jest.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = jest.spyOn(console, 'error');
        getLogger('scope').error('test');
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), 'scope', 'test');
    });
});
