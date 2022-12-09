import _ from 'lodash';
import BaseObject from '../base-object.js';
import Errors from '../errors.json' assert { type: 'json' };
import { runTimer } from './key-retrieval-timer.js';

runTimer();

const scope = 'KeyManager';

export default class KeyManager extends BaseObject {
    async getAESKey(version = 'current') {
        const vaultKeys = await global.firmly.vault_messenger_aes_keys;
        const aesKey = vaultKeys[version];
        if (!aesKey) {
            this.error(scope, 'getAESKey', `Error retrieving AES key (${version})`);
            throw Errors.InvalidKey;
        }

        return aesKey;
    }

    async getNewestPublicKey() {
        const vaultKeys = await global.firmly.vault_messenger_rsa_keys;
        const mostRecentKey = _.maxBy(vaultKeys, 'created_on');
        return {
            kid: mostRecentKey.version,
            ...mostRecentKey.jwk_public_key,
        };
    }

    async getPrivateKeyById(keyId) {
        const vaultKeys = await global.firmly.vault_messenger_rsa_keys;
        const key = _.find(vaultKeys, { version: keyId });
        if (!key) {
            this.error(scope, 'getPrivateKeyById', `Error retrieving private key (${keyId})`);
            throw Errors.InvalidKey;
        }

        return key.private_key;
    }
}
