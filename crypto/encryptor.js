import { CompactEncrypt } from 'jose';

import { ErrorUnprocessableEntity } from '../errors.js';
import { getLogger } from '../utils/log.js';

import { concat } from './common.js';
import { getAESKey, getNewestPublicKey } from './key-manager.js';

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

/**
 * Encrypts a payload object as a JWE token using the current version of the specified key
 * @param {object} payload - The data to encrypt (JavaScript object)
 * @param {object} context - Request context containing environment variables
 * @param {string} keyName - Base name of the public key in environment variables
 * @param {object} [options] - Encryption options
 * @param {string} [options.alg='RSA-OAEP-256'] - The algorithm to use for key encryption
 * @param {string} [options.enc='A256GCM'] - The algorithm to use for content encryption
 * @returns {Promise<string>} JWE-encrypted token as a string
 */
export async function encryptJWEPayload(payload, context, keyName = 'VaultPublicKey', options = {}) {
    try {
        // Get the newest public key version
        const publicKeyInfo = await getNewestPublicKey(context, keyName, 'JWK');

        if (!publicKeyInfo) {
            throw new Error(`Public key ${keyName} not found`);
        }

        // Extract key and version
        const publicKey = publicKeyInfo.data;
        const keyVersion = publicKeyInfo.id;

        // Convert the payload to a string
        const payloadString = JSON.stringify(payload);

        // Convert string to Uint8Array
        const encoder = new TextEncoder();
        const payloadBytes = encoder.encode(payloadString);

        // Set encryption options with key version
        const encryptionOptions = {
            alg: options.alg || 'RSA-OAEP-256',
            enc: options.enc || 'A256GCM',
            kid: keyVersion, // Include key version in header
        };

        // Encrypt the payload
        return new CompactEncrypt(payloadBytes).setProtectedHeader(encryptionOptions).encrypt(publicKey);
    } catch (error) {
        logger.error('encryptJWEPayload', { message: 'Unable to encrypt JWE payload', error: error.toString() });
        throw ErrorUnprocessableEntity;
    }
}

/**
 * Encrypts a payload object as a JWE token using the provided public key
 * @param {object} payload - The data to encrypt (JavaScript object)
 * @param {CryptoKey} publicKey - The public key to use for encryption
 * @param {object} [options] - Encryption options
 * @param {string} [options.alg='RSA-OAEP-256'] - The algorithm to use for key encryption
 * @param {string} [options.enc='A256GCM'] - The algorithm to use for content encryption
 * @param {string} [options.kid] - Optional key ID to include in the header
 * @returns {Promise<string>} JWE-encrypted token as a string
 */
export async function encryptJWEPayloadWithKey(payload, publicKey, options = {}) {
    try {
        // Convert the payload to a string
        const payloadString = JSON.stringify(payload);

        // Convert string to Uint8Array
        const payloadBytes = new TextEncoder().encode(payloadString);

        // Set encryption options
        const encryptionOptions = {
            alg: options.alg || 'RSA-OAEP-256',
            enc: options.enc || 'A256GCM',
        };

        // Add key ID if provided
        if (options.kid) {
            encryptionOptions.kid = options.kid;
        }

        // Encrypt the payload
        return new CompactEncrypt(payloadBytes).setProtectedHeader(encryptionOptions).encrypt(publicKey);
    } catch (error) {
        logger.error('encryptJWEPayloadWithKey', { message: 'Unable to encrypt JWE payload with key', error: error.toString() });
        throw ErrorUnprocessableEntity;
    }
}

/**
 * Generates an HMAC-SHA256 signature for a message using the provided secret key
 * @param {string} message - The message to sign
 * @param {string} secretKey - The secret key to use for signing
 * @returns {Promise<string>} Base64-encoded HMAC signature
 */
export async function generateHmacSha256(message, secretKey) {
    try {
        if (!message && message !== '') throw ErrorUnprocessableEntity;
        if (!secretKey) throw ErrorUnprocessableEntity;
        // Convert the secret key to a CryptoKey
        const encoder = new TextEncoder();
        const keyData = encoder.encode(secretKey);
        const key = await crypto.subtle.importKey('raw', keyData, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

        // Sign the message
        const messageData = encoder.encode(message);
        const signature = await crypto.subtle.sign('HMAC', key, messageData);

        // Convert the signature to base64
        return btoa(String.fromCharCode.apply(null, new Uint8Array(signature)));
    } catch (error) {
        logger.error('generateHmacSha256', { message: 'Unable to generate HMAC signature', error: error.toString() });
        throw ErrorUnprocessableEntity;
    }
}
