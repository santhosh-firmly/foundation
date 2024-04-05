import { ErrorInvalidKey } from '../errors.js';
import { getLogger } from '../utils/log.js';
import { base64ToArrayBuffer } from './common.js';

const logger = getLogger('KeyManager');

export async function getAESKey(context, name = 'InternalCommsKey', version = 'current') {
    const AesEncKeys = Object.keys(context.env)
        .filter((k) => k.startsWith(`${name}_`))
        .sort((a, b) => a.localeCompare(b))
        .reverse();
    let aesKey = null;

    if (version === 'current' && AesEncKeys.length > 0) {
        const [, , keyVersion] = AesEncKeys[0].split('_');
        const key = await crypto.subtle.importKey('raw', base64ToArrayBuffer(context.env[AesEncKeys[0]]), 'AES-GCM', true, [
            'encrypt',
            'decrypt',
        ]);
        aesKey = { key, version: keyVersion };
    } else {
        const keyMetadata = AesEncKeys.find((k) => k.endsWith(version));
        if (keyMetadata) {
            const [, , keyVersion] = keyMetadata.split('_');
            const key = await crypto.subtle.importKey('raw', base64ToArrayBuffer(context.env[keyMetadata]), 'AES-GCM', true, [
                'encrypt',
                'decrypt',
            ]);

            aesKey = { key, version: keyVersion };
        }
    }

    if (!aesKey) {
        logger.error('getAESKey', `Error retrieving AES key (${version})`);
        throw ErrorInvalidKey;
    }

    // TODO: Use import Key from subtle crypto. Cache the imported key.

    return aesKey;
}

export async function getNewestPublicKey(context, name, format = 'JWK') {
    const publicKeys = Object.keys(context.env)
        .filter((k) => k.startsWith(`${name}_`))
        .sort((a, b) => a.localeCompare(b))
        .reverse();

    if (publicKeys.length > 0) {
        const newestKeyId = publicKeys[0];
        const [, , newestKeyVersion] = newestKeyId.split('_');
        const keyInfo = JSON.parse(context.env[newestKeyId]);
        return { data: keyInfo[format], id: newestKeyVersion };
    }

    return null;
}

export async function importRsaPrivateKey(context, name, version = 'current') {
    const privateKeys = Object.keys(context.env)
        .filter((k) => k.startsWith(`${name}_`))
        .sort((a, b) => a.localeCompare(b))
        .reverse();
    let privateKey = null;

    if (version === 'current' && privateKeys.length > 0) {
        const [, , keyVersion] = privateKeys[0].split('_');

        const encodedPrivateKey = context.env[privateKeys[0]];
        const privateKeyArrayBuffer = base64ToArrayBuffer(encodedPrivateKey);
        const key = await crypto.subtle.importKey(
            'pkcs8',
            privateKeyArrayBuffer,
            {
                name: 'RSA-OAEP',
                hash: { name: 'SHA-1' },
            },
            false,
            ['decrypt'],
        );

        privateKey = { key, version: keyVersion };
    } else {
        const keyMetadata = privateKeys.find((k) => k.endsWith(version));
        if (keyMetadata) {
            const [, , keyVersion] = keyMetadata.split('_');
            const encodedPrivateKey = context.env[keyMetadata];
            const privateKeyArrayBuffer = base64ToArrayBuffer(encodedPrivateKey);
            const key = await crypto.subtle.importKey(
                'pkcs8',
                privateKeyArrayBuffer,
                {
                    name: 'RSA-OAEP',
                    hash: { name: 'SHA-1' },
                },
                false,
                ['decrypt'],
            );

            privateKey = { key, version: keyVersion };
        }
    }

    if (!privateKey) {
        logger.error('importRsaPrivateKey', `Error retrieving RSA key (${name} - ${version})`);
        throw ErrorInvalidKey;
    }

    return privateKey;
}
