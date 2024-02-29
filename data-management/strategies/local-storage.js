import { ksmDecrypt } from '../../crypto/decryptor.js';
import { getLogger } from '../../utils/log.js';
import localStorage from '../data.json';
import { maskIfEncrypted } from '../utils.js';

const logger = getLogger('local-storage strategy');

export default {
    getData: async (context, entity, key) => {
        logger.info('Accessing local storage strategy', entity, maskIfEncrypted(entity, key));
        const storageEntity = localStorage[entity];
        let data;

        if (storageEntity) {
            // Checking if storage is encrypted
            if (storageEntity.metadata && storageEntity.data) {
                let decryptedResult;

                try {
                    decryptedResult = await ksmDecrypt(context, storageEntity.metadata, storageEntity.data, 'LocalStoragePrivateKey');
                } catch (err) {
                    logger.warn('Error when decrypting data from local storage');
                    return { fallback: true };
                }

                localStorage[entity] = decryptedResult;
            }

            data = localStorage[entity][key];
        }

        const fallback = typeof data === 'undefined';
        return { data, fallback };
    },
};
