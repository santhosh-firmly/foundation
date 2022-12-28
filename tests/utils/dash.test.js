import * as Dash from '../../utils/dash.js';

describe('Dash', () => {
    it('filterObjectBy-null', () => {
        let t1 = { a: null, b: 10, c: 'jj' };
        expect(Dash.filterObjectBy(t1)).toEqual({ b: 10, c: 'jj' });
    });

    it('filterObjectBy-undefined', () => {
        let t1 = { a: undefined, b: 10, c: 'xx' };
        expect(Dash.filterObjectBy(t1)).toEqual({ b: 10, c: 'xx' });
    });

    it('filterObjectBy-same', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.filterObjectBy(t1)).toEqual(t1);
    });

    it('pick', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.pick(t1, 'a')).toEqual({ a: true });
    });

    it('omit', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.omit(t1, 'a')).toEqual({ b: 10, c: 'yy' });
    });

    it('isChanged-true', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isChanged(t1, t2, ['b'])).toBeFalsy();
    });

    it('isChanged-false', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isChanged(t1, t2, ['a', 'b'])).toBeTruthy();
    });

    it('isEqual-true', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it('isEqual-false', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: false, b: 10, c: 'zz' };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-same object', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, t1)).toBeTruthy();
    });

    it('isEqual-object null', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, null)).toBeFalsy();
    });

    it('isEqual-null object', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(null, t1)).toBeFalsy();
    });

    it('isEqual-number and object', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(14.2, t1)).toBeFalsy();
    });

    it('isEqual-object and number', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        expect(Dash.isEqual(t1, 12)).toBeFalsy();
    });

    it('isEqual-different keys length', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-different keys set', () => {
        let t1 = { a: true, b: 10, c: 'yy' };
        let t2 = { a: true, b: 10, d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-arrays false', () => {
        let t1 = [1, 2, 3];
        let t2 = [1, '2', 3];
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it('isEqual-arrays true', () => {
        let t1 = [1, 2, 3];
        let t2 = [1, 2, 3];
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it('isEqual-number true', () => {
        let t1 = 2;
        let t2 = 2;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it('isEqual-number false', () => {
        let t1 = 2;
        let t2 = 3;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it('isEqual-string true', () => {
        let t1 = '2';
        let t2 = '2';
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeTruthy();
    });

    it('isEqual-string false', () => {
        let t1 = '2';
        let t2 = 3;
        let r = Dash.isEqual(t1, t2);
        expect(r).toBeFalsy();
    });

    it('isEqual-object & number false', () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: 1.2 };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-depth object true', () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it('isEqual-depth object false', () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12 }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', db: 14 } };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEqual-depth object-second level true', () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12, dc: { dc1: 'water', dc2: 100 } }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', dc: { dc1: 'water', dc2: 100 }, db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeTruthy();
    });

    it('isEqual-depth object-second level false', () => {
        let t1 = { a: true, b: 10, d: { da: 'one', db: 12, dc: { dc1: '1water', dc2: 100 } }, c: 'yy' };
        let t2 = { a: true, b: 10, c: 'yy', d: { da: 'one', dc: { dc1: 'water', dc2: 100 }, db: 12 } };
        expect(Dash.isEqual(t1, t2)).toBeFalsy();
    });

    it('isEmpty-string false', () => {
        let t1 = '2';
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-string space false', () => {
        let t1 = ' 2 some a . ';
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-string true', () => {
        let t1 = '';
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-null true', () => {
        let t1 = null;
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-undefined true', () => {
        let t1 = undefined;
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-object true', () => {
        let t1 = {};
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-object false', () => {
        let t1 = { a: 1 };
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-number false', () => {
        let t1 = 1;
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });

    it('isEmpty-array true', () => {
        let t1 = [];
        expect(Dash.isEmpty(t1)).toBeTruthy();
    });

    it('isEmpty-array false', () => {
        let t1 = [1];
        expect(Dash.isEmpty(t1)).toBeFalsy();
    });
});
