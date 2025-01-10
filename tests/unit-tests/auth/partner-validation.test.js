import { beforeEach, describe, expect, it, vi } from 'vitest';

import createContextMock from '../mocks/context.js';

vi.mock('../../../data-management/data-accessor.js', async (importOriginal) => ({ ...(await importOriginal()) }));

beforeEach(() => {
    vi.resetModules();
});

describe('Partner Merchant Validation', () => {
    describe('ValidatePartnerMerchant', () => {
        it('Should not return error if partner does not have restriction', async () => {
            const context = createContextMock({
                authInfo: {
                    appid: 'clientId',
                },
            });

            const partnerInfo = {
                subject: 'test',
                partnerToken: 'eFANreud1H56Z5J465QJ2sbNXiS6XEg3',
                clientId: 'bf354a2d-0366-42da-8fb3-4d1dce2b5463',
                restrictMerchantAccess: false,
                env: 'dev',
            };

            const mockAccessData = await import('../../../data-management/data-accessor.js');
            mockAccessData.accessData = vi.fn().mockReturnValue(partnerInfo);

            const validatePartnerMerchant = (await import('../../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'storeId')).resolves.not.toThrow();
        });

        it('Should not return error if partner can access this merchant', async () => {
            const context = createContextMock({
                authInfo: {
                    appid: 'clientId',
                },
            });

            const partnerInfo = {
                subject: 'test',
                partnerToken: 'eFANreud1H56Z5J465QJ2sbNXiS6XEg3',
                clientId: 'bf354a2d-0366-42da-8fb3-4d1dce2b5463',
                restrictMerchantAccess: true,
                env: 'dev',
                merchants: {
                    'merchant1.com': true,
                },
            };

            const mockAccessData = await import('../../../data-management/data-accessor.js');
            mockAccessData.accessData = vi.fn().mockReturnValue(partnerInfo);

            const validatePartnerMerchant = (await import('../../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'merchant1.com')).resolves.not.toThrow();
        });

        it("Should throw error if partner can't access this merchant", async () => {
            const context = createContextMock({
                authInfo: {
                    appid: 'clientId',
                },
            });

            const partnerInfo = {
                subject: 'test',
                partnerToken: 'eFANreud1H56Z5J465QJ2sbNXiS6XEg3',
                clientId: 'bf354a2d-0366-42da-8fb3-4d1dce2b5463',
                restrictMerchantAccess: true,
                env: 'dev',
                merchants: {
                    'merchant1.com': true,
                    'merchant2.com': false,
                },
            };

            const mockAccessData = await import('../../../data-management/data-accessor.js');
            mockAccessData.accessData = vi.fn().mockReturnValue(partnerInfo);

            const validatePartnerMerchant = (await import('../../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'merchant2.com')).rejects.toEqual({
                code: 404,
                description: 'This domain was not found in firmly servers.',
                error: 'DomainNotFound',
            });
        });

        it('Should throw error if merchant is not listed for partner', async () => {
            const context = createContextMock({
                authInfo: {
                    appid: 'clientId',
                },
            });

            const partnerInfo = {
                subject: 'test',
                partnerToken: 'eFANreud1H56Z5J465QJ2sbNXiS6XEg3',
                clientId: 'bf354a2d-0366-42da-8fb3-4d1dce2b5463',
                restrictMerchantAccess: true,
                env: 'dev',
                merchants: {
                    'merchant1.com': true,
                    'merchant2.com': false,
                },
            };

            const mockAccessData = await import('../../../data-management/data-accessor.js');
            mockAccessData.accessData = vi.fn().mockReturnValue(partnerInfo);

            const validatePartnerMerchant = (await import('../../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'merchantNotListed')).rejects.toEqual({
                code: 404,
                description: 'This domain was not found in firmly servers.',
                error: 'DomainNotFound',
            });
        });

        it('Should throw error if could not find partner', async () => {
            const context = createContextMock({
                authInfo: {
                    appid: 'clientId',
                },
            });

            const mockAccessData = await import('../../../data-management/data-accessor.js');
            mockAccessData.accessData = vi.fn().mockReturnValue(undefined);

            const validatePartnerMerchant = (await import('../../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'merchantNotListed')).rejects.toEqual({
                code: 404,
                description: 'This domain was not found in firmly servers.',
                error: 'DomainNotFound',
            });
        });

        it("Should throw error if partner doesn't have info", async () => {
            const context = createContextMock({
                authInfo: {
                    appid: 'clientId',
                },
            });

            const mockAccessData = await import('../../../data-management/data-accessor.js');
            mockAccessData.accessData = vi.fn().mockReturnValue({});

            const validatePartnerMerchant = (await import('../../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'merchantNotListed')).rejects.toEqual({
                code: 404,
                description: 'This domain was not found in firmly servers.',
                error: 'DomainNotFound',
            });
        });
    });
});
