export const ENCRYPTED_ENTITIES = ['api_token'];

function mask(input) {
    const toMask = input.toString();
    const n = toMask.length > 5 ? 3 : 1;
    return toMask.slice(0, n) + toMask.slice(n).replace(/./g, '*');
}

export function maskIfEncrypted(entity, input) {
    if (ENCRYPTED_ENTITIES.includes(entity)) {
        return mask(input);
    }

    return input;
}
