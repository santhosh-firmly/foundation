import apiTokenAuth from './api-token-auth.js';

export default async function appAuth(context) {
    // This file controls what is the primary Application Authentication.
    // Currently, the primary authentication is a static API key.
    return apiTokenAuth(context);
}
