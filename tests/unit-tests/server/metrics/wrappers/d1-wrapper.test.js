import { describe, expect, it, vi } from 'vitest';
import { wrapD1 } from '../../../../../server/metrics/honeycomb/wrappers/d1-wrapper.js';
import { createTracerMock } from '../../../mocks/tracer.js';

describe('D1 Wrapper', () => {
    it('Should the wrap the D1 Database and add data to the tracer .all', async () => {
        const spans = [];
        const tracer = createTracerMock(spans);
        const results = [1, 2, 3, 4, 5];
        //FakeD1.prepare.bind.all
        //get,apply,get,apply,get,return the result
        //this D1 STMT assumes you always call bind
        //THERE MUST BE A BETTER WAY TO DO THIS?!?!??
        //TODO  chek this
        const FakeAllMthd = vi.fn(async () => {
            return {
                results: results,
                success: true,
                meta: {
                    duration: 100,
                    rows_read: 10,
                    rows_written: 0,
                },
            };
        });
        //returns an object that calls the FakeAllMthd
        const FakeBindMthd = vi.fn(() => {
            return {
                get: () => {
                    return FakeAllMthd;
                },
            };
        });

        const FakeD1Stmt = {
            //bind
            get: () => {
                return FakeBindMthd;
            },
        };
        const FakePrepareMethod = vi.fn(() => {
            return FakeD1Stmt;
        });
        const FakeD1 = {
            // unsure if method params are required
            //TODO check
            //prepare
            get: () => {
                return FakePrepareMethod;
            },
        };
        const WrappedD1 = wrapD1(tracer, 'd1Name', FakeD1);
        const resp = await WrappedD1.prepare('SELECT info FROM d1Name WHERE num=?1 AND wet=?2').bind('abcd', 13).all();
        const resp2 = expect(resp).toEqual({
            results: results,
            success: true,
            meta: {
                duration: 100,
                resultsLength: 5,
                rows_read: 10,
                rows_written: 0,
                success: true,
            },
        });
        expect(FakePrepareMethod).toHaveBeenCalledOnce();
        expect(FakePrepareMethod).toHaveBeenCalledWith('SELECT info FROM d1Name WHERE num=?1 AND wet=?2');
        expect(FakeBindMthd).toHaveBeenCalledOnce();
        expect(FakeBindMthd).toHaveBeenCalledWith('abcd', 13);
        expect(FakeAllMthd).toHaveBeenCalledOnce();
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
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
        //returns an object that calls the FakeRunMthd
        const FakeBindMthd = vi.fn(() => {
            return {
                get: () => {
                    return FakeRunMthd;
                },
            };
        });

        const FakeD1Stmt = {
            //bind
            get: () => {
                return FakeBindMthd;
            },
        };
        const FakePrepareMethod = vi.fn(() => {
            return FakeD1Stmt;
        });
        const FakeD1 = {
            // unsure if method params are required
            //TODO check
            //prepare
            get: () => {
                return FakePrepareMethod;
            },
        };

        const WrappedD1 = wrapD1(tracer, 'd1Name', FakeD1);
        const resp = await WrappedD1.prepare('SELECT info FROM d1Name WHERE num=?1').bind(12).run();
        expect(resp).toEqual({
            success: true,
            meta: {
                duration: 100,
                success: true,
            },
        });
        expect(FakePrepareMethod).toHaveBeenCalledOnce();
        expect(FakePrepareMethod).toHaveBeenCalledWith('SELECT info FROM d1Name WHERE num=?1');
        expect(FakeBindMthd).toHaveBeenCalledOnce();
        expect(FakeBindMthd).toHaveBeenCalledWith(12);
        expect(FakeRunMthd).toHaveBeenCalledOnce();
        expect(tracer.startChildSpan).toHaveBeenCalledTimes(1);
        expect(spans).toHaveLength(1);
        expect(spans[0].finish).toHaveBeenCalledTimes(1);
    });
});
