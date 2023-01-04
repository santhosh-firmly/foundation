import { jest } from '@jest/globals';
import { concat } from '../../crypto/common.js';

describe('Common', () => {
    describe('concat', () => {
        it('Should successfully concat Uint8Array buffers', async () => {
            const a = Uint8Array.from([1, 2]);
            const b = Uint8Array.from([3, 4, 5]);
            const result = concat([a, b]);
            expect(result.byteLength).toBe(5);
            expect(result.at(0)).toBe(1);
            expect(result.at(1)).toBe(2);
            expect(result.at(2)).toBe(3);
            expect(result.at(3)).toBe(4);
            expect(result.at(4)).toBe(5);
        });

        it('Should successfully concat ArrayBuffers', async () => {
            const a = new Uint8Array([1, 2]).buffer;
            const b = new Uint8Array([3, 4, 5]).buffer;
            const result = concat([a, b]);
            expect(result.byteLength).toBe(5);
            expect(result.at(0)).toBe(1);
            expect(result.at(1)).toBe(2);
            expect(result.at(2)).toBe(3);
            expect(result.at(3)).toBe(4);
            expect(result.at(4)).toBe(5);
        });
    });
});
