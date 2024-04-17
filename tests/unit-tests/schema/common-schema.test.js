import { describe, expect, it } from 'vitest';

describe('Common Schema', () => {
    it('Should be imported successfully', async () => {
        await expect(import('../../../schema/common-schema.js')).resolves.not.toBeNull();
    });
});
