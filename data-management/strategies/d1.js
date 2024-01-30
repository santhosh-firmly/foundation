import { getLogger } from '../../utils/log.js';

const logger = getLogger('D1 strategy');

export default {
    getData: async (context, entity, key) => {
        logger.info('Accessing D1 storage strategy', entity, key);
        try {
            const { results } = await context.env.firmlyConfigs.prepare(`SELECT info from ?1 WHERE key = ?2`).bind(entity, key).all();
            // TODO: Report to tracer how many lines were read
            const data = results[0]?.info ? JSON.parse(results[0].info) : undefined;
            return { data, fallback: false };
        } catch (err) {
            logger.info('Error when querying from D1 database', entity, key, err);
            return { fallback: true };
        }
    },
};
