import { describe, expect, it } from 'vitest';

import { ShoppingCart } from '../../../schema/common-schema.js';
import { validate } from '../../../schema/definitions.js';

describe('PayPal Schema Validation', () => {
    describe('shop_properties.paypal', () => {
        it('Should accept valid PayPal configuration with payment_enabled and requires_review', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {
                    paypal: {
                        payment_enabled: true,
                        requires_review: false,
                        clientId: 'test-client-id',
                        merchantId: 'test-merchant-id',
                        express_enabled: true,
                        sandbox: true,
                        integration_version: 'v1',
                        intent: 'capture',
                    },
                },
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
            expect(value.shop_properties.paypal.payment_enabled).toBe(true);
            expect(value.shop_properties.paypal.requires_review).toBe(false);
        });

        it('Should accept PayPal configuration with only required fields', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {
                    paypal: {
                        payment_enabled: true,
                        requires_review: false,
                    },
                },
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
        });

        it('Should accept PayPal configuration with payment_enabled as false', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {
                    paypal: {
                        payment_enabled: false,
                        requires_review: true,
                    },
                },
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
            expect(value.shop_properties.paypal.payment_enabled).toBe(false);
            expect(value.shop_properties.paypal.requires_review).toBe(true);
        });

        it('Should accept cart without shop_properties.paypal', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
            expect(value.shop_properties).toBeFalsy();
        });

        it('Should accept cart with empty shop_properties', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {},
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
        });

        it('Should reject invalid payment_enabled type', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {
                    paypal: {
                        payment_enabled: 'true', // Should be boolean, not string
                        requires_review: false,
                    },
                },
            };

            const [error] = validate(cartData, ShoppingCart);
            expect(error).toBeTruthy();
            expect(error.message).toContain('Expected a value of type `boolean`');
        });

        it('Should reject invalid requires_review type', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {
                    paypal: {
                        payment_enabled: true,
                        requires_review: 'false', // Should be boolean, not string
                    },
                },
            };

            const [error] = validate(cartData, ShoppingCart);
            expect(error).toBeTruthy();
            expect(error.message).toContain('Expected a value of type `boolean`');
        });

        it('Should accept PayPal configuration with all optional fields', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                shop_properties: {
                    paypal: {
                        payment_enabled: true,
                        requires_review: false,
                        clientId: 'test-client-id',
                        merchantId: 'test-merchant-id',
                        express_enabled: true,
                        sandbox: false,
                        integration_version: 'v2',
                        intent: 'authorize',
                    },
                },
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
            expect(value.shop_properties.paypal).toEqual({
                payment_enabled: true,
                requires_review: false,
                clientId: 'test-client-id',
                merchantId: 'test-merchant-id',
                express_enabled: true,
                sandbox: false,
                integration_version: 'v2',
                intent: 'authorize',
            });
        });
    });

    describe('PaymentSummary PayPal validation', () => {
        it('Should accept valid PayPal payment summary', () => {
            const cartData = {
                platform_id: 'test-platform',
                shop_id: 'test-shop',
                cart_id: '8d847d15-87b8-4598-bd5a-36c9535702de',
                line_items: [],
                total: {
                    value: 100,
                    currency: 'USD',
                },
                urls: {
                    thank_you_page: 'https://example.com/thank-you',
                },
                payment_summary: {
                    payment_type: 'PayPal',
                    attributes: {
                        paypal_token: 'EC-0WK28962LR2168825',
                        url: 'https://www.sandbox.paypal.com/cgi-bin/webscr?cmd=_express-checkout&token=EC-0WK28962LR2168825',
                        sandbox: true,
                        requires_review: false,
                        payer_id: 'PAYER123',
                    },
                },
            };

            const [error, value] = validate(cartData, ShoppingCart);
            expect(error).toBeFalsy();
            expect(value).toBeTruthy();
            expect(value.payment_summary.payment_type).toBe('PayPal');
            expect(value.payment_summary.attributes.paypal_token).toBe('EC-0WK28962LR2168825');
            expect(value.payment_summary.attributes.sandbox).toBe(true);
            expect(value.payment_summary.attributes.requires_review).toBe(false);
        });
    });
});
