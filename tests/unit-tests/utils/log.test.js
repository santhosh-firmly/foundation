import { describe, expect, it, vi } from 'vitest';

import { getLogger } from '../../../utils/log.js';

describe('Log module', () => {
    it('should log with debug level', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = vi.spyOn(console, 'debug');
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope).debug(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), scope, message);
    });

    it('should log with info level', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = vi.spyOn(console, 'info');
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope).info(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), scope, message);
    });

    it('should log with warn level', async () => {
        vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));
        const spy = vi.spyOn(console, 'warn');
        const scope = 'SCOPE';
        const message = 'test';
        getLogger(scope).warn(message);
        expect(spy).toHaveBeenCalledTimes(1);
        expect(spy).toHaveBeenCalledWith(new Date('2023-01-01T00:00:00.000Z').toISOString(), scope, message);
    });

    describe('unmappedError', () => {
        it('should log the unmmaped error', async () => {
            vi.useFakeTimers().setSystemTime(new Date('2023-01-01'));
            const context = {
                tracer: {
                    addData: vi.fn(() => {}),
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

            expect(context.tracer.addData).toHaveBeenCalledWith({
                unmapped_error: {
                    error: 'ErrorExample',
                    message: 'additional message error',
                    method_name: 'methodName',
                    scope: 'Log-Test',
                },
            });
        });
    });
});
