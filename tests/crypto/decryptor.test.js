import { jest } from '@jest/globals';

describe('Decryption Manager', () => {
    describe('aesGcmDecryptEncapsulatedObject', () => {
        it('Should successfully destructure the object and call the decryption function', async () => {
            const context = {};
            const key = await crypto.subtle.importKey('raw', '12345678901234567890123456789012', 'AES-GCM', true, ['encrypt', 'decrypt']);
            const enc =
                'v1|AQEBAQEBAQEBAQEBAQEBAQH8dwvUKfzjq0wPaw01bGIFzBc0vbhYcpypFjJNB9f+f4tDeck3VexwWTrjJKwzbadYzAXuc183w42d/0yPczhUvDogBg==';

            const getAESKeyMock = jest.fn().mockResolvedValue({ key });
            jest.unstable_mockModule('../../crypto/key-manager.js', async () => ({
                importRsaPrivateKey: jest.fn(),
                importRsaPrivateKey: jest.fn(),
                getPrivateKeyById: jest.fn(),
                getAESKey: getAESKeyMock,
            }));

            const decryptionManager = await import('../../crypto/decryptor.js');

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
            const key = await crypto.subtle.importKey('raw', '12345678901234567890123456789012', 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = jest.fn().mockResolvedValue({ key });
            jest.unstable_mockModule('../../crypto/key-manager.js', async () => ({
                importRsaPrivateKey: jest.fn(),
                getPrivateKeyById: jest.fn(),
                getAESKey: getAESKeyMock,
            }));

            const decryptionManager = await import('../../crypto/decryptor.js');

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
            const key = await crypto.subtle.importKey('raw', '12345678901234567890123456789012', 'AES-GCM', true, ['encrypt', 'decrypt']);

            const getAESKeyMock = jest.fn().mockResolvedValue({ key });
            jest.unstable_mockModule('../../crypto/key-manager.js', async () => ({
                importRsaPrivateKey: jest.fn(),
                getPrivateKeyById: jest.fn(),
                getAESKey: getAESKeyMock,
            }));

            const decryptionManager = await import('../../crypto/decryptor.js');

            const input =
                'v1|AQEBAQEBAQEBAQEBAQEBAay768WWfw1P0/6xiIyie9pPlVE1q6hJaYWtCzRMS8/mDq1GbN5lBvp2SC3ycOM+Zahe21G6aBB1xMjY9EGeeDFQrTtmWV4=';

            await expect(decryptionManager.aesGcmDecryptEncapsulatedObject(context, input)).rejects.toEqual({
                code: 422,
                error: 'UnprocessableEntity',
                description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
            });
        });
    });
});
