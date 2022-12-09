import crypto from 'crypto';
import BaseObject from '../base-object.js';
import KeyManager from './key-manager.js';
import Errors from '../errors.json' assert { type: 'json' };

const scope = 'EncryptionManager';

export default class EncryptionManager extends BaseObject {
    constructor(config, env, context) {
        super(config, env, context);
        this.keyManager = new KeyManager(config, env, context);
    }

    _aesGcmEncInternal(plain, key, iv) {
        const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
        const data = Buffer.from(cipher.update(plain, 'utf-8', 'binary') + cipher.final('binary'), 'binary');
        return {
            data,
            authTag: cipher.getAuthTag(),
        };
    }

    async aesGcmEncryptObject(obj, keyVersion) {
        try {
            const { key, version } = await this.keyManager.getAESKey(keyVersion);
            const iv = crypto.randomBytes(16);
            const { data, authTag } = this._aesGcmEncInternal(JSON.stringify(obj), key, iv);
            return `${version}|${Buffer.concat([iv, authTag, data]).toString('base64')}`;
        } catch (e) {
            this.error(scope, 'aesGcmencryptObject', { message: 'Unable to encrypt data', e });
            throw Errors.UnprocessableEntity;
        }
    }
}
