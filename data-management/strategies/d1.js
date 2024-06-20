import { getLogger } from '../../utils/log.js';
import { maskIfEncrypted } from '../utils.js';

const logger = getLogger('D1 strategy');

export default {
    getData: async (context, entity, key) => {
        logger.info('Accessing D1 storage strategy', entity, maskIfEncrypted(entity, key));
        try {
            // D1 does not accept bound parameters as table names in SQL.
            // Since the entity name is not controlled by the end user, there is
            // no SQLi risk in the next line.
            const { results } = await context.env.firmlyConfigs.prepare(`SELECT info FROM ?1 WHERE key = ?2`).bind(entity, key).all();
            // TODO: Report to tracer how many lines were read
            const data = results[0]?.info ? JSON.parse(results[0].info) : undefined;
            return { data, fallback: false };
        } catch (err) {
            logger.info('Error when querying from D1 database', entity, maskIfEncrypted(entity, key), err);
            return { fallback: true };
        }
    },
};
