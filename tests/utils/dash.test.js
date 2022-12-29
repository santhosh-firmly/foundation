import * as Dash from '../../utils/dash.js';

describe('Dash', () => {
    it.concurrent('filterObjectBy-null', async () => {
        let t1 = { a: null, b: 10, c: 'jj' };
        expect(Dash.filterObjectBy(t1)).toEqual({ b: 10, c: 'jj' });
    });

    it.concurrent('filterObjectBy-undefined', async () => {
        let t1 = { a: undefined, b: 10, c: 'xx' };
        expect(Dash.filterObjectBy(t1)).toEqual({ b: 10, c: 'xx' });
    });

    it.concurrent('filterObjectBy-same', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.filterObjectBy(t1)).toEqual(t1);
    });

    it.concurrent('pick', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.pick(t1, 'a')).toEqual({ a: true });
    });

    it.concurrent('omit', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.omit(t1, 'a')).toEqual({ b: 10, c: 'yy' });
    });

    it.concurrent('isChanged-true', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isChanged(t1, t2, ['b'])).toBeFalsy();
    });

    it.concurrent('isChanged-false', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isChanged(t1, t2, ['a', 'b'])).toBeTruthy();
    });

    it.concurrent('isEqual-true', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it.concurrent('isEqual-false', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it.concurrent('isEqual-same object', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, t1)).toBeTruthy();
    });

    it.concurrent('isEqual-object null', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, null)).toBeFalsy();
    });

    it.concurrent('isEqual-null object', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(null, t1)).toBeFalsy();
    });

    it.concurrent('isEqual-number and object', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(14.2, t1)).toBeFalsy();
    });

    it.concurrent('isEqual-object and number', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, 12)).toBeFalsy();
    });

    it.concurrent('isEqual-different keys length', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it.concurrent('isEqual-different keys set', async () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it.concurrent('isEqual-arrays false', async () => {
        let t1 = [1, 2, 3];
        let t2 = [1, '2', 3];
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it.concurrent('isEqual-arrays true', async () => {
        let t1 = [1, 2, 3];
        let t2 = [1, 2, 3];
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it.concurrent('isEqual-number true', async () => {
        let t1 = 2;
        let t2 = 2;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it.concurrent('isEqual-number false', async () => {
        let t1 = 2;
        let t2 = 3;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it.concurrent('isEqual-string true', async () => {
        let t1 = '2';
        let t2 = '2';
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it.concurrent('isEqual-string false', async () => {
        let t1 = '2';
        let t2 = 3;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it.concurrent('isEqual-object & number false', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it.concurrent('isEqual-depth object true', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it.concurrent('isEqual-depth object false', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', db: 14 } };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it.concurrent('isEqual-depth object-second level true', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12, dc: { dc1: 'water', dc2: 100 } }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', dc: { dc1: 'water', dc2: 100 }, db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it.concurrent('isEqual-depth object-second level false', async () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12, dc: { dc1: '1water', dc2: 100 } }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', dc: { dc1: 'water', dc2: 100 }, db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it.concurrent('isEmpty-string false', async () => {
        let t1 = '2';
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it.concurrent('isEmpty-string space false', async () => {
        let t1 = ' 2 some a . ';
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it.concurrent('isEmpty-string true', async () => {
        let t1 = '';
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it.concurrent('isEmpty-null true', async () => {
        let t1 = null;
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it.concurrent('isEmpty-undefined true', async () => {
        let t1 = undefined;
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it.concurrent('isEmpty-object true', async () => {
        let t1 = {};
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it.concurrent('isEmpty-object false', async () => {
        let t1 = { a: 1 };
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it.concurrent('isEmpty-number false', async () => {
        let t1 = 1;
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it.concurrent('isEmpty-array true', async () => {
        let t1 = [];
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it.concurrent('isEmpty-array false', async () => {
        let t1 = [1];
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });
});
