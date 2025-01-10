import { accessData } from '../data-management/data-accessor.js';
import { ErrorDomainNotFound } from '../errors.js';
import { isEmpty } from '../utils/dash.js';
import { getLogger } from '../utils/log.js';

const logger = getLogger('partner-validation');

// Validate if the partner can access this merchant
export async function validatePartnerMerchant(context, storeId) {
    const clientId = context.authInfo.appid;

    const info = await accessData(context, 'domains_partner', clientId);

    if (!info || isEmpty(info)) {
        throw ErrorDomainNotFound;
    }

    if (info?.restrictMerchantAccess === true) {
        if (!info.merchants?.[storeId]) {
            logger.error(`Partner (${context.authInfo.sub}) does not have access to merchant (${storeId})`);
            throw ErrorDomainNotFound;
        }
    }
}
