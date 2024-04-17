import { describe, expect, it, vi } from 'vitest';
import { ab2str, base64ToArrayBuffer, concat, split, stringToUint8Array } from '../../../crypto/common.js';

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

    describe('split', () => {
        it('Should split a base64 encoded uint8array', () => {
            const enc = new Uint8Array(
                atob('VGVzdA==') //Test in base64
                    .split('')
                    .map((c) => c.charCodeAt(0)),
            );

            const splitResult = split(enc, [2, 2]);
            expect(splitResult).toEqual([new Uint8Array([0x54, 0x65]), new Uint8Array([0x73, 0x74])]);
        });

        it('Should Add a final entry with the remaining data if needed', () => {
            const enc = new Uint8Array(
                atob('VGVzdHQ=') //Testt in base64
                    .split('')
                    .map((c) => c.charCodeAt(0)),
            );

            const splitResult = split(enc, [2, 2]);
            expect(splitResult).toEqual([new Uint8Array([0x54, 0x65]), new Uint8Array([0x73, 0x74]), new Uint8Array([0x74])]);
        });

        it('Should return empty elements if sizeList is bigger than the buffer', () => {
            const enc = new Uint8Array(
                atob('VGVzdHQ=') //Testt in base64
                    .split('')
                    .map((c) => c.charCodeAt(0)),
            );

            const splitResult = split(enc, [1000, 1000, 1000]);
            expect(splitResult).toEqual([new Uint8Array([0x54, 0x65, 0x73, 0x74, 0x74]), new Uint8Array([]), new Uint8Array([])]);
        });
    });

    describe('stringToUint8Array', () => {
        it('Should convert an string to uint8array', () => {
            const testStr = 'Test';
            const testBytes = new Uint8Array([0x54, 0x65, 0x73, 0x74]);
            let arrayBuffer = new ArrayBuffer(testBytes.length);
            let view = new Uint8Array(arrayBuffer);
            view.set(testBytes);

            const arrayBufferResult = stringToUint8Array(testStr);
            expect(arrayBufferResult).toEqual(view);
        });
    });

    describe('base64ToArrayBuffer', () => {
        it('Should convert a base64 string to an array buffer', () => {
            const testBytes = new Uint8Array([0x54, 0x65, 0x73, 0x74]);
            let arrayBuffer = new ArrayBuffer(testBytes.length);
            let view = new Uint8Array(arrayBuffer);
            view.set(testBytes);

            const base64Encoded = 'VGVzdA==';
            const arrayBufferResult = base64ToArrayBuffer(base64Encoded);
            expect(arrayBufferResult).toEqual(arrayBuffer);
        });
    });

    describe('ab2str', () => {
        it('Should covert an array buffer to string', () => {
            const strToTest = 'Test';
            const testBytes = new Uint8Array([0x54, 0x65, 0x73, 0x74]);
            let arrayBuffer = new ArrayBuffer(testBytes.length);
            let view = new Uint8Array(arrayBuffer);
            view.set(testBytes);

            const stringResult = ab2str(arrayBuffer);
            expect(stringResult).toEqual(strToTest);
        });
    });
});
