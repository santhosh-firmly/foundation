import { describe, expect, it, jest } from '@jest/globals';
import { validatePartnerMerchant } from '../../auth/partner-validation';
import { ErrorDomainNotFound } from '../../errors';
import createContextMock from '../mocks/context';
import * as originalAccessData from '../../data-management/data-accessor.js';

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

            const mockAccessData = {
                ...originalAccessData,
                accessData: jest.fn().mockReturnValue(partnerInfo),
            };

            jest.unstable_mockModule('../../data-management/data-accessor.js', () => mockAccessData);

            const validatePartnerMerchant = (await import('../../auth/partner-validation.js')).validatePartnerMerchant;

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

            const mockAccessData = {
                ...originalAccessData,
                accessData: jest.fn().mockReturnValue(partnerInfo),
            };

            jest.unstable_mockModule('../../data-management/data-accessor.js', () => mockAccessData);

            const validatePartnerMerchant = (await import('../../auth/partner-validation.js')).validatePartnerMerchant;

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

            const mockAccessData = {
                ...originalAccessData,
                accessData: jest.fn().mockReturnValue(partnerInfo),
            };

            jest.unstable_mockModule('../../data-management/data-accessor.js', () => mockAccessData);

            const validatePartnerMerchant = (await import('../../auth/partner-validation.js')).validatePartnerMerchant;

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

            const mockAccessData = {
                ...originalAccessData,
                accessData: jest.fn().mockReturnValue(partnerInfo),
            };

            jest.unstable_mockModule('../../data-management/data-accessor.js', () => mockAccessData);

            const validatePartnerMerchant = (await import('../../auth/partner-validation.js')).validatePartnerMerchant;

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

            const mockAccessData = {
                ...originalAccessData,
                accessData: jest.fn().mockReturnValue(undefined),
            };

            jest.unstable_mockModule('../../data-management/data-accessor.js', () => mockAccessData);

            const validatePartnerMerchant = (await import('../../auth/partner-validation.js')).validatePartnerMerchant;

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

            const mockAccessData = {
                ...originalAccessData,
                accessData: jest.fn().mockReturnValue({}),
            };

            jest.unstable_mockModule('../../data-management/data-accessor.js', () => mockAccessData);

            const validatePartnerMerchant = (await import('../../auth/partner-validation.js')).validatePartnerMerchant;

            await expect(validatePartnerMerchant(context, 'merchantNotListed')).rejects.toEqual({
                code: 404,
                description: 'This domain was not found in firmly servers.',
                error: 'DomainNotFound',
            });
        });
    });
});
