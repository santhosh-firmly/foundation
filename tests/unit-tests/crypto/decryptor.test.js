import { beforeEach, describe, expect, it, vi } from 'vitest';

import { generateKeyPair, exportPKCS8 } from '../../../auth/jwt.js';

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

describe('Decryption Manager', () => {
    describe('ksmDecrypt', () => {
        const data =
            '3gtGcawc5z5psUx1xObwgNIGkNkWCm8AbXdz9kay8cDCQPI1li2uyloiZYz4' +
            'bTC1bpUumgChJQHj3o/EsvGyc+hDBl2tFvRlJ1rXGn/Cd7yJgq/Ri35YgSND' +
            '6NcyRFNkaDg8qRjaezEOdLkcTrsVDmfc95K3Qss4iEcTULGmZ3uagoZdBRYW' +
            'dj5TVYc0KJApIcBdln79uW+yQdhpeiuLTnWQClWI0oXet1LoDNymIA7NlpWx' +
            'WYxr3cgm7t7W8uYjoOIaPOLb3vZ3Oz/qvRKnm48EyvX14TRnn3/YG5owaXZf' +
            'Y6haH5yvewolITs9qz+fr4DdRuNj/QnFq7V/1ZXMZ9HueFr9zthT+6wVZcFE' +
            'xvh9zcFT1marHk5e3KI0KU2NwvLvS5XMMJ1uwfl4lvbGRHROzOUDgMxJ01ev' +
            'SNU7Y8Tec4buNFclS/DTi+Tm4gdM7AEgx6Sj7H8JYbo+of5rI5pFCRvvZQ3r' +
            'uAyctl58w/FGPlXfEpf36Q==';

        const metadata =
            '2bfc2392ba1d4a9686845da80bf477de|BQHLCeiUS/gpIr2BA0cJ6cxwdx6' +
            '4QonH6NNmALFFo63gfS6A8kzIS8qYUaHWirlLdkKNLgG6eHD7sA/yCK/Wkzs' +
            'CBlTu6A23P/8XmLgYMBaXesigB0C7wgVkiF2k9shTFnCh7I16M7Poe4vuyfc' +
            'WAe/ty43TKMwss2jmRCZ5aycq/Oocr/dNB/VQ2ypDcg3TeR/vxEFq0JpyX75' +
            'G347yicptNbPnVyy+bfEEjfDqBVRgsohkOIJhQnhSf7sg2CUWplaliADuhBY' +
            'tSIZ8kKvYhrxgVQUBhLuUjRSc/jFdtp3kWK/nun7GSlInR6g3rO60Oyvqfd/' +
            'PIpIHbtcRroa13w==';

        it('Should successfully decrypt a ksm-encrypted message', async () => {
            const context = {
                env: {
                    VaultPrivateKey_1674114278_2bfc2392ba1d4a9686845da80bf477de:
                        'MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCztfShqhdx' +
                        'KOVRZHW+aG59r8+4yzTPzS5DzbnoGKyBKujwWWfkh1KMw3jz+Gd4YSbFQh3H' +
                        'sLcZNiEVzDgXFhnxsr5tv+Mo7J56xkBr/4/SUr+j5g0Jt+1W6/dqehh2dqXV' +
                        'fSFAJzba+yLfMthOXwxXi/XKASTlnHgHDqr/qJoacp3qRUkjlkXPah/fOmDH' +
                        'jmSjHLEBltCh9D26edQzBTldpAWMC23WfFPM9eSCJKy7z0i7fwBkq9depdjz' +
                        '1K6O3CX0gzwFLqrY+KyStvy9DSvHPWXATx7KY/TRKdk9xp5og+2ZomCvtWk9' +
                        '7A91MRQs/tuqUn2BW2y/SyQ3gZCLm0a5AgMBAAECggEBAKswMBlz6qK73z5a' +
                        'YSMBXgdSW6Bfyi4M+P5T0bz7DBB7LKwPrrzt/z/h0K0uunncqc8MPUwE1VYp' +
                        'zvhxshij0BECQQ5Q1PYd+JVhluqJ5pnmg3GAankQgQDlBKmkJvtp6Gzmpq7y' +
                        '6/lLc5uEVrLJLfuTco576objNx8Z5OBm3m1Dmu6L94egnEDc1LLvD1k4xQtl' +
                        'qRx96/SDy829vRlBscoqHJbJIajbwaayuMHr7+ECw78BtEfh+NJWvOIPdOae' +
                        'pbGPr997G0yFIo6MG7LH8Rs7pgNoIL/kCT3ASyfelstksss0zwBUsc1o1Lq1' +
                        'BgbrMgr1YdNORx9npnjf7I18JNUCgYEA13e/gNilBp5//xos90drr29cLnlS' +
                        'StD5qsH5oSw74A/+/896R4cCpMIjhR09qf1EcOBOytHGL8sUDKq4iCyqImTz' +
                        'fKSeTVGQgseKbMpETZKbuifFwL3/ZXwIG/3a088Hwn4LjRHZdVXbNhAQt5qt' +
                        'c5P0MiSXpuuUUuOxTuTEVFsCgYEA1YRDL/iqizUG9RpQc960WICCYw4VlbJG' +
                        'Kx6Mbqd5y767pITDJJ77NYvNZpirnAGyOhaiOyLRHZihrMGmygx6IHYcfAb9' +
                        'Pioehfg0bBjGTSsvQsuLSjnKxbl8KcsfgIiVjgdBcR5FxhfxSCGPlbkAsHve' +
                        'xNZiv9qI0jPpsOrUbXsCgYAA3+GNGlQBJN+MH4UTM90CB0eugJuO5i49PTBQ' +
                        'MSfFDwuP6j2q0Kd4F7mhLq8zY23Fr4NiW1uckgxwyLibBONj5FkApoJl+fDG' +
                        'Nx0et+tzDSdIqCSrVZoVxV0bD/q1ZV+4sF5HokzppwGOxJ3swNn3YCBbm75p' +
                        '1QbzFy1/DnqlhQKBgAtGmdm9sxv45+4nvpnv5+xIlRowEzm9mXELgvURCSCW' +
                        'aQhuLnQPpUqVoHpLk7yAZm4k5dpjo1GBzv/1lh5TfFucgTKXl+YhiU0f53zR' +
                        '7h8DKdLINwnrdWbtvb3jST2bePJwNaeIpryoZQifJRsOExg+4mvYuoxROSqI' +
                        'rU23iRJjAoGAFYlAuq/3Wk22Ez6BC5nHqAwdswH82SSJ+igBi6Ln/ZY/cIII' +
                        'Fnug24KDijGxMqhdb7zR9evKVHfDW0lmvFGctpL6C8XDFxmjHNsxB09kcsby' +
                        'W+wc9cXwHg3nCYZwt0om9oVALCUGlIlnkmLKgOyWvbgzFq1yd33iLnIXQQsK' +
                        'Bp0=',
                },
            };

            const decryptionManager = await import('../../../crypto/decryptor.js');
            const decrypted = await decryptionManager.ksmDecrypt(context, metadata, data, 'VaultPrivateKey');
            expect(decrypted).toEqual({
                billing_info: {
                    address1: '7367 126th Place Southeast',
                    address2: 'Home',
                    city: 'Newcastle',
                    country: 'United States',
                    email: 'validations.e2e@gmail.com',
                    first_name: 'Firmly',
                    last_name: 'E2E',
                    phone: '1000000000',
                    postal_code: '98056',
                    state_or_province: 'WA',
                },
                credit_card: {
                    month: 2,
                    name: 'EndtoEnd',
                    number: '1122112211221122',
                    verification_value: '123',
                    year: 2032,
                },
            });
        });

        it('Should throw UnprocessableEntity in case of failure', async () => {
            const context = {
                env: {
                    VaultPrivateKey_1674114278_2bfc2392ba1d4a9686845da80bf477de: 'INVALID_KEY',
                },
            };

            const decryptionManager = await import('../../../crypto/decryptor.js');
            await expect(decryptionManager.ksmDecrypt(context, metadata, data, 'VaultPrivateKey')).rejects.toEqual({
                code: 422,
                error: 'UnprocessableEntity',
                description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
            });
        });
    });

    describe('aesGcmDecryptEncapsulatedObject', () => {
        it('Should encrypt and decrypt a string with special characters', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = vi.fn().mockResolvedValue({ key, version: 'v1' });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;
            keymanagerMock.importRsaPrivateKey = vi.fn();

            vi.spyOn(crypto, 'getRandomValues').mockImplementation((inputArray) => inputArray.map(() => 1));

            const encryptionManager = await import('../../../crypto/encryptor.js');
            const decryptionManager = await import('../../../crypto/decryptor.js');

            const encryptAndDecrypt = async (message) => {
                const encrypted = await encryptionManager.aesGcmEncryptObject(context, {
                    description: message,
                });

                const decrypted = await decryptionManager.aesGcmDecryptEncapsulatedObject(context, encrypted);
                return decrypted.data.description;
            };

            let message = 'UPS 2nd Day Air®: 2 business days';
            for (let i = 0; i < 10; i++) {
                message = await encryptAndDecrypt(message);
            }

            expect(message).toEqual('UPS 2nd Day Air®: 2 business days');
        });

        it('Should successfully destructure the object and call the decryption function', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);
            const enc = 'v1|AQEBAQEBAQEBAQEBAQEBAQH8dwvUKfzjq0wPaw01bGIFzBc0vbhYcpypFjJNB9f+f4tDeck3VexwWTrjJKwzbadYzAXuc183w42d/0yPczhUvDogBg==';

            const getAESKeyMock = vi.fn().mockResolvedValue({ key });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.importRsaPrivateKey = vi.fn();
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;

            const decryptionManager = await import('../../../crypto/decryptor.js');

            const result = await decryptionManager.aesGcmDecryptEncapsulatedObject(context, enc);

            expect(getAESKeyMock).toHaveBeenCalledTimes(1);
            expect(getAESKeyMock).toHaveBeenCalledWith(context, undefined, 'v1');
            expect(result).toEqual({
                data: {
                    description: 'Super secret object to be encrypted',
                },
                keyVersion: 'v1',
            });
        });

        it('Should return UnprocessableEntity in case of failure', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = vi.fn().mockResolvedValue({ key });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.importRsaPrivateKey = vi.fn();
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;

            const decryptionManager = await import('../../../crypto/decryptor.js');

            const input =
                'Z6iFgaKLIvX7DuP37AkPZ/M41Ch5YJsEShq6f/lUrVIB/Wz9/f39VAlD/Qz9' +
                '/f39Qv0IG1lo/f0zIXL9/f02/f39Ov3BWHAnSlr9/Xcfd/0R/Sr9bP1s/f0lVRZ' +
                'Za339/XL9/f15a/39Wwj9H/0RUFEsDv39dDAqYP12Qj9g/f39/S79/RA7/W1X/S' +
                'EM/f1G/UD9/U79/U39a/0i/f0Q/Q8nFk0i/f39dv39/U5gZf39/Vb9/TUr/Rr9W' +
                'iZI/VloJVb9G/1l/Rlk/f0ua1r9/Q8d/f39/Tn9/f03Tv0k/Wk9/f1Jgzz9VP11' +
                '/f0Xc/0aPlX9/Xj9/f1AZv0kbQuZAP0w/f0OJ/39AP1h/bJqef39fv1VZAF0/QN' +
                'xjx/9PGcc/Sb9bzj9IR1lVTFg/f39/WBWHP39/f0E/f0S/f39/Xv9UP1W/f0oG' +
                '0QFF/9/f1v/f39ck5xYf0RABH9/f39/Q==';

            await expect(decryptionManager.aesGcmDecryptEncapsulatedObject(context, input)).rejects.toEqual({
                code: 422,
                error: 'UnprocessableEntity',
                description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
            });
        });

        it('Should return UnprocessableEntity in case of failure', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('12345678901234567890123456789012'), 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = vi.fn().mockResolvedValue({ key });
            const keymanagerMock = await import('../../../crypto/key-manager.js');
            keymanagerMock.importRsaPrivateKey = vi.fn();
            keymanagerMock.getPrivateKeyById = vi.fn();
            keymanagerMock.getAESKey = getAESKeyMock;

            const decryptionManager = await import('../../../crypto/decryptor.js');

            const input = 'v1|AQEBAQEBAQEBAQEBAQEBAay768WWfw1P0/6xiIyie9pPlVE1q6hJaYWtCzRMS8/mDq1GbN5lBvp2SC3ycOM+Zahe21G6aBB1xMjY9EGeeDFQrTtmWV4=';

            await expect(decryptionManager.aesGcmDecryptEncapsulatedObject(context, input)).rejects.toEqual({
                code: 422,
                error: 'UnprocessableEntity',
                description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
            });
        });
    });

    describe('JWE Decryption', () => {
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

        describe('decryptJWEPayload', () => {
            it('should decrypt a JWE token using the key ID in the header', async () => {
                // Generate a real key pair for testing
                const { publicKey, privateKey } = await generateTestKeyPair();

                // Mock context with private key
                const context = {
                    env: {
                        VaultPrivateKey_v1: privateKey,
                    },
                };
                const keymanagerMock = await import('../../../crypto/key-manager.js');
                keymanagerMock.importRsaPrivateKey = vi.fn().mockImplementation(async () => {
                    return {
                        key: await crypto.subtle.importKey(
                            'pkcs8',
                            new Uint8Array(Array.from(atob(privateKey), (c) => c.charCodeAt(0))).buffer,
                            { name: 'RSA-OAEP', hash: 'SHA-256' },
                            false,
                            ['decrypt'],
                        ),
                        version: 'v1',
                    };
                });

                // Import the encryptor and decryptor
                const encryptor = await import('../../../crypto/encryptor.js');
                const decryptor = await import('../../../crypto/decryptor.js');

                // First encrypt some data with a key ID
                const jweToken = await encryptor.encryptJWEPayloadWithKey(testData, publicKey, { kid: 'v1', alg: 'RSA-OAEP-256', enc: 'A256GCM' });

                // Decrypt the token
                const decrypted = await decryptor.decryptJWEPayload(context, jweToken);

                // Verify the decrypted data matches the original
                expect(decrypted).toEqual(testData);
            });

            it('should throw an error if the private key is not found', async () => {
                // Generate a real key pair for testing
                const { publicKey } = await generateTestKeyPair();

                // Mock context with no private key
                const context = { env: {} };

                // Import encryptor and decryptor
                const encryptor = await import('../../../crypto/encryptor.js');
                const decryptor = await import('../../../crypto/decryptor.js');

                // Encrypt with a key ID
                const jweToken = await encryptor.encryptJWEPayloadWithKey(testData, publicKey, { kid: 'v1', alg: 'RSA-OAEP-256', enc: 'A256GCM' });

                // Attempt to decrypt should throw
                await expect(decryptor.decryptJWEPayload(context, jweToken)).rejects.toThrow();
            });

            it('should handle complex nested objects correctly', async () => {
                // Generate a real key pair for testing
                const { publicKey, privateKey } = await generateTestKeyPair();

                // Mock context with private key
                const context = {
                    env: {
                        VaultPrivateKey_v1: privateKey,
                    },
                };

                const keymanagerMock = await import('../../../crypto/key-manager.js');
                keymanagerMock.importRsaPrivateKey = vi.fn().mockImplementation(async () => {
                    return {
                        key: await crypto.subtle.importKey(
                            'pkcs8',
                            new Uint8Array(Array.from(atob(privateKey), (c) => c.charCodeAt(0))).buffer,
                            { name: 'RSA-OAEP', hash: 'SHA-256' },
                            false,
                            ['decrypt'],
                        ),
                        version: 'v1',
                    };
                });

                // Import encryptor and decryptor
                const encryptor = await import('../../../crypto/encryptor.js');
                const decryptor = await import('../../../crypto/decryptor.js');

                // Encrypt complex data
                const jweToken = await encryptor.encryptJWEPayloadWithKey(complexData, publicKey, { kid: 'v1', alg: 'RSA-OAEP-256', enc: 'A256GCM' });

                // Decrypt the token
                const decrypted = await decryptor.decryptJWEPayload(context, jweToken);

                // Verify the decrypted data matches the original, including nested properties
                expect(decrypted).toEqual(complexData);
            });
        });

        describe('JWE complete round-trip', () => {
            it('should maintain data integrity through encryption and decryption', async () => {
                // Generate a real key pair for testing
                const { publicKey, privateKey } = await generateTestKeyPair();

                // Mock the key manager functions
                const keyManagerMock = await import('../../../crypto/key-manager.js');
                keyManagerMock.getNewestPublicKey = vi.fn().mockResolvedValue({
                    data: publicKey,
                    id: 'v1',
                });
                keyManagerMock.importRsaPrivateKey = vi.fn().mockImplementation(async () => {
                    return {
                        key: await crypto.subtle.importKey(
                            'pkcs8',
                            new Uint8Array(Array.from(atob(privateKey), (c) => c.charCodeAt(0))).buffer,
                            { name: 'RSA-OAEP', hash: 'SHA-256' },
                            false,
                            ['decrypt'],
                        ),
                        version: 'v1',
                    };
                });

                // Create context for both encryption and decryption
                const context = {
                    env: {
                        VaultPrivateKey_v1: privateKey,
                    },
                };

                // Import encryptor and decryptor
                const encryptor = await import('../../../crypto/encryptor.js');
                const decryptor = await import('../../../crypto/decryptor.js');

                // Create mixed test data
                const mixedData = {
                    string: 'Hello World',
                    number: 12345,
                    boolean: true,
                    nullValue: null,
                    array: [1, 2, 3, 'four', { five: 5 }],
                    nestedObject: {
                        a: 1,
                        b: 'two',
                        c: [3, 4, 5],
                    },
                    date: new Date().toISOString(),
                };

                // Encrypt using context-based key retrieval
                const jweToken = await encryptor.encryptJWEPayload(mixedData, context);

                // Decrypt the token
                const decrypted = await decryptor.decryptJWEPayload(context, jweToken);

                // Verify the decrypted data matches the original
                expect(decrypted).toEqual(mixedData);
            });
        });
    });
});
