import { describe, expect, it, vi } from 'vitest';

import { wrapR2 } from '../../../../../server/metrics/honeycomb/wrappers/r2-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('R2 Wrapper', () => {
    it('Should wrap the get function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            get: vi.fn().mockResolvedValue({ Body: Buffer.from('some data') }),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const result = await wrappedAccessor.get('keyName');

        expect(result).toEqual({ Body: Buffer.from('some data') });
        expect(originalR2.get).toHaveBeenCalledTimes(1);
        expect(originalR2.get).toHaveBeenCalledWith('keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exists: true, size: Buffer.from('some data').length });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the get function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalR2 = {
            get: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        await expect(wrappedAccessor.get('keyName')).rejects.toThrowError('Error for testing');

        expect(originalR2.get).toHaveBeenCalledTimes(1);
        expect(originalR2.get).toHaveBeenCalledWith('keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the put function and report success without body size', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            put: vi.fn().mockResolvedValue('put successful'),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const result = await wrappedAccessor.put('keyName', {});

        expect(result).toEqual('put successful');
        expect(originalR2.put).toHaveBeenCalledTimes(1);
        expect(originalR2.put).toHaveBeenCalledWith('keyName', {});
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', size: 0 });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the delete function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            delete: vi.fn().mockResolvedValue('delete successful'),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const result = await wrappedAccessor.delete('keyName');

        expect(result).toEqual('delete successful');
        expect(originalR2.delete).toHaveBeenCalledTimes(1);
        expect(originalR2.delete).toHaveBeenCalledWith('keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName' });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the delete function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalR2 = {
            delete: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        await expect(wrappedAccessor.delete('keyName')).rejects.toThrowError('Error for testing');

        expect(originalR2.delete).toHaveBeenCalledTimes(1);
        expect(originalR2.delete).toHaveBeenCalledWith('keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
});
