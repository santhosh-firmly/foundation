export const IV_SIZE = 16; // 128 bits
export const AUTH_TAG_SIZE = 16; // 128 bits
export const KEY_SIZE = 32; // 256 bits

export function concat(arrays) {
    // Get the total length of all arrays.
    const length = arrays.reduce((sum, item) => sum + item.byteLength, 0);
    const typedArrays = arrays.map((e) => new Uint8Array(e));

    // Create a new array with total length and merge all source arrays.
    const result = new Uint8Array(length);
    let offset = 0;
    typedArrays.forEach((item) => {
        result.set(item, offset);
        offset += item.byteLength;
    });

    return result;
}

export function split(buffer, sizeList) {
    const result = [];
    let offset = 0;
    // eslint-disable-next-line no-restricted-syntax
    for (const size of sizeList) {
        result.push(buffer.subarray(offset, offset + size));
        offset += size;
    }

    // Add a final entry with the remaining data is applicable.
    if (buffer.length > offset) {
        result.push(buffer.subarray(offset));
    }

    return result;
}

export function stringToUint8Array(rawString) {
    const len = rawString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = rawString.charCodeAt(i);
    }

    return bytes;
}

export function base64ToArrayBuffer(base64) {
    const binaryString = atob(base64);
    const bytes = stringToUint8Array(binaryString);
    return bytes.buffer;
}

export function ab2str(buf) {
    return String.fromCharCode.apply(null, new Uint8Array(buf));
}
