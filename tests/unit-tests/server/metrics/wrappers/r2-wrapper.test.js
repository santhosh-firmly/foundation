import { describe, expect, it, vi } from 'vitest';
import { wrapR2 } from '../../../../../server/metrics/honeycomb/wrappers/r2-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('R2 Wrapper', () => {
    it('Should wrap the getObject function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            getObject: vi.fn().mockResolvedValue({ Body: Buffer.from('some data') }),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const result = await wrappedAccessor.getObject('bucketName', 'keyName');

        expect(result).toEqual({ Body: Buffer.from('some data') });
        expect(originalR2.getObject).toHaveBeenCalledTimes(1);
        expect(originalR2.getObject).toHaveBeenCalledWith('bucketName', 'keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exists: true, size: Buffer.from('some data').length });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the putObject function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            putObject: vi.fn().mockResolvedValue('put successful'),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const data = Buffer.from('some data');
        const result = await wrappedAccessor.putObject('bucketName', 'keyName', { Body: data });

        expect(result).toEqual('put successful');
        expect(originalR2.putObject).toHaveBeenCalledTimes(1);
        expect(originalR2.putObject).toHaveBeenCalledWith('bucketName', 'keyName', { Body: data });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', size: data.length });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the deleteObject function and report success', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            deleteObject: vi.fn().mockResolvedValue('delete successful'),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const result = await wrappedAccessor.deleteObject('bucketName', 'keyName');

        expect(result).toEqual('delete successful');
        expect(originalR2.deleteObject).toHaveBeenCalledTimes(1);
        expect(originalR2.deleteObject).toHaveBeenCalledWith('bucketName', 'keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName' });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
});
