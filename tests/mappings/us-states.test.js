import { jest } from '@jest/globals';
import * as originalAuthUtils from '../../auth/auth-utils.js';
import * as originalJwt from '../../auth/jwt.js';
import { getStateCode, getStateName } from '../../mappings/us-states.js';
import createContextMock from '../mocks/context.js';

describe('US States Mappings', () => {
    it.concurrent('Should correctly map 2 letter state codes to state name', async () => {
        expect(getStateName('WA')).toEqual('Washington');
    });

    it.concurrent('Should correctly map 2 letter lowercase state codes to state name', async () => {
        expect(getStateName('wa')).toEqual('Washington');
    });

    it.concurrent('Should correctly map 2 letter inconsistent case state codes to state name', async () => {
        expect(getStateName('wA')).toEqual('Washington');
    });

    it.concurrent('Should correctly return the state name if it is already provided', async () => {
        expect(getStateName('Washington')).toEqual('Washington');
    });

    it.concurrent('Should correctly return the state name if it is already provided in lowercase', async () => {
        expect(getStateName('washington')).toEqual('Washington');
    });

    it.concurrent('Should correctly map state name to 2 letter code', async () => {
        expect(getStateCode('Washington')).toEqual('WA');
    });

    it.concurrent('Should correctly map state name to 2 letter code with spaces', async () => {
        expect(getStateCode('New York')).toEqual('NY');
    });

    it.concurrent('Should correctly map state name to 2 letter code with spaces and not capitalized', async () => {
        expect(getStateCode('new york')).toEqual('NY');
    });

    it.concurrent('Should correctly return the state code if it is already provided', async () => {
        expect(getStateCode('WA')).toEqual('WA');
    });

    it.concurrent('Should correctly return the state code if lowercase is provided', async () => {
        expect(getStateCode('wa')).toEqual('WA');
    });

    it.concurrent('Should not throw if invalid state name is used', async () => {
        expect(getStateCode('Invalid State')).toBeUndefined();
        expect(getStateName('Invalid State')).toBeUndefined();
    });

    it.concurrent('Should not throw if invalid 2 letter code is used', async () => {
        expect(getStateCode('ZY')).toBeUndefined();
        expect(getStateName('ZY')).toBeUndefined();
    });
});
