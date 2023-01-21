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
 * @param {Uint8Array} data    Raw byte buffer with encrypted information
 * @param {Uint8Array} key     Raw byte buffer with the AES key. Must have 32 bytes.
 * @param {Uint8Array} iv      Raw byte buffer with the AES initial vector. Must have 16 bytes.
 * @param {Uint8Array} authTag Raw byte buffer with the GCM auth tag (counter). Must have 16 bytes.
 *
 * @returns {Uint8Array} Raw buffer with the decrypted bytes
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
 * @param {Uint8Array} data       Uint8Array with encrypted information
 * @param {Uint8Array} iv         Uint8Array with the AES initial vector. Must have 16 bytes.
 * @param {Uint8Array} authTag    Uint8Array with the GCM auth tag (counter). Must have 16 bytes.
 * @param {string}     keyVersion String representing the AES key version to be used for decryption.
 * @param {boolean}    parseObj   States whether or not to parse the output as a JS object.
 *
 * @returns {object} JSON object parsed from the decrypted data.
 */
export async function aesGcmDecryptObject(context, data, iv, authTag, keyName, keyVersion, parseObj = true) {
    try {
        const { key } = await getAESKey(context, keyName, keyVersion);
        const decrypted = await _aesGcmDecInternal(data, key, iv, authTag);
        const result = String.fromCharCode.apply(null, new Uint8Array(decrypted));
        return parseObj ? JSON.parse(result) : result;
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
 * @param {string}  input    Key version and Base64 string of the encrypted binary concated by a pipe char (|)
 * @param {string}  keyName  Name of the key to be retrieve from the secret storage
 * @param {boolean} parseObj States whether or not to parse the output as a JS object.
 *
 * @returns {object} JSON object parsed from the decrypted data and the AES key version used in the decryption.
 */
export async function aesGcmDecryptEncapsulatedObject(context, input, keyName, parseObj = true) {
    try {
        const [keyVersion, encoded] = input.split('|');

        const enc = new Uint8Array(
            atob(encoded)
                .split('')
                .map((c) => c.charCodeAt(0)),
        );
        const [iv, authTag, data] = split(enc, [IV_SIZE, AUTH_TAG_SIZE]);

        return await aesGcmDecryptObject(context, data, iv, authTag, keyName, keyVersion, parseObj);
    } catch (e) {
        logger.error('aesGcmDecryptEncapsulatedObject', { message: 'Unable to decrypt data', e });
        throw UnprocessableEntity;
    }
}

/**
 * Decrypt the incoming KSM information.
 *
 * @param {object} input.metadata AES metadata encrypted with RSA 4096 bits encryption encoded with base64.
 * @param {object} input.data Encrypted bytes in base64 encoding.
 *
 * @returns {object} JSON object parsed from the decrypted data.
 */
/* eslint-disable */
export async function ksmDecrypt({ metadata, data }) {}
/* eslint-enable */
