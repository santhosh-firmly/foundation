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
        }, key, plain,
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
