import { describe, it } from '@jest/globals';

describe('Vault Messenger Schema', () => {
    it('Should be imported successfully', async () => {
        await import('../../schema/vault-messenger-schema.js');
    });
});
