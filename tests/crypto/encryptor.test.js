import { jest } from '@jest/globals';

describe('Encryption Manager', () => {
    describe('aesGcmEncryptObject', () => {
        it('Should successfully encrypt AES 256bits with GCM chaining', async () => {
            const context = {};
            const key = await crypto.subtle.importKey(
                'raw',
                new TextEncoder().encode('12345678901234567890123456789012'),
                'AES-GCM',
                true,
                ['encrypt', 'decrypt'],
            );
            const getAESKeyMock = jest.fn().mockResolvedValue({ key, version: 'v1' });
            jest.unstable_mockModule('../../crypto/key-manager.js', async () => ({
                getPrivateKeyById: jest.fn(),
                getAESKey: getAESKeyMock,
            }));

            // jest.spyOn does not work on crypto functions when using Miniflare environment
            const originalCrypto = globalThis.crypto;
            const randomValuesMock = jest.fn().mockImplementation((inputArray) => inputArray.map((e) => 1));
            globalThis.crypto = {
                subtle: originalCrypto.subtle,
                getRandomValues: randomValuesMock,
            };

            try {
                console.log('01');

                const encryptionManager = await import('../../crypto/encryptor.js');

                const result = await encryptionManager.aesGcmEncryptObject(context, {
                    description: 'Super secret object to be encrypted',
                });

                expect(randomValuesMock).toHaveBeenCalledTimes(1);
                expect(randomValuesMock.mock.calls[0][0]).not.toBeFalsy();
                expect(randomValuesMock.mock.calls[0][0] instanceof Uint8Array).toBeTruthy();
                expect(getAESKeyMock).toHaveBeenCalledTimes(1);
                expect(getAESKeyMock).toHaveBeenCalledWith(context, undefined, undefined);
                expect(result).toEqual(
                    'v1|AQEBAQEBAQEBAQEBAQEBAQH8dwvUKfzjq0wPaw01bGIFzBc0vbhYcpypFjJNB9f+f4tDeck3VexwWTrjJKwzbadYzAXuc183w42d/0yPczhUvDogBg==',
                );
            } finally {
                globalThis.crypto = originalCrypto;
            }
        });

        it('Should return UnprocessableEntity in case of failure', async () => {
            const context = {};
            const key = await crypto.subtle.importKey(
                'raw',
                new TextEncoder().encode('12345678901234567890123456789012'),
                'AES-GCM',
                true,
                ['encrypt', 'decrypt'],
            );
            const getAESKeyMock = jest.fn().mockResolvedValue({ key, version: 'v1' });
            jest.unstable_mockModule('../../crypto/key-manager.js', async () => ({
                getPrivateKeyById: jest.fn(),
                getAESKey: getAESKeyMock,
            }));

            // jest.spyOn does not work on crypto functions when using Miniflare environment
            const originalGetRandomValues = crypto.getRandomValues;
            const randomValuesMock = jest.fn().mockImplementation((inputArray) => inputArray.map((e) => 1));
            crypto.getRandomValues = randomValuesMock;
            try {
                const encryptionManager = await import('../../crypto/encryptor.js');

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
            } finally {
                crypto.getRandomValues = originalGetRandomValues;
            }
        });
    });
});
