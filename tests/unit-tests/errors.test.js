import { describe, expect, it } from 'vitest';

import { ErrorCheckout, FirmlyAlertableError, FirmlyError } from '../../errors.js';

describe('Errors', () => {
    it('Should keep object as instance of AlertError when using extend method', async () => {
        const error = new FirmlyAlertableError({
            code: 404,
            error: 'Error Test',
            description: 'This is a test error.',
        });

        const newError = error.extend({
            description: 'This is an extended version of the previous error.',
        });

        expect(newError.isFirmlyError()).toEqual(true);
        expect(newError.isFirmlyAlertableError()).toEqual(true);
        expect(
            newError.equals({
                code: 404,
                error: 'Error Test',
                description: 'This is an extended version of the previous error.',
            }),
        ).toEqual(true);
    });

    it('Should keep object as instance of FirmlyError when using extend method', async () => {
        const error = new FirmlyError({
            code: 404,
            error: 'Error Test',
            description: 'This is a test error.',
        });

        const newError = error.extend({
            description: 'This is an extended version of the previous error.',
        });

        expect(newError.isFirmlyError()).toEqual(true);
        expect(newError.isFirmlyAlertableError()).toEqual(false);
        expect(
            newError.equals({
                code: 404,
                error: 'Error Test',
                description: 'This is an extended version of the previous error.',
            }),
        ).toEqual(true);
    });

    it('Should not extend an null or undefined attribute', async () => {
        const error = ErrorCheckout.extend({
            description: undefined,
            error: null,
        });

        expect(error).toEqual({
            code: 412,
            error: 'CheckoutError',
            description: 'Payment info or billing address invalid.',
        });
    });

    describe('FirmlyAlertableError', () => {
        describe('constructor', () => {
            it('Should create an instance with all properties', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                expect(error.code).toBe(404);
                expect(error.error).toBe('TestError');
                expect(error.description).toBe('Test description');
            });

            it('Should serialize correctly in JSON.stringify', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const jsonString = JSON.stringify(error);
                const parsed = JSON.parse(jsonString);

                expect(parsed.code).toBe(404);
                expect(parsed.error).toBe('TestError');
                expect(parsed.description).toBe('Test description');
            });

            it('Should include all properties in Object.keys()', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const keys = Object.keys(error);
                expect(keys).toContain('code');
                expect(keys).toContain('error');
                expect(keys).toContain('description');
            });
        });

        describe('isFirmlyAlertableError', () => {
            it('Should always return true', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                expect(error.isFirmlyAlertableError()).toBe(true);
            });
        });

        describe('makeNonAlertable', () => {
            it('Should return a new instance without mutating the original', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.makeNonAlertable();

                expect(originalError.isFirmlyAlertableError()).toBe(true);
                expect(nonAlertableError.isFirmlyAlertableError()).toBe(false);
                expect(nonAlertableError).not.toBe(originalError);
            });

            it('Should preserve all error properties in the new instance', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.makeNonAlertable();

                expect(nonAlertableError.code).toBe(404);
                expect(nonAlertableError.error).toBe('TestError');
                expect(nonAlertableError.description).toBe('Test description');
            });

            it('Should serialize correctly in JSON.stringify', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.makeNonAlertable();
                const jsonString = JSON.stringify(nonAlertableError);
                const parsed = JSON.parse(jsonString);

                expect(parsed.code).toBe(404);
                expect(parsed.error).toBe('TestError');
                expect(parsed.description).toBe('Test description');
            });

            it('Should return an instance of FirmlyError', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.makeNonAlertable();

                expect(nonAlertableError).toBeInstanceOf(FirmlyError);
                expect(nonAlertableError).not.toBeInstanceOf(FirmlyAlertableError);
                expect(nonAlertableError.isFirmlyError()).toBe(true);
            });

            it('Should work correctly with extended errors', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const extendedError = originalError.extend({
                    description: 'Extended description',
                });

                const nonAlertableError = extendedError.makeNonAlertable();

                expect(extendedError.isFirmlyAlertableError()).toBe(true);
                expect(nonAlertableError.isFirmlyAlertableError()).toBe(false);
                expect(nonAlertableError.description).toBe('Extended description');
            });
        });
    });
});
