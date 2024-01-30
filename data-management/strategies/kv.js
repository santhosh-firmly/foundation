import { getLogger } from '../../utils/log.js';

const logger = getLogger('KV strategy');

export default {
    getData: async (context, entity, key) => {
        logger.info('Accessing KV storage strategy', entity, key);

        try {
            const data = await context.env[entity].get(key, { type: 'json' });
            return { data, fallback: false };
        } catch (err) {
            logger.warn('Error when getting data from KV', entity, key, err);
            return { fallback: true };
        }
    },
};
