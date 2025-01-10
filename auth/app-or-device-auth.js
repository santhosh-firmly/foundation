import appAuth from './app-auth.js';
import { getAuthorizationHeader } from './auth-utils.js';
import deviceAuth from './device-auth.js';

export default async function appOrDeviceAuth(context) {
    const authToken = getAuthorizationHeader(context);
    const isAppAuth = authToken?.length === 32;

    if (isAppAuth) {
        await appAuth(context);
    } else {
        await deviceAuth(context);
    }
}
