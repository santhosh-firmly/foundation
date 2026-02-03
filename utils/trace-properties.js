import { getLogger } from './log.js';

const logger = getLogger('TraceProperties');

/**
 * Extract and parse trace properties from request headers
 * Header: x-firmly-trace-properties
 * Format: Base64-encoded JSON string (stringified object)
 * Example: btoa(JSON.stringify({ec_token: "value", custom: "data"}))
 */
export function extractTraceProperties(request) {
    try {
        const propertiesHeader = request.headers.get('x-firmly-trace-properties');
        if (!propertiesHeader) {
            return {};
        }

        /** Decode from Base64 */
        const decodedString = atob(propertiesHeader);

        /** Parse JSON */
        const properties = JSON.parse(decodedString);

        return properties || {};
    } catch (error) {
        logger.warn('extractTraceProperties', 'Failed to parse x-firmly-trace-properties header', {
            error: error.message,
        });
        return {};
    }
}
