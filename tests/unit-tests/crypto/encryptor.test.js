import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../crypto/key-manager.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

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
            expect(result).toEqual(
                'v1|AQEBAQEBAQEBAQEBAQEBAQH8dwvUKfzjq0wPaw01bGIFzBc0vbhYcpypFjJNB9f+f4tDeck3VexwWTrjJKwzbadYzAXuc183w42d/0yPczhUvDogBg==',
            );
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
});
