import { ErrorUnprocessableEntity } from '../errors.js';
import { getLogger } from '../utils/log.js';

import { concat } from './common.js';
import { getAESKey } from './key-manager.js';

const logger = getLogger('Encryptor');

async function _aesGcmEncInternal(plain, key, iv) {
    const data = await crypto.subtle.encrypt(
        {
            name: 'AES-GCM',
            iv,
        },
        key,
        plain,
    );

    const authTagOffset = data.byteLength - 128 / 8;

    return {
        data: data.slice(0, authTagOffset),
        authTag: data.slice(authTagOffset),
    };
}

export async function aesGcmEncryptObject(context, obj, keyName, keyVersion) {
    try {
        const plain = typeof obj === 'string' ? obj : JSON.stringify(obj);
        const { key, version } = await getAESKey(context, keyName, keyVersion);
        const iv = crypto.getRandomValues(new Uint8Array(16));
        const encoder = new TextEncoder();
        const { data, authTag } = await _aesGcmEncInternal(encoder.encode(plain), key, iv);
        const b64encoded = btoa(String.fromCharCode.apply(null, concat([iv, authTag, data])));
        return `${version}|${b64encoded}`;
    } catch (e) {
        logger.error('aesGcmencryptObject', { message: 'Unable to encrypt data', e });
        throw ErrorUnprocessableEntity;
    }
}

async function aesGcmEncryptObjectWithKey(plain, key, iv) {
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);

    const authTagOffset = data.byteLength - 16;

    return {
        data: data.slice(0, authTagOffset),
        authTag: data.slice(authTagOffset),
    };
}

export async function ksmEncrypt(plain, jwkPublicKey) {
    const publicKey = await crypto.subtle.importKey('jwk', jwkPublicKey, { name: 'RSA-OAEP', hash: 'SHA-1' }, true, ['encrypt']);

    // Generate a new AES-GCM Key for encrypting the payload.
    const aesgcmKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);

    const rawAesgcmKey = await crypto.subtle.exportKey('raw', aesgcmKey);

    const encoder = new TextEncoder();
    const encodedData = encoder.encode(typeof plain === 'string' ? plain : JSON.stringify(plain));

    const iv = crypto.getRandomValues(new Uint8Array(16));
    const { data, authTag } = await aesGcmEncryptObjectWithKey(encodedData, aesgcmKey, iv);

    // Encrypt the meta data using the incoming public key.
    const b64Encoded = await crypto.subtle.encrypt({ name: 'RSA-OAEP', hash: 'SHA-1' }, publicKey, concat([rawAesgcmKey, iv, authTag]));

    const b64Encrypted = btoa(String.fromCharCode.apply(null, new Uint8Array(b64Encoded)));

    const version = jwkPublicKey.kid;
    return {
        data: btoa(String.fromCharCode.apply(null, new Uint8Array(data))),
        metadata: `${version}|${b64Encrypted}`,
    };
}
