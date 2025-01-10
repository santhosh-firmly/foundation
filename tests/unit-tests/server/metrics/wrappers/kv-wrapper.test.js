import { describe, expect, it, vi } from 'vitest';

import { wrapKV } from '../../../../../server/metrics/honeycomb/wrappers/kv-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('KV Wrapper', () => {
    it('Should wrap the get function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            get: vi.fn().mockResolvedValue({ savedobj: true }),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        const result = await wrappedAccessor.get('keyName', { type: 'json' });

        expect(result).toEqual({ savedobj: true });
        expect(originalKV.get).toHaveBeenCalledTimes(1);
        expect(originalKV.get).toHaveBeenCalledWith('keyName', { type: 'json' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exists: true, size: JSON.stringify({ savedobj: true }).length });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the get function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalKV = {
            get: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await expect(wrappedAccessor.get('keyName', { type: 'json' })).rejects.toThrowError('Error for testing');

        expect(originalKV.get).toHaveBeenCalledTimes(1);
        expect(originalKV.get).toHaveBeenCalledWith('keyName', { type: 'json' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the put function and report success without options', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            put: vi.fn(),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await wrappedAccessor.put('keyName', 'value');

        expect(originalKV.put).toHaveBeenCalledTimes(1);
        expect(originalKV.put).toHaveBeenCalledWith('keyName', 'value');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', size: 'value'.length });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the put function and report success with expiration', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            put: vi.fn(),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        const expiration = new Date(Date.now() + 3600 * 1000); // 1 hour later
        await wrappedAccessor.put('keyName', 'value', { expiration });

        expect(originalKV.put).toHaveBeenCalledTimes(1);
        expect(originalKV.put).toHaveBeenCalledWith('keyName', 'value', { expiration });
        expect(spans[0].addData).toHaveBeenCalledWith({
            key: 'keyName',
            size: 'value'.length,
            expiration_absolute: expiration.toISOString(),
            expiration_relative: expect.any(Number),
        });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the put function and report success with expirationTTL', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            put: vi.fn(),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await wrappedAccessor.put('keyName', 'value', { expirationTTL: 3600 }); // 1 hour TTL

        expect(originalKV.put).toHaveBeenCalledTimes(1);
        expect(originalKV.put).toHaveBeenCalledWith('keyName', 'value', { expirationTTL: 3600 });
        expect(spans[0].addData).toHaveBeenCalledWith({
            key: 'keyName',
            size: 'value'.length,
            expirationTTL_absolute: expect.any(String),
            expirationTTL_relative: 3600,
        });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    // New test case: Should wrap the put function and report success with both expiration and expirationTTL
    it('Should wrap the put function and report success with both expiration and expirationTTL', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            put: vi.fn(),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        const expiration = new Date(Date.now() + 3600 * 1000); // 1 hour later
        const options = { expiration, expirationTTL: 3600 }; // Both expiration and TTL

        await wrappedAccessor.put('keyName', 'value', options);

        expect(originalKV.put).toHaveBeenCalledTimes(1);
        expect(originalKV.put).toHaveBeenCalledWith('keyName', 'value', options);
        expect(spans[0].addData).toHaveBeenCalledWith({
            key: 'keyName',
            size: 'value'.length,
            expiration_absolute: expiration.toISOString(),
            expiration_relative: expect.any(Number),
            expirationTTL_absolute: expect.any(String),
            expirationTTL_relative: 3600,
        });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the put function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalKV = {
            put: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await expect(wrappedAccessor.put('keyName', 'value')).rejects.toThrowError('Error for testing');

        expect(originalKV.put).toHaveBeenCalledTimes(1);
        expect(originalKV.put).toHaveBeenCalledWith('keyName', 'value');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the delete function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            delete: vi.fn(),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await wrappedAccessor.delete('keyName');

        expect(originalKV.delete).toHaveBeenCalledTimes(1);
        expect(originalKV.delete).toHaveBeenCalledWith('keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName' });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the delete function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalKV = {
            delete: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await expect(wrappedAccessor.delete('keyName')).rejects.toThrowError('Error for testing');

        expect(originalKV.delete).toHaveBeenCalledTimes(1);
        expect(originalKV.delete).toHaveBeenCalledWith('keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should return undefined for non-existing keys', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {};
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        const result = wrappedAccessor.nonexisting;

        expect(result).toBeUndefined();
    });
});
