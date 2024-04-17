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
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exists: true });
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

    it('Should wrap the put function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {
            put: vi.fn(),
        };
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        await wrappedAccessor.put('keyName', 'value');

        expect(originalKV.put).toHaveBeenCalledTimes(1);
        expect(originalKV.put).toHaveBeenCalledWith('keyName', 'value');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName' });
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

    it('Should return undefined for non existing keys', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalKV = {};
        const wrappedAccessor = wrapKV(tracer, 'kvName', originalKV);
        const result = wrappedAccessor.nonexisting;

        expect(result).toBeUndefined();
    });
});
