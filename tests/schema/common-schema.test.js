import { describe, it } from '@jest/globals';

describe('Common Schema', () => {
    it('Should be imported successfully', async () => {
        await import('../../schema/common-schema.js');
    });
});
