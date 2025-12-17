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
            it('Should set _isAlertable to true by default', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                expect(error._isAlertable).toBe(true);
            });

            it('Should make _isAlertable non-enumerable', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const propertyDescriptor = Object.getOwnPropertyDescriptor(error, '_isAlertable');
                expect(propertyDescriptor.enumerable).toBe(false);
                expect(propertyDescriptor.value).toBe(true);
                expect(propertyDescriptor.writable).toBe(true);
                expect(propertyDescriptor.configurable).toBe(true);
            });

            it('Should not appear in JSON.stringify output', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const jsonString = JSON.stringify(error);
                const parsed = JSON.parse(jsonString);

                expect(parsed._isAlertable).toBeUndefined();
                expect(parsed.code).toBe(404);
                expect(parsed.error).toBe('TestError');
                expect(parsed.description).toBe('Test description');
            });

            it('Should not appear in Object.keys()', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const keys = Object.keys(error);
                expect(keys).not.toContain('_isAlertable');
                expect(keys).toContain('code');
                expect(keys).toContain('error');
                expect(keys).toContain('description');
            });

            it('Should preserve _isAlertable if already defined and ensure it is non-enumerable', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                    _isAlertable: false,
                });

                expect(error._isAlertable).toBe(false);
                const propertyDescriptor = Object.getOwnPropertyDescriptor(error, '_isAlertable');
                expect(propertyDescriptor.enumerable).toBe(false);
            });
        });

        describe('isFirmlyAlertableError', () => {
            it('Should return true when _isAlertable is true', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                expect(error.isFirmlyAlertableError()).toBe(true);
            });

            it('Should return true when _isAlertable is undefined', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                // Manually set to undefined (though constructor should prevent this)
                Object.defineProperty(error, '_isAlertable', {
                    value: undefined,
                    enumerable: false,
                    writable: true,
                    configurable: true,
                });

                expect(error.isFirmlyAlertableError()).toBe(true);
            });

            it('Should return false when _isAlertable is false', () => {
                const error = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                error._isAlertable = false;
                expect(error.isFirmlyAlertableError()).toBe(false);
            });
        });

        describe('setNonAlertable', () => {
            it('Should return a new instance without mutating the original', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.setNonAlertable();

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

                const nonAlertableError = originalError.setNonAlertable();

                expect(nonAlertableError.code).toBe(404);
                expect(nonAlertableError.error).toBe('TestError');
                expect(nonAlertableError.description).toBe('Test description');
            });

            it('Should set _isAlertable to false on the new instance', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.setNonAlertable();

                expect(nonAlertableError._isAlertable).toBe(false);
            });

            it('Should make _isAlertable non-enumerable on the new instance', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.setNonAlertable();

                const propertyDescriptor = Object.getOwnPropertyDescriptor(nonAlertableError, '_isAlertable');
                expect(propertyDescriptor.enumerable).toBe(false);
                expect(propertyDescriptor.value).toBe(false);
            });

            it('Should not include _isAlertable in JSON.stringify output', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.setNonAlertable();
                const jsonString = JSON.stringify(nonAlertableError);
                const parsed = JSON.parse(jsonString);

                expect(parsed._isAlertable).toBeUndefined();
                expect(parsed.code).toBe(404);
                expect(parsed.error).toBe('TestError');
                expect(parsed.description).toBe('Test description');
            });

            it('Should return an instance of FirmlyAlertableError', () => {
                const originalError = new FirmlyAlertableError({
                    code: 404,
                    error: 'TestError',
                    description: 'Test description',
                });

                const nonAlertableError = originalError.setNonAlertable();

                expect(nonAlertableError).toBeInstanceOf(FirmlyAlertableError);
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

                const nonAlertableError = extendedError.setNonAlertable();

                expect(extendedError.isFirmlyAlertableError()).toBe(true);
                expect(nonAlertableError.isFirmlyAlertableError()).toBe(false);
                expect(nonAlertableError.description).toBe('Extended description');
            });
        });
    });
});
