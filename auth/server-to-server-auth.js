import { ErrorBadRequest } from '../errors.js';

import { apiTokenAuth } from './api-token-auth.js';

/**
 * Server-to-Server Authentication Strategy
 *
 * This authentication strategy is designed for backend services that need to make
 * requests on behalf of end-user devices. It combines API token authentication
 * with device identification to enable server-side operations that are associated
 * with a specific device/user context.
 *
 * Use Cases:
 * - Backend services proxying requests for mobile/web clients
 * - Server-side operations that need device context (e.g., order processing)
 * - Scheduled jobs that operate on device-specific data
 *
 * Authentication Flow:
 * 1. Caller provides `x-firmly-device-id` header identifying the target device
 * 2. Caller provides API token via `Authorization: Bearer <token>` header
 * 3. API token is validated against stored tokens (via apiTokenAuth)
 * 4. Device ID is attached to authInfo for downstream use
 *
 * Required Headers:
 * - `x-firmly-device-id`: The device identifier to operate on behalf of
 *   - Must be present and non-empty
 *   - Maximum 256 characters
 *   - Only alphanumeric characters, hyphens, and underscores allowed
 * - `Authorization`: Bearer token for API authentication
 *
 * Result:
 * On success, `context.authInfo` contains:
 * - `authName`: 'serverToServer' - identifies the auth strategy used
 * - `appid`: The client/tenant identifier (from API token)
 * - `sub`: The subject/principal (from API token)
 * - `scopes`: Array of granted scopes (from API token)
 * - `deviceId`: The device identifier (from x-firmly-device-id header)
 * - `disableOrderSaving`: Flag to disable order persistence (from API token)
 *
 * @param {Object} context - The request context object
 * @param {Request} context.request - The incoming HTTP request
 * @param {Object} context.authInfo - Will be populated with authentication details
 * @throws {ErrorBadRequest} When x-firmly-device-id header is missing, too long, or contains invalid characters
 * @throws {ErrorInvalidAPIToken} When API token is missing, invalid, or not found
 */
export default async function serverToServerAuth(context) {
    // Extract device ID from custom header - this identifies which device
    // the server is making requests on behalf of.
    // Note: headers.get() returns null if header is missing, and optional
    // chaining (?.) makes null?.trim() return undefined. Both null and
    // undefined are falsy, so the check below catches missing headers.
    const deviceId = context.request.headers.get('x-firmly-device-id')?.trim();

    // Device ID is required for server-to-server auth since the calling
    // service needs to specify which device context to use.
    // This catches: null (missing header), undefined (from null?.trim()),
    // and empty string (from "  ".trim())
    if (!deviceId) {
        throw ErrorBadRequest.extend({ description: 'Missing x-firmly-device-id header' });
    }

    // Validate device ID format:
    // - Max 256 chars to prevent storage/logging issues
    // - Only alphanumeric, hyphens, and underscores to prevent injection
    if (deviceId.length > 256) {
        throw ErrorBadRequest.extend({ description: 'x-firmly-device-id header exceeds maximum length' });
    }

    if (!/^[a-zA-Z0-9_-]+$/.test(deviceId)) {
        throw ErrorBadRequest.extend({ description: 'x-firmly-device-id header contains invalid characters' });
    }

    // Validate the API token and populate context.authInfo with
    // appid, sub, scopes, and disableOrderSaving
    await apiTokenAuth(context);

    // Attach the device ID to the auth info so downstream handlers
    // can access it alongside the API token claims.
    // Override authName from 'apiToken' to 'serverToServer' since this
    // is the actual auth strategy being used.
    // Using spread syntax to create new object for robustness (avoids
    // issues if apiTokenAuth returns a frozen object in the future).
    context.authInfo = { ...context.authInfo, deviceId, authName: 'serverToServer' };
}

/**
 * List of error types that can be thrown by serverToServerAuth.
 * Used by the router for automatic error documentation and handling.
 * Note: ErrorInvalidAPIToken from apiTokenAuth is also possible but
 * is exported from api-token-auth.js
 */
export const serverToServerAuthErrors = [ErrorBadRequest];
