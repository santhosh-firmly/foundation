import { describe, expect, it } from 'vitest';

import { getSLDomain } from '../../../utils/url.js';

describe('URL Utils', () => {
    describe('getSLDomain', () => {
        it('Should return second level for a given domain', async () => {
            expect(getSLDomain('domain.com')).toEqual('domain.com');
            expect(getSLDomain('subdomain.domain.com')).toEqual('domain.com');
            expect(getSLDomain('subdomain2.subdomain.domain.com')).toEqual('domain.com');
        });
    });
});
