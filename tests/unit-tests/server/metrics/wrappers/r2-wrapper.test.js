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
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access started', bucket: 'bucketName', key: 'keyName' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exists: true, size: Buffer.from('some data').length });
        expect(spans[0].addData).toHaveBeenCalledWith({
            event: 'R2 access finished',
            key: 'keyName',
            result: { Body: Buffer.from('some data') },
        });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the getObject function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalR2 = {
            getObject: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        await expect(wrappedAccessor.getObject('bucketName', 'keyName')).rejects.toThrowError('Error for testing');

        expect(originalR2.getObject).toHaveBeenCalledTimes(1);
        expect(originalR2.getObject).toHaveBeenCalledWith('bucketName', 'keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access started', bucket: 'bucketName', key: 'keyName' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the putObject function and report success without body size', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const originalR2 = {
            putObject: vi.fn().mockResolvedValue('put successful'),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        const result = await wrappedAccessor.putObject('bucketName', 'keyName', {});

        expect(result).toEqual('put successful');
        expect(originalR2.putObject).toHaveBeenCalledTimes(1);
        expect(originalR2.putObject).toHaveBeenCalledWith('bucketName', 'keyName', {});
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access started', bucket: 'bucketName', key: 'keyName' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', size: 0 });
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access finished', key: 'keyName', result: 'put successful' });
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
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access started', bucket: 'bucketName', key: 'keyName' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName' });
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access finished', key: 'keyName', result: 'delete successful' });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });

    it('Should wrap the deleteObject function and report failure', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const error = new Error('Error for testing');
        const originalR2 = {
            deleteObject: vi.fn().mockImplementation(async () => {
                throw error;
            }),
        };
        const wrappedAccessor = wrapR2(tracer, 'r2Name', originalR2);
        await expect(wrappedAccessor.deleteObject('bucketName', 'keyName')).rejects.toThrowError('Error for testing');

        expect(originalR2.deleteObject).toHaveBeenCalledTimes(1);
        expect(originalR2.deleteObject).toHaveBeenCalledWith('bucketName', 'keyName');
        expect(spans[0].addData).toHaveBeenCalledWith({ event: 'R2 access started', bucket: 'bucketName', key: 'keyName' });
        expect(spans[0].addData).toHaveBeenCalledWith({ key: 'keyName', exception: error });
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
});
