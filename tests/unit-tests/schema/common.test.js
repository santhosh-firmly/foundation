import { describe, expect, it } from 'vitest';

import { PaymentSummary } from '../../../schema/common-schema.js';
import { uuid, email, isoDate, uri } from '../../../schema/common.js';
import { optional, validate } from '../../../schema/definitions.js';

describe('Common schema constructs', () => {
    describe('payment_summary', () => {
        const paymentSummaryValidator = optional(PaymentSummary);
        it('Should correctly accept credit card', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'CreditCard',
                    month: 6,
                    last_four: '1234',
                    year: 2028,
                    card_type: 'visa',
                });
            } catch (err) {
                error = err;
            }
            expect(error).toBeFalsy();
        });
        it('Should correctly accept PayPal', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'PayPal',
                    attributes: {
                        paypal_token: 'string',
                        url: 'http://www.www.com',
                        sandbox: false,
                        requires_review: false,
                        payer_id: 'Tester',
                    },
                });
            } catch (err) {
                error = err;
            }
            expect(error).toBeFalsy();
        });
        it.todo('Should correctly fail if PayPal attribute is missing', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'PayPal',
                    attributes: {
                        url: 'http://www.www.com',
                        sandbox: false,
                        requires_review: false,
                        payer_id: 'Tester',
                    },
                });
            } catch (err) {
                error = err;
            }
            expect(error.key).toBe('paypal_token');
        });
        it.todo('Should correctly fail with PayPal format using CreditCardOne', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'PayPal',
                    month: 6,
                    last_four: '1234',
                    year: 2028,
                    card_type: 'visa',
                });
            } catch (err) {
                error = err;
            }
            expect(error.key).toBe('attributes');
        });
        // The current tech debt on schema allows month to be object and missing values
        it.todo('Should correctly not accept credit card with invalid format', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'CreditCard',
                    month: {},
                    last_four: '1234',
                    year: 2028,
                    card_type: 'visa',
                });
            } catch (err) {
                error = err;
            }
            expect(error.key).toBe('month');
        });
        it.todo('Should correctly not accept credit card with missing values', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'CreditCard',
                    month: 6,
                    year: 2028,
                    card_type: 'visa',
                });
            } catch (err) {
                error = err;
            }
            expect(error.key).toBe('last_four');
        });
        it('Should correctly accept ClickToPay with card_art', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'ClickToPay',
                    card_art: 'https://card-art.example.com/visa.png',
                });
            } catch (err) {
                error = err;
            }
            expect(error).toBeFalsy();
        });
        it('Should correctly accept ClickToPay without card_art', async () => {
            let error;
            try {
                paymentSummaryValidator.assert({
                    payment_type: 'ClickToPay',
                });
            } catch (err) {
                error = err;
            }
            expect(error).toBeFalsy();
        });
    });

    describe('uuid', () => {
        it('Should correctly accept lowercase UUID', async () => {
            const [error, value] = validate('8d847d15-87b8-4598-bd5a-36c9535702de', uuid());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('8d847d15-87b8-4598-bd5a-36c9535702de');
        });

        it('Should correctly accept uppercase UUID', async () => {
            const [error, value] = validate('EF3105B8-6CE2-42DF-AA8B-2BADE923DCF8', uuid());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('EF3105B8-6CE2-42DF-AA8B-2BADE923DCF8');
        });

        it('Should reject non uuid values', async () => {
            const [error] = validate('123', uuid());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `UUID`, but received: `"123"`');
        });
    });

    describe('email', () => {
        it('Should correctly accept email addresses', async () => {
            const [error, value] = validate('testing@email.com', email());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('testing@email.com');
        });

        it('Should reject malformed email addresses', async () => {
            const [error] = validate('@email', email());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `e-mail`, but received: `"@email"`');
        });

        it('Should reject malformed email addresses', async () => {
            const [error] = validate('testingemail.com', email());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `e-mail`, but received: `"testingemail.com"`');
        });
    });

    describe('isoDate', () => {
        it('Should correctly accept ISO8601 dates', async () => {
            const [error, value] = validate('2017-08-26T16:31:02.349Z', isoDate());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('2017-08-26T16:31:02.349Z');
        });

        it('Should correctly accept ISO8601 dates without milliseconds', async () => {
            const [error, value] = validate('2017-08-26T16:31:02Z', isoDate());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('2017-08-26T16:31:02Z');
        });

        it('Should correctly accept ISO8601 dates without seconds', async () => {
            const [error, value] = validate('2017-08-26T16:31Z', isoDate());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('2017-08-26T16:31Z');
        });

        it('Should reject malformed dates', async () => {
            const [error] = validate('-08-26T16:31:02.349Z', isoDate());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `ISO8601Date`, but received: `"-08-26T16:31:02.349Z"`');
        });
    });

    describe('uri', () => {
        it('Should correctly accept url format - https', async () => {
            const [error, value] = validate('https://url.com/testing', uri());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('https://url.com/testing');
        });
        it('Should correctly accept url format - http', async () => {
            const [error, value] = validate('http://url.com/testing', uri());
            expect(error).toBeFalsy();
            expect(value).not.toBeFalsy();
            expect(value).toBe('http://url.com/testing');
        });

        it('Should reject malformed uri - doesnt start with http or https', async () => {
            const [error] = validate('url.com/testing', uri());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `URI`, but received: `"url.com/testing"`');
        });
        it('Should reject malformed uri - not url', async () => {
            const [error] = validate('notaurl', uri());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `URI`, but received: `"notaurl"`');
        });
        it('Should reject malformed uri - undefined parameter', async () => {
            const [error] = validate(undefined, uri());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `URI`, but received: `undefined`');
        });
        it('Should reject malformed uri - has null', async () => {
            const [error] = validate('https://null.com', uri());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `URI`, but received: `"https://null.com"`');
        });
        it('Should reject malformed uri - has undefined', async () => {
            const [error] = validate('https://undefined.com', uri());
            expect(error).not.toBeFalsy();
            expect(error.message).toBe('Expected a value of type `URI`, but received: `"https://undefined.com"`');
        });
    });
});
