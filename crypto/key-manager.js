import { InvalidKey } from '../errors.js';
import { base64ToArrayBuffer } from './common.js';

export async function getAESKey(context, name = 'InternalCommsKey', version = 'current') {
    const AesEncKeys = Object.keys(context.env)
        .filter((k) => k.startsWith(`${name}_`))
        .sort()
        .reverse();
    let aesKey = null;

    console.log('key', name, version);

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

    console.log('key', aesKey);
    if (!aesKey) {
        // console.error('getAESKey', `Error retrieving AES key (${version})`);
        throw InvalidKey;
    }

    // TODO: Use import Key from subtle crypto. Cache the imported key.

    return aesKey;
}
