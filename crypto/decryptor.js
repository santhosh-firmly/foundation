import { UnprocessableEntity } from '../errors.js';
import { getLogger } from '../utils/log.js';
import { AUTH_TAG_SIZE, concat, IV_SIZE, split } from './common.js';
import { getAESKey } from './key-manager.js';

const logger = getLogger('Decryptor');

/**
 * Internal function to decrypt AES 256 bits with GCM chaning mode.
 * This function takes raw information as buffers and decrypts its contents,
 * returning a binary buffer of the decrypted information.
 *
 * @param {buffer} data    Raw byte buffer with encrypted information
 * @param {buffer} key     Raw byte buffer with the AES key. Must have 32 bytes.
 * @param {buffer} iv      Raw byte buffer with the AES initial vector. Must have 16 bytes.
 * @param {buffer} authTag Raw byte buffer with the GCM auth tag (counter). Must have 16 bytes.
 *
 * @returns {buffer} Raw buffer with the decrypted bytes
 */
async function _aesGcmDecInternal(data, key, iv, authTag) {
    return crypto.subtle.decrypt(
        {
            name: 'AES-GCM',
            iv,
            tagLength: authTag.byteLength * 8,
        }, key, concat([data, authTag]),
    );
}

/**
 * Retrieves the correct decryption key and decrypts the contents of a raw byte buffer.
 * Returns a JSON object parsed from the decrypted data.
 *
 * @param {buffer} data       Uint8Array with encrypted information
 * @param {buffer} iv         Uint8Array with the AES initial vector. Must have 16 bytes.
 * @param {buffer} authTag    Uint8Array with the GCM auth tag (counter). Must have 16 bytes.
 * @param {string} keyVersion String representing the AES key version to be used for decryption.
 *
 * @returns {object} JSON object parsed from the decrypted data.
 */
export async function aesGcmDecryptObject(context, data, iv, authTag, keyName, keyVersion) {
    try {
        const { key } = await getAESKey(context, keyName, keyVersion);
        const decrypted = await _aesGcmDecInternal(data, key, iv, authTag);
        return JSON.parse(String.fromCharCode.apply(null, new Uint8Array(decrypted)));
    } catch (e) {
        logger.error('aesGcmDecryptObject', { message: 'Unable to decrypt data', e });
        throw UnprocessableEntity;
    }
}

/**
 * High level decrypt function for secure communication between firmly services and vault messenger.
 * This function takes the raw opaque handle input, extracts the key version, manages the entire
 * decryption and returns a parsed JSON object from the resulting decrypted data.
 *
 * @param {string} input Key version and Base64 string of the encrypted binary concated by a pipe char (|)
 * @returns {object} JSON object parsed from the decrypted data and the AES key version used in the decryption.
 */
export async function aesGcmDecryptEncapsulatedObject(context, input, keyName) {
    try {
        const [keyVersion, encoded] = input.split('|');

        const enc = new Uint8Array(
            atob(encoded)
                .split('')
                .map((c) => c.charCodeAt(0)),
        );
        const [iv, authTag, data] = split(enc, [IV_SIZE, AUTH_TAG_SIZE]);

        return await aesGcmDecryptObject(context, data, iv, authTag, keyName, keyVersion);
    } catch (e) {
        logger.error('aesGcmDecryptEncapsulatedObject', { message: 'Unable to decrypt data', e });
        throw UnprocessableEntity;
    }
}
