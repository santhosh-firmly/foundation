import { describe, expect, it } from 'vitest';

import { getAPISecretHeaders } from '../../../utils/header.js';
import createContextMock from '../mocks/context.js';

describe('getAPISecretHeaders', () => {
    it('should return the correct secret header based on the merchant name', async () => {
        const context = createContextMock();
        context.env['SECRET_HEADERS_firmly.ai'] = JSON.stringify({
            'x-firmly-ai-secret': 'superSecret',
        });

        const secretHeaders = getAPISecretHeaders(context, 'https://firmly.ai');
        expect(secretHeaders).toEqual({ 'x-firmly-ai-secret': 'superSecret' });
    });

    it('should return the null if there are no secret headers for the merchant', async () => {
        const context = createContextMock();
        context.env['SECRET_HEADERS_firmly.ai'] = JSON.stringify({
            'x-firmly-ai-secret': 'superSecret',
        });

        const secretHeaders = getAPISecretHeaders(context, 'https://youngrebelz.com');
        expect(secretHeaders).toEqual(null);
    });
});
