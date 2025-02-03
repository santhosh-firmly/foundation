import { describe, expect, it } from 'vitest';

describe('Merchant Schema', () => {
    it('Should be imported successfully', async () => {
        await expect(import('../../../schema/merchant-schema.js')).resolves.not.toBeNull();
    });
});
