import { getLogger } from './log.js';

const logger = getLogger('Foundation');

export async function getCoordinates(context, postalCode) {
    const result = await context.env.firmlyConfigs
        .prepare(`SELECT lat, lng FROM zip_to_latlong WHERE zip = ?1`)
        .bind(postalCode.length > 5 ? postalCode.slice(0, 5) : postalCode)
        .first();
    if (!result) {
        throw logger.unmappedError(context, 'getCoordinates', `Couldn't find zipcode ${postalCode}`);
    }
    return result;
}
