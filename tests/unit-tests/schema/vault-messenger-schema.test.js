import { describe, expect, it } from 'vitest';

describe('Vault Messenger Schema', () => {
    it('Should be imported successfully', async () => {
        await expect(import('../../../schema/vault-messenger-schema.js')).resolves.not.toBeNull();
    });
});
