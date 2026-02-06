import { getCookieValue } from '../clients/cookie-manager.js';
import { ErrorUnauthorized } from '../errors.js';

export default async function developerAuth(context) {
    const DEVELOPER_COOKIE_NAME = 'fdev';

    // This authentication is only available in lower environments.
    if (!['local', 'dev', 'qa'].includes(context.env.FIRMLY_ENV?.toLowerCase())) {
        throw ErrorUnauthorized;
    }

    const devKey = getCookieValue(context, DEVELOPER_COOKIE_NAME);

    if (!context.env.FIRMLY_DEV_KEY || devKey != context.env.FIRMLY_DEV_KEY) {
        throw ErrorUnauthorized;
    }

    context.authInfo = {
        authName: 'developer',
        sub: 'Developer',
    };
}
