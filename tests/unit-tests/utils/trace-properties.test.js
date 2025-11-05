import { describe, expect, it } from 'vitest';

import { extractTraceProperties } from '../../../utils/trace-properties.js';

describe('extractTraceProperties', () => {
    it('should extract and decode valid trace properties header', () => {
        const headers = new Headers();
        headers.set('x-firmly-trace-properties', btoa(JSON.stringify({ ec_token: 'EC123' })));
        const request = new Request('https://firmly.ai/', { headers });

        const result = extractTraceProperties(request);

        expect(result).toEqual({ ec_token: 'EC123' });
    });

    it('should handle multiple properties', () => {
        const headers = new Headers();
        const properties = {
            ec_token: 'EC123',
            campaign_id: 'campaign_456',
            user_id: 'user_789',
            custom_field: 'value',
        };
        headers.set('x-firmly-trace-properties', btoa(JSON.stringify(properties)));
        const request = new Request('https://firmly.ai/', { headers });

        const result = extractTraceProperties(request);

        expect(result).toEqual(properties);
    });

    it('should return empty object when header is missing', () => {
        const request = new Request('https://firmly.ai/');

        const result = extractTraceProperties(request);

        expect(result).toEqual({});
    });

    it('should return empty object when header has invalid Base64', () => {
        const headers = new Headers();
        headers.set('x-firmly-trace-properties', 'invalid-base64!!!');
        const request = new Request('https://firmly.ai/', { headers });

        const result = extractTraceProperties(request);

        expect(result).toEqual({});
    });

    it('should return empty object when header has invalid JSON', () => {
        const headers = new Headers();
        headers.set('x-firmly-trace-properties', btoa('not-valid-json'));
        const request = new Request('https://firmly.ai/', { headers });

        const result = extractTraceProperties(request);

        expect(result).toEqual({});
    });

    it('should handle empty ec_token value', () => {
        const headers = new Headers();
        headers.set('x-firmly-trace-properties', btoa(JSON.stringify({ ec_token: '' })));
        const request = new Request('https://firmly.ai/', { headers });

        const result = extractTraceProperties(request);

        expect(result).toEqual({ ec_token: '' });
    });
});
