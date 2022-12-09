import crypto from 'crypto';
import KeyManager from './key-manager.js';
import BaseObject from '../base-object.js';
import Errors from '../errors.json' assert { type: 'json' };

const scope = 'DecryptionManager';

const IV_SIZE = 128 / 8; // 128 bits
const AUTH_TAG_SIZE = 128 / 8; // 128 bits
const KEY_SIZE = 256 / 8; // 256 bits

export default class DecryptionManager extends BaseObject {
    constructor(config, env, context) {
        super(config, env, context);
        this.keyManager = new KeyManager(config, env, context);
    }

    _splitBuffer(buffer, sizeList) {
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
    _aesGcmDecInternal(data, key, iv, authTag) {
        const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
        decipher.setAuthTag(authTag);
        return decipher.update(data) + decipher.final();
    }

    /**
     * Retrieves the correct decryption key and decrypts the contents of a raw byte buffer.
     * Returns a JSON object parsed from the decrypted data.
     *
     * @param {buffer} data       Raw byte buffer with encrypted information
     * @param {buffer} iv         Raw byte buffer with the AES initial vector. Must have 16 bytes.
     * @param {buffer} authTag    Raw byte buffer with the GCM auth tag (counter). Must have 16 bytes.
     * @param {string} keyVersion String representing the AES key version to be used for decryption.
     *
     * @returns {object} JSON object parsed from the decrypted data.
     */
    async aesGcmDecryptObject(data, iv, authTag, keyVersion) {
        const me = this;
        try {
            const { key } = await me.keyManager.getAESKey(keyVersion);
            const decrypted = me._aesGcmDecInternal(data, key, iv, authTag);
            return JSON.parse(decrypted);
        } catch (e) {
            me.error(scope, 'aesGcmDecryptObject', { message: 'Unable to decrypt data', e });
            throw Errors.UnprocessableEntity;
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
    async aesGcmDecryptEncapsulatedObject(input) {
        const me = this;
        try {
            const [keyVersion, encoded] = input.split('|');

            const enc = Buffer.from(encoded, 'base64');
            const [iv, authTag, data] = me._splitBuffer(enc, [IV_SIZE, AUTH_TAG_SIZE]);

            return {
                data: await me.aesGcmDecryptObject(data, iv, authTag, keyVersion),
                keyVersion,
            };
        } catch (e) {
            me.error(scope, 'aesGcmDecryptEncapsulatedObject', { message: 'Unable to decrypt data', e });
            throw Errors.UnprocessableEntity;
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
    async ksmDecrypt({ metadata, data }) {
        const me = this;
        try {
            const [keyVersion, encoded] = metadata.split('|');

            const privateKey = me.keyManager.getPrivateKeyById(keyVersion);

            const aesMetadata = crypto.privateDecrypt(privateKey, Buffer.from(encoded, 'base64'));
            const [key, iv, authTag] = me._splitBuffer(aesMetadata, [KEY_SIZE, IV_SIZE, AUTH_TAG_SIZE]);

            const dec = me._aesGcmDecInternal(Buffer.from(data, 'base64'), key, iv, authTag);
            return JSON.parse(dec);
        } catch (e) {
            me.error(scope, 'ksmDecrypt', { message: 'Unable to decrypt data', e });
            throw Errors.UnprocessableEntity;
        }
    }
}
