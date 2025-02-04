import { describe, expect, it } from 'vitest';

import toCurrency from '../../../utils/currency.js';
import {toCurrencyLocale} from '../../../utils/currency.js';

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

describe('toCurrencyLocale', () => {
    it('should return a currency formatted object with locale info', () => {
        expect(toCurrencyLocale('USD', 10)).toEqual({
            currency: 'USD',
            value: 10,
            number: 1000,
            symbol: '$',
        });
    });

    it('should convert string representation of number to float', () => {
        expect(toCurrencyLocale('EUR', '12.99')).toEqual({
            currency: 'EUR',
            value: 12.99,
            number: 1299,
            symbol: '€',
        });
    });

    it('should consider 0 if no value is provided', () => {
        expect(toCurrencyLocale('GBP')).toEqual({
            currency: 'GBP',
            value: 0,
            number: 0,
            symbol: '£',
        });
    });

    it('should have up to 2 decimal places when having float precision errors from JS', () => {
        expect(toCurrencyLocale('USD', 5357.99 + 267.9)).toEqual({
            currency: 'USD',
            value: 5625.89,
            number: 562589,
            symbol: '$',
        });
    });

    it('should use currency code as symbol if no symbol is found', () => {
        expect(toCurrencyLocale('XXX', 5357.99 + 267.9)).toEqual({
            currency: 'XXX',
            value: 5625.89,
            number: 562589,
            symbol: 'XXX',
        });
    });

    it('should round to 2 decimal places', () => {
        expect(toCurrencyLocale('USD', 10.999)).toEqual({
            currency: 'USD',
            value: 11.00,
            number: 1100,
            symbol: '$',
        });
    });

    it('should round to 2 decimal places', () => {
        expect(toCurrencyLocale('USD', 10.99661111)).toEqual({
            currency: 'USD',
            value: 11.00,
            number: 1100,
            symbol: '$',
        });
    });
});
