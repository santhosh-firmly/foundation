import { describe, expect, it } from 'vitest';

import { maskIfEncrypted } from '../../../data-management/utils.js';

describe('Data Management Utils', () => {
    describe('maskIfEncrypted', () => {
        it('Should mask inputs from encrypted data from the logs for items longer than 6 chars', async () => {
            expect(maskIfEncrypted('api_token', '0123456789')).toEqual('012*******');
        });

        it('Should mask inputs from encrypted data from the logs for items shorter than 6 chars', async () => {
            expect(maskIfEncrypted('api_token', '01234')).toEqual('0****');
        });

        it('Should not mask entries from tables that are not encrypted', async () => {
            expect(maskIfEncrypted('not-encrypted', '0123456789')).toEqual('0123456789');
        });
    });
});
