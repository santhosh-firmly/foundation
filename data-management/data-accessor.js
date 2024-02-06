import { getDataAccessStrategy } from './strategies/data-access-strategy-factory.js';

export async function accessData(context, entity, key) {
    const rawDataAccessStrategies = context.env?.DATA_ACCESS_STRATEGY || 'local,d1,kv,r2';
    const dataAccessStrategies = rawDataAccessStrategies.split(',');

    for (let i = 0; i < dataAccessStrategies.length; i++) {
        const strategy = getDataAccessStrategy(dataAccessStrategies[i]);

        // eslint-disable-next-line no-await-in-loop
        const { data, fallback } = await strategy.getData(context, entity, key);
        if (!fallback) {
            return data;
        }
    }

    return undefined;
}
