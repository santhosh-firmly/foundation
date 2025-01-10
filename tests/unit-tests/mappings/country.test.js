import { describe, expect, it } from 'vitest';

import { getCountryName, getCountryThreeLetterCode, getCountryTwoLetterCode } from '../../../mappings/country.js';

describe('Country Mappings', () => {
    it('Should correctly map 3 letter codes to country name', async () => {
        expect(getCountryName('USA')).toEqual('United States');
    });

    it('Should correctly map 2 letter codes to country name', async () => {
        expect(getCountryName('US')).toEqual('United States');
    });

    it('Should correctly return country name when country name is already provided', async () => {
        expect(getCountryName('United States')).toEqual('United States');
    });

    it('Should correctly map 2 letter codes to 3 letter codes', async () => {
        expect(getCountryThreeLetterCode('US')).toEqual('USA');
    });

    it('Should correctly map country name to 3 letter code', async () => {
        expect(getCountryThreeLetterCode('United States')).toEqual('USA');
    });

    it('Should correctly map return 3 letter code when it is already provided', async () => {
        expect(getCountryThreeLetterCode('USA')).toEqual('USA');
    });

    it('Should correctly map 3 letter codes to 2 letter codes', async () => {
        expect(getCountryTwoLetterCode('USA')).toEqual('US');
    });

    it('Should correctly map country name to 2 letter code', async () => {
        expect(getCountryTwoLetterCode('United States')).toEqual('US');
    });

    it('Should correctly map another country name to 2 letter code', async () => {
        expect(getCountryTwoLetterCode('United States of America')).toEqual('US');
    });

    it('Should correctly return 2 letter code when it is already provided', async () => {
        expect(getCountryTwoLetterCode('US')).toEqual('US');
    });

    it('Should not throw if invalid country name is used', async () => {
        expect(getCountryName('Invalid Country')).toBeUndefined();
        expect(getCountryTwoLetterCode('Invalid Country')).toBeUndefined();
        expect(getCountryThreeLetterCode('Invalid Country')).toBeUndefined();
    });

    it('Should not throw if invalid 2 letter code is used', async () => {
        expect(getCountryName('ZY')).toBeUndefined();
        expect(getCountryTwoLetterCode('ZY')).toBeUndefined();
        expect(getCountryThreeLetterCode('ZY')).toBeUndefined();
    });

    it('Should not throw if invalid 3 letter code is used', async () => {
        expect(getCountryName('ZYW')).toBeUndefined();
        expect(getCountryTwoLetterCode('ZYW')).toBeUndefined();
        expect(getCountryThreeLetterCode('ZYW')).toBeUndefined();
    });
});
