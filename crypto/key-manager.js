import { InvalidKey } from '../errors.js';

export async function getAESKey(context, version = 'current') {
    // const vaultKeys = await global.firmly.vault_messenger_aes_keys;
    const AesEncKeys = Object.keys(context.env)
        .filter((k) => k.startsWith('InternalCommsKey_'))
        .sort();
    let aesKey = null;
    if (version === 'current' && AesEncKeys.length > 0) {
        const [, , keyVersion] = AesEncKeys[0].split('_');
        const key = context.env[AesEncKeys[0]];
        aesKey = { key, version: keyVersion };
    } else {
        const keyMetadata = AesEncKeys.find((k) => k.endsWith(version));
        if (keyMetadata) {
            const [, , keyVersion] = keyMetadata.split('_');
            const key = context.env[keyMetadata];
            aesKey = { key, version: keyVersion };
        }
    }

    if (!aesKey) {
        // console.error('getAESKey', `Error retrieving AES key (${version})`);
        throw InvalidKey;
    }

    // TODO: Use import Key from subtle crypto. Cache the imported key.

    return aesKey;
}

export async function getNewestPublicKey(format = 'JWK') {
    const vaultKeys = await global.firmly.vault_messenger_rsa_keys;
    const mostRecentKey = vaultKeys.sort((a, b) => b.created_on - a.created_on)[0];

    switch (format) {
        case 'PEM':
            return mostRecentKey.pem_public_key;
        case 'JKW':
        default:
            return {
                kid: mostRecentKey.version,
                ...mostRecentKey.jwk_public_key,
            };
    }
}

export async function getPrivateKeyById(keyId) {
    const vaultKeys = await global.firmly.vault_messenger_rsa_keys;
    const key = vaultKeys.find((k) => k.version === keyId);
    if (!key) {
        // console.error('getPrivateKeyById', `Error retrieving private key (${keyId})`);
        throw InvalidKey;
    }

    return key.private_key;
}
