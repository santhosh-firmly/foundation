import { describe, expect, it } from 'vitest';

import * as Dash from '../../../utils/dash.js';

describe('Dash', () => {
    it('filterObjectBy-null', async () => {
        let t1 = { a: null, b: 10, c: 'jj' };
        expect(Dash.filterObjectBy(t1)).toEqual({ b: 10, c: 'jj' });
    });

    it('filterObjectBy-undefined', async () => {
        let t1 = { a: undefined, b: 10, c: 'xx' };
        expect(Dash.filterObjectBy(t1)).toEqual({ b: 10, c: 'xx' });
    });

    it('filterObjectBy-same', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.filterObjectBy(t1)).toEqual(t1);
    });

    it('pick', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.pick(t1, 'a')).toEqual({ a: true });
    });

    it('omit', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.omit(t1, 'a')).toEqual({ b: 10, c: 'yy' });
    });

    it('isChanged-true', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isChanged(t1, t2, ['b'])).toBeFalsy();
    });

    it('isChanged-false', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isChanged(t1, t2, ['a', 'b'])).toBeTruthy();
    });

    it('isEqual-true', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it('isEqual-false', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-same object', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, t1)).toBeTruthy();
    });

    it('isEqual-object null', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, null)).toBeFalsy();
    });

    it('isEqual-null object', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(null, t1)).toBeFalsy();
    });

    it('isEqual-number and object', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(14.2, t1)).toBeFalsy();
    });

    it('isEqual-object and number', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, 12)).toBeFalsy();
    });

    it('isEqual-different keys length', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-different keys set', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-arrays false', async () => {
        let t1 = [1, 2, 3];
        let t2 = [1, '2', 3];
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it('isEqual-arrays true', async () => {
        let t1 = [1, 2, 3];
        let t2 = [1, 2, 3];
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it('isEqual-number true', async () => {
        let t1 = 2;
        let t2 = 2;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it('isEqual-number false', async () => {
        let t1 = 2;
        let t2 = 3;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it('isEqual-string true', async () => {
        let t1 = '2';
        let t2 = '2';
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it('isEqual-string false', async () => {
        let t1 = '2';
        let t2 = 3;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it('isEqual-object & number false', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-depth object true', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it('isEqual-depth object false', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', db: 14 } };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-depth object-second level true', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12, dc: { dc1: 'water', dc2: 100 } }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', dc: { dc1: 'water', dc2: 100 }, db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it('isEqual-depth object-second level false', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12, dc: { dc1: '1water', dc2: 100 } }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', dc: { dc1: 'water', dc2: 100 }, db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEmpty-string false', async () => {
        let t1 = '2';
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-string space false', async () => {
        let t1 = ' 2 some a . ';
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-string true', async () => {
        let t1 = '';
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-null true', async () => {
        let t1 = null;
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-undefined true', async () => {
        let t1 = undefined;
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-object true', async () => {
        let t1 = {};
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-object false', async () => {
        let t1 = { a: 1 };
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-number false', async () => {
        let t1 = 1;
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-array true', async () => {
        let t1 = [];
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-array false', async () => {
        let t1 = [1];
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('mergeDeep simple', async () => {
        const target = {
            a: 3,
        };

        const source1 = {
            b: 4,
        };
        expect(Dash.mergeDeep(target, source1)).toEqual({
            a: 3,
            b: 4,
        });
    });

    it('mergeDeep same key', async () => {
        const target = {
            a: 3,
        };

        const source1 = {
            a: 4,
        };
        expect(Dash.mergeDeep(target, source1)).toEqual({
            a: 4,
        });
    });

    it('mergeDeep with arrays', async () => {
        const target = {
            a: [1, 2],
        };

        const source1 = {
            a: [3, 4],
        };
        expect(Dash.mergeDeep(target, source1)).toEqual({
            a: [3, 4],
        });
    });

    it('mergeDeep with arrays and strings', async () => {
        const target = {
            a: [1, 2],
        };

        const source1 = {
            a: 'test',
        };
        expect(Dash.mergeDeep(target, source1)).toEqual({
            a: 'test',
        });
    });

    it('mergeDeep with Dates', async () => {
        const date = new Date();
        const target = {
            a: date,
        };

        const source1 = {
            b: date,
        };

        expect(Dash.mergeDeep(target, source1)).toEqual({
            a: date,
            b: date,
        });
    });

    it('mergeDeep with multiple sources', async () => {
        const target = {
            a: '1',
        };

        const source1 = {
            a: '2',
        };

        const source2 = {
            a: '3',
        };

        expect(Dash.mergeDeep(target, source1, source2)).toEqual({
            a: '3',
        });
    });

    it('mergeDeep with undefined', async () => {
        const target = {
            a: '1',
        };

        const source1 = undefined;

        const source2 = {
            a: '3',
        };

        expect(Dash.mergeDeep(target, source1, source2)).toEqual({
            a: '3',
        });
    });

    it('mergeDeep with no args', async () => {
        const target = {
            a: '1',
        };

        expect(Dash.mergeDeep(target)).toEqual({
            a: '1',
        });
    });

    it('mergeDeep hasOwnProperty pollution attack', async () => {
        const target = {
            a: '1',
        };

        const source = {
            hasOwnProperty: 1,
        };

        expect(Dash.mergeDeep(target, source)).toEqual({
            a: '1',
            hasOwnProperty: 1,
        });
    });

    it('mergeDeep with cycles', async () => {
        const originalTarget = {
            a: '1',
        };

        const source = {
            b: originalTarget,
        };

        expect(Dash.mergeDeep({ ...originalTarget }, source)).toEqual({
            a: '1',
            b: originalTarget,
        });
    });

    it('mergeDeep with deep cycles', async () => {
        const originalTarget = {
            a: '1',
        };

        const source = {
            b: {
                c: {
                    d: originalTarget,
                },
            },
        };

        expect(Dash.mergeDeep({ ...originalTarget }, source)).toEqual({
            a: '1',
            b: {
                c: {
                    d: originalTarget,
                },
            },
        });
    });

    it('mergeDeep mismatching types', async () => {
        const target = {
            a: 1,
        };

        const source = {
            a: {
                b: 4,
            },
        };

        expect(Dash.mergeDeep(target, source)).toEqual({
            a: {
                b: 4,
            },
        });
    });

    it('mergeDeep with circular dependency', async () => {
        const source = {
            a: {
                b: 4,
            },
        };

        const result = Dash.mergeDeep(source.a, source);
        expect(result.a).toEqual(source.a);
        expect(result.b).toEqual(source.a.b);
    });
});
