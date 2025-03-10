import { compactDecrypt } from 'jose';

import { ErrorUnprocessableEntity } from '../errors.js';
import { getLogger } from '../utils/log.js';

import { AUTH_TAG_SIZE, base64ToArrayBuffer, concat, KEY_SIZE, IV_SIZE, split, ab2str } from './common.js';
import { getAESKey, importRsaPrivateKey } from './key-manager.js';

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
        },
        key,
        concat([data, authTag]),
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
        const decoder = new TextDecoder('utf-8');
        const result = decoder.decode(new Uint8Array(decrypted));
        return parseObj ? JSON.parse(result) : result;
    } catch (e) {
        logger.error('aesGcmDecryptObject', { message: 'Unable to decrypt data', e });
        throw ErrorUnprocessableEntity;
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

        return {
            data: await aesGcmDecryptObject(context, data, iv, authTag, keyName, keyVersion, parseObj),
            keyVersion,
        };
    } catch (e) {
        logger.error('aesGcmDecryptEncapsulatedObject', { message: 'Unable to decrypt data' }, JSON.stringify(e, Object.getOwnPropertyNames(e)));
        throw ErrorUnprocessableEntity;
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
export async function ksmDecrypt(context, metadata, data, rsaKeyName) {
    try {
        const [keyVersion, encoded] = metadata.split('|');
        // TODO: Validate keyVersion

        const { key: privateKey } = await importRsaPrivateKey(context, rsaKeyName, keyVersion);
        const encodedArrayBuffer = base64ToArrayBuffer(encoded);
        const aesMetadata = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, encodedArrayBuffer);

        const [rawKey, iv, authTag] = split(new Uint8Array(aesMetadata), [KEY_SIZE, IV_SIZE, AUTH_TAG_SIZE]);

        const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', true, ['decrypt']);
        const dataArrayBuffer = base64ToArrayBuffer(data);
        const dec = await _aesGcmDecInternal(dataArrayBuffer, key, iv, authTag);

        return JSON.parse(ab2str(dec));
    } catch (e) {
        logger.error('Unable to decrypt data', e);
        throw ErrorUnprocessableEntity;
    }
}

/**
 * Data must be in key_version|base_64_encoded format
 * @param {} data
 * @param {*} keyName
 * @returns
 */
export async function decryptBase64DataUsingPrivateKey(context, data, keyName) {
    const base64regex = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;

    try {
        const [keyVersion, encoded] = data.split('|');
        if (keyVersion && encoded && base64regex.test(encoded)) {
            const { key: privateKey } = await importRsaPrivateKey(context, keyName);
            const encodedArrayBuffer = base64ToArrayBuffer(encoded);
            const decryptedData = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, encodedArrayBuffer);
            return decryptedData;
        }

        throw ErrorUnprocessableEntity;
    } catch (e) {
        logger.error('Unable to decrypt data', e);
        throw ErrorUnprocessableEntity;
    }
}

/**
 * Decrypts a JWE-encrypted payload using the version-specific private key
 * @param {object} context - Request context
 * @param {string} jweToken - JWE-encrypted data
 * @param {string} keyName - Base name of the private key in environment variables
 * @returns {Promise<object>} Decrypted payload as a JavaScript object
 */
export async function decryptJWEPayload(context, jweToken, keyName = 'VaultPrivateKey') {
    try {
        // Parse the JWE token to get the protected header
        const [headerBase64] = jweToken.split('.');
        const headerText = atob(headerBase64);
        const header = JSON.parse(headerText);

        // Get the key version from the header
        const keyVersion = header.kid;
        // Get the private key for this version
        const { key: privateKey } = await importRsaPrivateKey(context, keyName, keyVersion);
        // Decrypt the JWE
        const { plaintext } = await compactDecrypt(jweToken, privateKey);

        // Parse the payload
        return JSON.parse(new TextDecoder().decode(plaintext));
    } catch (error) {
        logger.error('decryptJWEPayload', { message: 'Unable to decrypt JWE payload', error: error.toString() });
        throw ErrorUnprocessableEntity;
    }
}
