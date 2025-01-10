import { describe, expect, it, vi } from 'vitest';

import { wrapD1 } from '../../../../../server/metrics/honeycomb/wrappers/d1-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('D1 Wrapper', () => {
    it('Should the wrap the D1 Database and add data to the tracer .all', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        const results = [1, 2, 3, 4, 5];

        const FakeAllMthd = vi.fn().mockResolvedValue({
            results: results,
            success: true,
            meta: {
                duration: 100,
                rows_read: 10,
                rows_written: 0,
            },
        });

        const FakeD1 = {
            prepare: () => ({
                bind: () => ({
                    all: FakeAllMthd,
                }),
            }),
        };

        const WrappedD1 = wrapD1(tracer, 'd1Name', FakeD1);
        const resp = await WrappedD1.prepare('SELECT info FROM d1Name WHERE num=?1 AND wet=?2').bind('abcd', 13).all();
        expect(resp).toEqual({
            results: results,
            success: true,
            meta: {
                duration: 100,
                rows_read: 10,
                rows_written: 0,
            },
        });

        expect(spans[0].addData).toHaveBeenCalledWith({
            d1: {
                duration: 100,
                results_length: 5,
                rows_read: 10,
                rows_written: 0,
                success: true,
                query: 'SELECT info FROM d1Name WHERE num=?1 AND wet=?2',
            },
        });
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
    it('Should the wrap the D1 Database and add data to the tracer .run', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);

        const FakeRunMthd = vi.fn(async () => {
            return {
                success: true,
                meta: {
                    duration: 100,
                },
            };
        });
        const FakeD1 = {
            prepare: () => ({
                bind: () => ({
                    run: FakeRunMthd,
                }),
            }),
        };
        const WrappedD1 = wrapD1(tracer, 'd1Name', FakeD1);
        const resp = await WrappedD1.prepare('SELECT info FROM d1Name WHERE num=?1').bind(12).run();
        expect(resp).toEqual({
            success: true,
            meta: {
                duration: 100,
            },
        });
        expect(spans[0].addData).toHaveBeenCalledWith({
            d1: {
                duration: 100,
                success: true,
                query: 'SELECT info FROM d1Name WHERE num=?1',
            },
        });
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
});
