import { getLogger } from '../../utils/log.js';
import { maskIfEncrypted } from '../utils.js';

const logger = getLogger('KV strategy');

export default {
    getData: async (context, entity, key) => {
        logger.info('Accessing KV storage strategy', entity, maskIfEncrypted(entity, key));

        try {
            const data = await context.env[entity].get(key, { type: 'json' });
            return { data, fallback: false };
        } catch (err) {
            logger.warn('Error when getting data from KV', entity, maskIfEncrypted(entity, key), err);
            return { fallback: true };
        }
    },
};
