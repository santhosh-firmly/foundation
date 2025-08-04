import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generateKeyPair, exportPKCS8 } from '../../../auth/jwt.js';
import { veryLargeOrder, expectedResult } from '../data/very-large-order.js';

// Only partially mock key-manager.js to keep most real functionality
vi.mock('../../../crypto/key-manager.js', async (importOriginal) => ({
    ...(await importOriginal()),
    // We'll explicitly implement only the methods we need to override in specific tests
}));

beforeEach(() => {
    vi.resetModules();
});

// Generate an RSA key pair for testing JWE encryption/decryption
async function generateTestKeyPair() {
    const { publicKey, privateKey } = await generateKeyPair('RSA-OAEP-256', {
        extractable: true,
        hash: 'SHA-256',
    });

    // Export private key to PKCS8 format
    const exportedAsString = await exportPKCS8(privateKey);
    // Extract the base64 part (remove header/footer)
    const pemHeader = '-----BEGIN PRIVATE KEY-----';
    const pemFooter = '-----END PRIVATE KEY-----';
    const pemContents = exportedAsString.substring(pemHeader.length, exportedAsString.length - pemFooter.length - 1);

    return {
        publicKey,
        privateKey: pemContents,
    };
}

describe('Encryption Manager', () => {
    describe('aesGcmEncryptObject', () => {
        it('Should successfully encrypt AES 256bits with GCM chaining', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = vi.fn().mockResolvedValue({ key, version: 'v1' });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;

            const randomValuesMock = vi.spyOn(crypto, 'getRandomValues').mockImplementation((inputArray) => inputArray.map(() => 1));

            const encryptionManager = await import('../../../crypto/encryptor.js');

            const result = await encryptionManager.aesGcmEncryptObject(context, {
                description: 'Super secret object to be encrypted',
            });

            expect(randomValuesMock).toHaveBeenCalledTimes(1);
            expect(randomValuesMock.mock.calls[0][0]).not.toBeFalsy();
            expect(randomValuesMock.mock.calls[0][0] instanceof Uint8Array).toBeTruthy();
            expect(getAESKeyMock).toHaveBeenCalledTimes(1);
            expect(getAESKeyMock).toHaveBeenCalledWith(context, undefined, undefined);
            expect(result).toEqual('v1|AQEBAQEBAQEBAQEBAQEBAQH8dwvUKfzjq0wPaw01bGIFzBc0vbhYcpypFjJNB9f+f4tDeck3VexwWTrjJKwzbadYzAXuc183w42d/0yPczhUvDogBg==');
        });

        it('Should successfully encrypt AES 256bits with GCM chaining for a very large object', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = vi.fn().mockResolvedValue({ key, version: 'v1' });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;

            const randomValuesMock = vi.spyOn(crypto, 'getRandomValues').mockImplementation((inputArray) => inputArray.map(() => 1));

            const encryptionManager = await import('../../../crypto/encryptor.js');

            const result = await encryptionManager.aesGcmEncryptObject(context, veryLargeOrder);

            expect(randomValuesMock).toHaveBeenCalledTimes(1);
            expect(randomValuesMock.mock.calls[0][0]).not.toBeFalsy();
            expect(randomValuesMock.mock.calls[0][0] instanceof Uint8Array).toBeTruthy();
            expect(getAESKeyMock).toHaveBeenCalledTimes(1);
            expect(getAESKeyMock).toHaveBeenCalledWith(context, undefined, undefined);
            expect(result).toEqual(expectedResult);
        });

        it('Should return UnprocessableEntity in case of failure', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);
            const getAESKeyMock = vi.fn().mockResolvedValue({ key, version: 'v1' });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;

            vi.spyOn(crypto, 'getRandomValues').mockImplementation((inputArray) => inputArray.map(() => 1));
            const encryptionManager = await import('../../../crypto/encryptor.js');

            const objectToBeEncrypted = {
                description: 'Super secret object to be encrypted',
                toJSON: () => {
                    throw new Error('Cannot stringify this object');
                },
            };
            await expect(encryptionManager.aesGcmEncryptObject(context, objectToBeEncrypted)).rejects.toEqual({
                code: 422,
                error: 'UnprocessableEntity',
                description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
            });
        });
    });

    describe('JWE Encryption', () => {
        // Test data
        const testData = {
            number: '4111111111111111',
            name: 'John Smith',
            verification_value: '123',
            month: '08',
            year: '2030',
        };

        // More complex test data
        const complexData = {
            number: '4111111111111111',
            name: "O'Neill Smith-Jones",
            verification_value: '123',
            month: '08',
            year: '2030',
            billing: {
                address1: '123 Main St.',
                address2: 'Apt #42',
                city: 'New York',
                state: 'NY',
                postal_code: '10001',
            },
            metadata: {
                source: 'Web',
                sessionId: 'abcd1234-efgh5678',
                special: '!@#$%^&*()',
            },
        };

        describe('encryptJWEPayload', () => {
            it('should encrypt a payload using the newest public key', async () => {
                // Generate a real key pair for testing
                const { publicKey } = await generateTestKeyPair();

                // Mock getNewestPublicKey to return our test key
                const keyManagerMock = await import('../../../crypto/key-manager.js');
                keyManagerMock.getNewestPublicKey = vi.fn().mockResolvedValue({
                    data: publicKey,
                    id: 'v1',
                });
                // Create a mock context
                const context = { env: {} };

                // Import the encryptor
                const encryptor = await import('../../../crypto/encryptor.js');

                // Encrypt the data
                const jweToken = await encryptor.encryptJWEPayload(testData, context);

                // Verify it's a string with JWE structure (5 parts)
                expect(typeof jweToken).toBe('string');
                expect(jweToken.split('.')).toHaveLength(5); // JWE has 5 parts

                // Verify that getNewestPublicKey was called
                expect(keyManagerMock.getNewestPublicKey).toHaveBeenCalledWith(context, 'VaultPublicKey', 'JWK');
            });

            it('should throw an error if no public key is found', async () => {
                // Mock context
                const context = { env: {} };

                // Mock getNewestPublicKey to return null
                const keyManagerMock = await import('../../../crypto/key-manager.js');
                keyManagerMock.getNewestPublicKey = vi.fn().mockResolvedValue(null);

                // Import the encryptor
                const encryptor = await import('../../../crypto/encryptor.js');

                // Attempt to encrypt should throw
                await expect(encryptor.encryptJWEPayload(testData, context)).rejects.toThrow();
            });
        });

        describe('encryptJWEPayloadWithKey', () => {
            it('should encrypt a payload using a provided key', async () => {
                // Generate a real key pair for testing
                const { publicKey } = await generateTestKeyPair();

                // Import the encryptor
                const encryptor = await import('../../../crypto/encryptor.js');

                // Encrypt the data with the public key
                const jweToken = await encryptor.encryptJWEPayloadWithKey(testData, publicKey, { alg: 'RSA-OAEP-256', enc: 'A256GCM' });

                // Verify it's a string with JWE structure (5 parts)
                expect(typeof jweToken).toBe('string');
                expect(jweToken.split('.')).toHaveLength(5);
            });

            it('should include the key ID in the header when provided', async () => {
                // Generate a real key pair for testing
                const { publicKey } = await generateTestKeyPair();

                // Import the encryptor
                const encryptor = await import('../../../crypto/encryptor.js');

                // Encrypt the data with options including kid
                const jweToken = await encryptor.encryptJWEPayloadWithKey(testData, publicKey, {
                    kid: 'test-key-id',
                    alg: 'RSA-OAEP-256',
                    enc: 'A256GCM',
                });

                // Extract and parse the header
                const [headerBase64] = jweToken.split('.');
                const headerText = atob(headerBase64);
                const header = JSON.parse(headerText);

                // Verify that the kid is in the header
                expect(header.kid).toBe('test-key-id');
            });

            it('should support complex nested data', async () => {
                // Generate a real key pair for testing
                const { publicKey } = await generateTestKeyPair();

                // Import the encryptor
                const encryptor = await import('../../../crypto/encryptor.js');

                // Encrypt complex data
                const jweToken = await encryptor.encryptJWEPayloadWithKey(complexData, publicKey, {
                    alg: 'RSA-OAEP-256',
                    enc: 'A256GCM',
                });

                // Verify it's a string with JWE structure
                expect(typeof jweToken).toBe('string');
                expect(jweToken.split('.')).toHaveLength(5);
            });
        });
    });

    describe('generateHmacSha256', () => {
        it('should generate a valid HMAC-SHA256 signature', async () => {
            const encryptor = await import('../../../crypto/encryptor.js');

            const message = 'test message';
            const secretKey = 'test secret key';

            const signature = await encryptor.generateHmacSha256(message, secretKey);

            // Verify the signature is a base64 string
            expect(typeof signature).toBe('string');
            expect(signature).toMatch(/^[A-Za-z0-9+/=]+$/);

            // Verify the signature is consistent for the same input
            const signature2 = await encryptor.generateHmacSha256(message, secretKey);
            expect(signature).toBe(signature2);

            // Verify different inputs produce different signatures
            const differentSignature = await encryptor.generateHmacSha256('different message', secretKey);
            expect(signature).not.toBe(differentSignature);
        });

        it('should handle empty strings', async () => {
            const encryptor = await import('../../../crypto/encryptor.js');

            const signature = await encryptor.generateHmacSha256('', 'secret');
            expect(typeof signature).toBe('string');
            expect(signature).toMatch(/^[A-Za-z0-9+/=]+$/);
        });

        it('should throw UnprocessableEntity on invalid inputs', async () => {
            const encryptor = await import('../../../crypto/encryptor.js');

            // Test with invalid secret key
            await expect(encryptor.generateHmacSha256('message', null)).rejects.toEqual({
                code: 422,
                error: 'UnprocessableEntity',
                description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
            });
        });

        it('should generate different signatures for different keys', async () => {
            const encryptor = await import('../../../crypto/encryptor.js');

            const message = 'test message';
            const signature1 = await encryptor.generateHmacSha256(message, 'key1');
            const signature2 = await encryptor.generateHmacSha256(message, 'key2');

            expect(signature1).not.toBe(signature2);
        });
    });
});
