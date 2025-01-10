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
});
