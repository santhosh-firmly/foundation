import { ErrorForbidden } from '../errors.js';

import apiTokenAuth from './api-token-auth.js';

export default async function appAuth(context) {
    // This file controls what is the primary Application Authentication.
    // Currently, the primary authentication is a static API key.
    return apiTokenAuth(context);
}

export function appAuthWithScopes(scopes = []) {
    return async (context) => {
        // This file controls what is the primary Application Authentication.
        // Currently, the primary authentication is a static API key.
        await apiTokenAuth(context);
        if (!scopes.every((s) => context.authInfo.scopes.includes(s))) {
            throw ErrorForbidden;
        }
    };
}
