import { ErrorUnauthorized } from '../errors.js';

/**
 * Auth strategy that trusts requests from internal service bindings.
 *
 * Service bindings in Cloudflare Workers use internal IPC and the caller
 * sets the URL hostname. External requests cannot use fake hostnames like
 * 'internal' because they come through Cloudflare's network with real hostnames.
 *
 * Expects:
 * - URL hostname to be 'internal'
 * - X-Firmly-Device-Id header: device ID to set in authInfo
 * - X-Firmly-App-Id header: app ID to set in authInfo
 */
export default async function serviceBindingAuth(context) {
    // Check if request came through internal service binding
    const url = new URL(context.request.url);
    if (url.hostname !== 'internal') {
        throw ErrorUnauthorized;
    }

    const deviceId = context.request.headers.get('x-firmly-device-id');
    const appId = context.request.headers.get('x-firmly-app-id');

    if (!deviceId || !appId) {
        throw ErrorUnauthorized;
    }

    context.authInfo = {
        authName: 'serviceBinding',
        deviceid: deviceId,
        appid: appId,
        sub: 'internal-service',
    };
}

export const serviceBindingAuthErrors = [ErrorUnauthorized];
