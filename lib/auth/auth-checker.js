import AppAuth from './app-auth.js';
import AppDeviceAuth from './app-device-auth.js';
import AppDeviceIdentityAuth from './app-device-identity-auth.js';
import AppOrDeviceAuth from './app-or-device-auth.js';

import { Unexpected } from '../errors.js';

export default class AuthChecker {
    static async auth(authStrategyName, context) {
        switch (authStrategyName) {
            case 'app-auth':
                await AppAuth.auth(context);
                break;
            case 'app-device-auth':
                await AppDeviceAuth.auth(context);
                break;
            case 'app-device-identity-auth':
                await AppDeviceIdentityAuth.auth(context);
                break;
            case 'app-or-device-auth':
                await AppOrDeviceAuth.auth(context);
                break;
            default:
                throw Unexpected;
        }
    }

    static getSupportedAuthStrategies() {
        return ['app-auth', 'app-device-auth', 'app-device-identity-auth', 'app-or-device-auth'];
    }
}
