import { getCookieValue } from '../clients/cookie-manager.js';
import { ErrorInvalidToken } from '../errors.js';

import { getAuthorizationHeader, assertClaims } from './auth-utils.js';
import { verifyIdentityServiceToken } from './jwt.js';

export const DEVICE_COOKIE_NAME = 'fsession_v2';

/**
 * Device Authentication Strategy
 *
 * Validates device JWT tokens from Authorization header or session cookie.
 * Supports optional fallback strategies that are tried in order if device auth fails.
 *
 * @param {Object} context - The request context object
 * @param {...Function} orStrategies - Optional fallback auth strategies to try if device auth fails
 * @throws {ErrorInvalidToken} When JWT is missing/invalid and no fallback succeeds
 */
export default async function deviceAuth(context, ...orStrategies) {
    let jwt;
    try {
        jwt = getAuthorizationHeader(context);
    } catch (ignored) {
        /* empty */
    }

    if (!jwt) {
        jwt = getCookieValue(context, DEVICE_COOKIE_NAME);
    }

    // If no valid JWT format, try fallback strategies before throwing
    if (!/(^[\w-]*\.[\w-]*\.[\w-]*$)/.test(jwt)) {
        // Try each fallback strategy in order
        for (const strategy of orStrategies) {
            try {
                await strategy(context);
                return; // Fallback succeeded, exit
            } catch (e) {
                // Continue to next strategy
            }
        }
        // No fallback succeeded, throw original error
        throw ErrorInvalidToken;
    }

    context.authToken = jwt;
    context.authInfo = await verifyIdentityServiceToken(context, jwt);
    context.authInfo.authName = 'device';
    assertClaims(context.authInfo, ['appid', 'deviceid']);
}
