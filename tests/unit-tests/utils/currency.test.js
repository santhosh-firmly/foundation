import { describe, expect, it } from 'vitest';

import toCurrency from '../../../utils/currency.js';

describe('toCurrency', () => {
    it('should return a currency formatted object', () => {
        expect(toCurrency('USD', 10)).toEqual({
            currency: 'USD',
            value: 10,
        });
    });

    it('should convert string representation of number to float', () => {
        expect(toCurrency('USD', '12.99')).toEqual({
            currency: 'USD',
            value: 12.99,
        });
    });

    it('should consider 0 if no value is provided', () => {
        expect(toCurrency('USD')).toEqual({
            currency: 'USD',
            value: 0,
        });
    });

    it('should have up to 2 decimal places when having float precission errors from JS', () => {
        expect(toCurrency('USD', 5357.99 + 267.9)).toEqual({
            currency: 'USD',
            value: 5625.89,
        });
    });
});
