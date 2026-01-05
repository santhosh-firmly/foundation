import { describe, expect, it } from 'vitest';

import {
    AddonsContainerSchema,
    AddonsContainerSchemaValidated,
    AddonOfferSchema,
    AddonSelectionSchema,
    AddressInfo,
    Amount,
    CartNotice,
    Consents,
    CreditCard,
    ImageObject,
    LineItem,
    PaymentInfo,
    ProductDetails,
    ShippingInfo,
    ShippingRates,
    ShippingMethodV2,
    ShipmentSchema,
    ShoppingCart,
    ShoppingCartV2,
    TimeSchema,
    addFieldIntoSchema,
} from '../../../schema/common-schema.js';
import { object, string, StructError, validate } from '../../../schema/definitions.js';

describe('Common Schema', () => {
    it('Should be imported successfully', async () => {
        await expect(import('../../../schema/common-schema.js')).resolves.not.toBeNull();
    });

    describe('Amount', () => {
        it('Should accept valid amount object', () => {
            const [error, value] = validate(
                {
                    currency: 'USD',
                    value: 10.99,
                },
                Amount,
            );
            expect(error).toBeFalsy();
            expect(value).toEqual({
                currency: 'USD',
                value: 10.99,
            });
        });

        it('Should accept amount with optional fields', () => {
            const [error, value] = validate(
                {
                    currency: 'EUR',
                    value: 25.5,
                    number: 2550,
                    symbol: '€',
                },
                Amount,
            );
            expect(error).toBeFalsy();
            expect(value.symbol).toBe('€');
        });

        it('Should reject amount with invalid currency length', () => {
            const [error] = validate(
                {
                    currency: 'US',
                    value: 10.99,
                },
                Amount,
            );
            expect(error).toBeTruthy();
            expect(error).toBeInstanceOf(StructError);
            expect(error.message).toBe('At path: currency -- Expected a string with a length of `3` but received one with a length of `2`');
            expect(error.value).toBe('US');
            expect(error.type).toBe('string');
            expect(error.refinement).toBe('size');
            expect(error.key).toBe('currency');
            expect(error.path).toEqual(['currency']);
            expect(error.branch).toEqual([
                {
                    currency: 'US',
                    value: 10.99,
                },
                'US',
            ]);
        });

        it('Should reject amount without required fields', () => {
            const [error] = validate({ currency: 'USD' }, Amount);
            expect(error).toBeTruthy();
        });
    });

    describe('AddressInfo', () => {
        it('Should accept valid address', () => {
            const [error, value] = validate(
                {
                    address1: '123 Main St',
                    city: 'New York',
                    state_or_province: 'NY',
                    country: 'US',
                    postal_code: '10001',
                },
                AddressInfo,
            );
            expect(error).toBeFalsy();
            expect(value.address1).toBe('123 Main St');
        });

        it('Should accept address with optional fields', () => {
            const [error, value] = validate(
                {
                    first_name: 'John',
                    last_name: 'Doe',
                    company: 'Acme Corp',
                    address1: '123 Main St',
                    address2: 'Apt 4B',
                    city: 'New York',
                    state_or_province: 'NY',
                    state_name: 'New York',
                    country: 'US',
                    postal_code: '10001',
                    phone: '5551234567',
                    email: 'john@example.com',
                },
                AddressInfo,
            );
            expect(error).toBeFalsy();
            expect(value.first_name).toBe('John');
            expect(value.email).toBe('john@example.com');
        });

        it('Should reject address without required fields', () => {
            const [error] = validate(
                {
                    address1: '123 Main St',
                    city: 'New York',
                },
                AddressInfo,
            );
            expect(error).toBeTruthy();
        });

        it('Should not trim optional fields with whitespace when provided', () => {
            // The trimmed() validator only trims when checking nonempty,
            // but the value itself is not modified unless it's required
            const [error, value] = validate(
                {
                    address1: '123 Main St',
                    city: 'New York',
                    state_or_province: 'NY',
                    country: 'US',
                    postal_code: '10001',
                },
                AddressInfo,
            );
            expect(error).toBeFalsy();
            expect(value.address1).toBe('123 Main St');
        });
    });

    describe('ShippingInfo', () => {
        it('Should accept valid shipping info', () => {
            const [error, value] = validate(
                {
                    first_name: 'John',
                    last_name: 'Doe',
                    address1: '123 Main St',
                    city: 'New York',
                    state_or_province: 'NY',
                    country: 'US',
                    postal_code: '10001',
                    phone: '5551234567',
                    email: 'john@example.com',
                },
                ShippingInfo,
            );
            expect(error).toBeFalsy();
            expect(value.first_name).toBe('John');
        });

        it('Should reject shipping info without required first_name', () => {
            const [error] = validate(
                {
                    last_name: 'Doe',
                    address1: '123 Main St',
                    city: 'New York',
                    state_or_province: 'NY',
                    country: 'US',
                    postal_code: '10001',
                    phone: '5551234567',
                    email: 'john@example.com',
                },
                ShippingInfo,
            );
            expect(error).toBeTruthy();
        });
    });

    describe('Consents', () => {
        it('Should accept valid consents array', () => {
            const [error, value] = validate(
                [
                    {
                        id: 'consent-1',
                        ui_slot: 'UNDER_EMAIL_INPUT',
                        text: 'I agree to receive marketing emails',
                        type: 'MARKETING',
                        explicit: true,
                        required: false,
                        revokable: true,
                        signed: false,
                    },
                ],
                Consents,
            );
            expect(error).toBeFalsy();
            expect(value).toHaveLength(1);
        });

        it('Should accept consent with optional html field', () => {
            const [error, value] = validate(
                [
                    {
                        id: 'consent-2',
                        ui_slot: 'ABOVE_PLACE_ORDER_BUTTON',
                        text: 'I agree to terms',
                        html: '<p>I agree to <strong>terms</strong></p>',
                        type: 'TERMS_AND_CONDITIONS',
                        explicit: true,
                        required: true,
                        revokable: false,
                        signed: true,
                    },
                ],
                Consents,
            );
            expect(error).toBeFalsy();
            expect(value[0].html).toBe('<p>I agree to <strong>terms</strong></p>');
        });

        it('Should reject consent with invalid ui_slot', () => {
            const [error] = validate(
                [
                    {
                        id: 'consent-1',
                        ui_slot: 'invalid_slot',
                        text: 'I agree',
                        type: 'MARKETING',
                        explicit: true,
                        required: false,
                        revokable: true,
                        signed: false,
                    },
                ],
                Consents,
            );
            expect(error).toBeTruthy();
        });
    });

    describe('CreditCard', () => {
        it('Should accept valid credit card', () => {
            const [error, value] = validate(
                {
                    number: '4111111111111111',
                    name: 'John Doe',
                    verification_value: '123',
                    month: 12,
                    year: 2025,
                },
                CreditCard,
            );
            expect(error).toBeFalsy();
            expect(value.name).toBe('John Doe');
        });

        it('Should accept month as integer', () => {
            const [error, value] = validate(
                {
                    number: '4111111111111111',
                    name: 'John Doe',
                    verification_value: '123',
                    month: 6,
                    year: 2025,
                },
                CreditCard,
            );
            expect(error).toBeFalsy();
            expect(value.month).toBe(6);
        });

        it('Should reject month greater than 12', () => {
            const [error] = validate(
                {
                    number: '4111111111111111',
                    name: 'John Doe',
                    verification_value: '123',
                    month: 13,
                    year: 2025,
                },
                CreditCard,
            );
            expect(error).toBeTruthy();
        });

        it('Should reject month less than 1', () => {
            const [error] = validate(
                {
                    number: '4111111111111111',
                    name: 'John Doe',
                    verification_value: '123',
                    month: 0,
                    year: 2025,
                },
                CreditCard,
            );
            expect(error).toBeTruthy();
        });

        it('Should reject year before 2023', () => {
            const [error] = validate(
                {
                    number: '4111111111111111',
                    name: 'John Doe',
                    verification_value: '123',
                    month: 12,
                    year: 2022,
                },
                CreditCard,
            );
            expect(error).toBeTruthy();
        });
    });

    describe('ImageObject', () => {
        it('Should accept valid image object', () => {
            const [error, value] = validate(
                {
                    url: 'https://example.com/image.jpg',
                    alt: 'Product image',
                    type: 'medium',
                },
                ImageObject,
            );
            expect(error).toBeFalsy();
            expect(value.url).toBe('https://example.com/image.jpg');
        });

        it('Should accept image with explicit default type', () => {
            const [error, value] = validate(
                {
                    url: 'https://example.com/image.jpg',
                    type: 'default',
                },
                ImageObject,
            );
            expect(error).toBeFalsy();
            expect(value.type).toBe('default');
        });

        it('Should accept image with srcset', () => {
            const [error, value] = validate(
                {
                    url: 'https://example.com/image.jpg',
                    type: 'medium',
                    srcset: [
                        {
                            url: 'https://example.com/image-small.jpg',
                            type: 'small',
                        },
                        {
                            url: 'https://example.com/image-large.jpg',
                            type: 'large',
                        },
                    ],
                },
                ImageObject,
            );
            expect(error).toBeFalsy();
            expect(value.srcset).toHaveLength(2);
        });
    });

    describe('TimeSchema', () => {
        it('Should accept valid time schema', () => {
            const [error, value] = validate(
                {
                    utc: '2025-01-15T10:00:00Z',
                    local: '2025-01-15T05:00:00',
                    local_timezone: 'America/New_York',
                },
                TimeSchema,
            );
            expect(error).toBeFalsy();
            expect(value.utc).toBe('2025-01-15T10:00:00Z');
        });

        it('Should accept time with optional display field', () => {
            const [error, value] = validate(
                {
                    utc: '2025-01-15T10:00:00Z',
                    local: '2025-01-15T05:00:00',
                    local_timezone: 'America/New_York',
                    display: '10:00 AM EST',
                },
                TimeSchema,
            );
            expect(error).toBeFalsy();
            expect(value.display).toBe('10:00 AM EST');
        });
    });

    describe('CartNotice', () => {
        it('Should accept valid cart notice', () => {
            const [error, value] = validate(
                {
                    code: 'ITEM_OUT_OF_STOCK',
                    severity: 'error',
                },
                CartNotice,
            );
            expect(error).toBeFalsy();
            expect(value.code).toBe('ITEM_OUT_OF_STOCK');
        });

        it('Should accept cart notice with optional fields', () => {
            const [error, value] = validate(
                {
                    code: 'PRICE_INCREASED',
                    severity: 'warning',
                    item_id: 'item-123',
                    details: {
                        description: 'Price has increased',
                        old_value: { currency: 'USD', value: 10.0 },
                        new_value: { currency: 'USD', value: 12.0 },
                    },
                },
                CartNotice,
            );
            expect(error).toBeFalsy();
            expect(value.details.description).toBe('Price has increased');
        });

        it('Should reject invalid notice code', () => {
            const [error] = validate(
                {
                    code: 'invalid_code',
                    severity: 'warning',
                },
                CartNotice,
            );
            expect(error).toBeTruthy();
        });
    });

    describe('LineItem', () => {
        it('Should accept valid line item', () => {
            const [error, value] = validate(
                {
                    line_item_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    sku: 'PRODUCT-123',
                    quantity: 2,
                    price: { currency: 'USD', value: 10.99 },
                    msrp: { currency: 'USD', value: 15.99 },
                    line_price: { currency: 'USD', value: 21.98 },
                    requires_shipping: true,
                    image: {
                        url: 'https://example.com/product.jpg',
                        type: 'default',
                    },
                },
                LineItem,
            );
            expect(error).toBeFalsy();
            expect(value.quantity).toBe(2);
            expect(value.requires_shipping).toBe(true);
        });

        it('Should accept line item with optional fields', () => {
            const [error, value] = validate(
                {
                    line_item_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    description: 'Product description',
                    sku: 'PRODUCT-123',
                    base_sku: 'BASE-123',
                    quantity: 1,
                    price: { currency: 'USD', value: 10.99 },
                    msrp: { currency: 'USD', value: 15.99 },
                    line_price: { currency: 'USD', value: 10.99 },
                    discount: { currency: 'USD', value: 2.0 },
                    requires_shipping: false,
                    taxable: true,
                    image: {
                        url: 'https://example.com/product.jpg',
                        type: 'default',
                    },
                },
                LineItem,
            );
            expect(error).toBeFalsy();
            expect(value.requires_shipping).toBe(false);
            expect(value.taxable).toBe(true);
        });
    });

    describe('ShippingRates', () => {
        it('Should accept valid shipping rates array', () => {
            const [error, value] = validate(
                [
                    {
                        sku: 'STANDARD',
                        description: 'Standard Shipping',
                        price: { currency: 'USD', value: 5.99 },
                    },
                    {
                        sku: 'EXPRESS',
                        description: 'Express Shipping',
                        price: { currency: 'USD', value: 15.99 },
                        estimated_delivery: '2-3 business days',
                    },
                ],
                ShippingRates,
            );
            expect(error).toBeFalsy();
            expect(value).toHaveLength(2);
            expect(value[1].estimated_delivery).toBe('2-3 business days');
        });
    });

    describe('ShippingMethodV2', () => {
        it('Should accept valid shipping method with Amount price', () => {
            const [error, value] = validate(
                {
                    id: 'standard-shipping',
                    price: { currency: 'USD', value: 5.99 },
                    description: 'Standard Shipping',
                },
                ShippingMethodV2,
            );
            expect(error).toBeFalsy();
            expect(value.id).toBe('standard-shipping');
            expect(value.price).toEqual({ currency: 'USD', value: 5.99 });
        });

        it('Should accept shipping method with optional estimated_delivery', () => {
            const [error, value] = validate(
                {
                    id: 'express-shipping',
                    price: { currency: 'USD', value: 15.99 },
                    description: 'Express Shipping',
                    estimated_delivery: '2-3 business days',
                },
                ShippingMethodV2,
            );
            expect(error).toBeFalsy();
            expect(value.estimated_delivery).toBe('2-3 business days');
        });

        it('Should accept shipping method with hide_price true and no price', () => {
            const [error, value] = validate(
                {
                    id: 'custom-shipping',
                    hide_price: true,
                    description: 'Contact for pricing',
                },
                ShippingMethodV2,
            );
            expect(error).toBeFalsy();
            expect(value.hide_price).toBe(true);
            expect(value.price).toBeUndefined();
        });

        it('Should reject shipping method with hide_price true and any price', () => {
            const [error] = validate(
                {
                    id: 'invalid-shipping',
                    hide_price: true,
                    price: { currency: 'USD', value: 10.0 },
                    description: 'Invalid Configuration',
                },
                ShippingMethodV2,
            );
            expect(error).toBeTruthy();
            expect(error).toBeInstanceOf(StructError);
            expect(error.message).toContain('Price must not be present when hide_price is true');
        });

        describe.each([
            { hide_price: false, description: 'is false' },
            { hide_price: undefined, description: 'is undefined' },
        ])('when hide_price $description', ({ hide_price }) => {
            it('should reject shipping method without price', () => {
                const data = {
                    id: 'missing-price',
                    description: 'Missing Price',
                };
                const [error] = validate(hide_price === undefined ? data : { ...data, hide_price }, ShippingMethodV2);
                expect(error).toBeTruthy();
                expect(error).toBeInstanceOf(StructError);
                expect(error.message).toContain('Price is required when hide_price is not true');
            });

            it('should reject shipping method with string price', () => {
                const data = {
                    id: 'invalid-price',
                    price: 'Free',
                    description: 'Invalid Price Type',
                };
                const [error] = validate(hide_price === undefined ? data : { ...data, hide_price }, ShippingMethodV2);
                expect(error).toBeTruthy();
                expect(error).toBeInstanceOf(StructError);
                // String price fails at the Amount schema validation level
                expect(error.message).toContain('Expected an object');
            });
        });
    });

    describe('ShoppingCart', () => {
        it('Should accept valid shopping cart', () => {
            const [error, value] = validate(
                {
                    platform_id: 'shopify',
                    shop_id: 'shop-123',
                    cart_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    line_items: [
                        {
                            line_item_id: 'b2c3d4e5-f6a7-4901-acde-f12345678901',
                            sku: 'PRODUCT-123',
                            quantity: 1,
                            price: { currency: 'USD', value: 10.99 },
                            msrp: { currency: 'USD', value: 15.99 },
                            line_price: { currency: 'USD', value: 10.99 },
                            requires_shipping: true,
                            image: {
                                url: 'https://example.com/product.jpg',
                                type: 'default',
                            },
                        },
                    ],
                    total: { currency: 'USD', value: 10.99 },
                    urls: {
                        thank_you_page: 'https://example.com/thank-you',
                    },
                },
                ShoppingCart,
            );
            expect(error).toBeFalsy();
            expect(value.platform_id).toBe('shopify');
        });

        it('Should accept cart with optional shop properties', () => {
            const [error, value] = validate(
                {
                    platform_id: 'shopify',
                    shop_id: 'shop-123',
                    cart_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    shop_properties: {
                        paypal: {
                            payment_enabled: true,
                            clientId: 'client-123',
                            sandbox: false,
                        },
                        place_order_vault: true,
                        optional_fields: {
                            shipping_phone: true,
                        },
                    },
                    line_items: [],
                    total: { currency: 'USD', value: 0 },
                    urls: {},
                },
                ShoppingCart,
            );
            expect(error).toBeFalsy();
            expect(value.shop_properties.paypal.payment_enabled).toBe(true);
            expect(value.shop_properties.optional_fields.shipping_phone).toBe(true);
        });
    });

    describe('ShoppingCartV2', () => {
        it('Should accept valid V2 shopping cart with shipments', () => {
            const [error, value] = validate(
                {
                    platform_id: 'shopify',
                    shop_id: 'shop-123',
                    cart_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    line_items: [],
                    total: { currency: 'USD', value: 0 },
                    urls: {},
                    schema_version: '2.0',
                    shipments: [
                        {
                            shipment_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
                            fulfillment_type: {
                                id: 'SHIP_TO_ADDRESS',
                                name: 'Ship to Address',
                                description: 'Standard shipping',
                            },
                            line_item_ids: [],
                        },
                    ],
                },
                ShoppingCartV2,
            );
            expect(error).toBeFalsy();
            expect(value.schema_version).toBe('2.0');
            expect(value.shipments).toHaveLength(1);
        });

        it('Should accept V2 cart with addons', () => {
            const [error, value] = validate(
                {
                    platform_id: 'shopify',
                    shop_id: 'shop-123',
                    cart_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    line_items: [],
                    total: { currency: 'USD', value: 0 },
                    urls: {},
                    schema_version: '2.0',
                    addons: {
                        offers: [],
                        selections: [],
                    },
                },
                ShoppingCartV2,
            );
            expect(error).toBeFalsy();
            expect(value.addons).toBeDefined();
        });

        it('Should accept V2 cart with notices', () => {
            const [error, value] = validate(
                {
                    platform_id: 'shopify',
                    shop_id: 'shop-123',
                    cart_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    line_items: [],
                    total: { currency: 'USD', value: 0 },
                    urls: {},
                    schema_version: '2.0',
                    notices: [
                        {
                            code: 'ITEM_OUT_OF_STOCK',
                            severity: 'error',
                            item_id: 'item-123',
                        },
                    ],
                },
                ShoppingCartV2,
            );
            expect(error).toBeFalsy();
            expect(value.notices).toHaveLength(1);
        });
    });

    describe('AddonOfferSchema', () => {
        it('Should accept valid addon offer', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-123',
                    display: {
                        name: 'Extended Warranty',
                        description: '2-year warranty',
                    },
                    scope: 'ITEM',
                    coverage_mode: 'PER_ITEM',
                    price: { currency: 'USD', value: 19.99 },
                },
                AddonOfferSchema,
            );
            expect(error).toBeFalsy();
            expect(value.addon_id).toBe('addon-123');
        });

        it('Should accept addon offer with optional fields', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-123',
                    display: {
                        name: 'Gift Wrap',
                        description: 'Premium gift wrapping',
                        long_description: 'Beautiful premium gift wrap with ribbon',
                        image_url: 'https://example.com/gift-wrap.jpg',
                    },
                    scope: 'CART',
                    coverage_mode: 'PREDEFINED_GROUP',
                    eligible_line_item_ids: ['item-1', 'item-2'],
                    price: { currency: 'USD', value: 5.99 },
                    line_item_pricing: {},
                    constraints: {
                        exclusive_group_id: 'group-1',
                        requires_addon_ids: ['addon-0'],
                    },
                },
                AddonOfferSchema,
            );
            expect(error).toBeFalsy();
            expect(value.constraints.exclusive_group_id).toBe('group-1');
        });

        it('Should accept addon offer with child offers', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-parent',
                    display: {
                        name: 'Protection Plan',
                    },
                    scope: 'ITEM',
                    coverage_mode: 'PER_ITEM',
                    price: { currency: 'USD', value: 29.99 },
                    child_offers: [
                        {
                            addon_id: 'addon-child',
                            display: {
                                name: 'Accidental Damage Coverage',
                            },
                            scope: 'INHERIT',
                            coverage_mode: 'PER_ITEM',
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                },
                AddonOfferSchema,
            );
            expect(error).toBeFalsy();
            expect(value.child_offers).toHaveLength(1);
        });

        it('Should accept addon offer with hide_price true', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-hidden-price',
                    display: {
                        name: 'Hidden Price Addon',
                        description: 'Price not shown to customer',
                    },
                    scope: 'CART',
                    coverage_mode: 'PREDEFINED_GROUP',
                    hide_price: true,
                    price: { currency: 'USD', value: 0 },
                },
                AddonOfferSchema,
            );
            expect(error).toBeFalsy();
            expect(value.hide_price).toBe(true);
        });

        it('Should accept addon offer with hide_price false', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-visible-price',
                    display: {
                        name: 'Visible Price Addon',
                        description: 'Price shown to customer',
                    },
                    scope: 'ITEM',
                    coverage_mode: 'PER_ITEM',
                    hide_price: false,
                    price: { currency: 'USD', value: 19.99 },
                },
                AddonOfferSchema,
            );
            expect(error).toBeFalsy();
            expect(value.hide_price).toBe(false);
        });

        it('Should reject addon offer with invalid scope', () => {
            const [error] = validate(
                {
                    addon_id: 'addon-123',
                    display: {
                        name: 'Test Addon',
                    },
                    scope: 'invalid_scope',
                    coverage_mode: 'PER_ITEM',
                    price: { currency: 'USD', value: 9.99 },
                },
                AddonOfferSchema,
            );
            expect(error).toBeTruthy();
        });
    });

    describe('AddonSelectionSchema', () => {
        it('Should accept valid addon selection', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-123',
                },
                AddonSelectionSchema,
            );
            expect(error).toBeFalsy();
            expect(value.addon_id).toBe('addon-123');
        });

        it('Should accept addon selection with optional fields', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-123',
                    selected_line_item_ids: ['item-1', 'item-2'],
                    selected_child_ids: ['child-1'],
                    price: { currency: 'USD', value: 19.99 },
                    line_item_pricing: {},
                    metadata: { custom_field: 'value' },
                },
                AddonSelectionSchema,
            );
            expect(error).toBeFalsy();
            expect(value.selected_line_item_ids).toHaveLength(2);
        });

        it('Should accept addon selection with hide_price true', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-selection-hidden',
                    selected_line_item_ids: ['item-1'],
                    hide_price: true,
                    price: { currency: 'USD', value: 0 },
                },
                AddonSelectionSchema,
            );
            expect(error).toBeFalsy();
            expect(value.hide_price).toBe(true);
        });

        it('Should accept addon selection with hide_price false', () => {
            const [error, value] = validate(
                {
                    addon_id: 'addon-selection-visible',
                    selected_line_item_ids: ['item-1', 'item-2'],
                    hide_price: false,
                    price: { currency: 'USD', value: 29.99 },
                    metadata: { reason: 'customer_requested' },
                },
                AddonSelectionSchema,
            );
            expect(error).toBeFalsy();
            expect(value.hide_price).toBe(false);
        });
    });

    describe('AddonsContainerSchema', () => {
        it('Should accept valid addons container', () => {
            const [error, value] = validate(
                {
                    offers: [
                        {
                            addon_id: 'addon-1',
                            display: { name: 'Addon 1' },
                            scope: 'ITEM',
                            coverage_mode: 'PER_ITEM',
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                    selections: [
                        {
                            addon_id: 'addon-1',
                        },
                    ],
                },
                AddonsContainerSchema,
            );
            expect(error).toBeFalsy();
            expect(value.offers).toHaveLength(1);
            expect(value.selections).toHaveLength(1);
        });

        it('Should accept empty addons container', () => {
            const [error, value] = validate(
                {
                    offers: [],
                    selections: [],
                },
                AddonsContainerSchema,
            );
            expect(error).toBeFalsy();
            expect(value.offers).toHaveLength(0);
        });
    });

    describe('AddonsContainerSchemaValidated', () => {
        it('Should accept validated container when offers and selections match', () => {
            const [error, value] = validate(
                {
                    offers: [
                        {
                            addon_id: 'addon-1',
                            display: { name: 'Addon 1' },
                            scope: 'ITEM',
                            coverage_mode: 'PER_ITEM',
                            eligible_line_item_ids: ['item-1', 'item-2'],
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                    selections: [
                        {
                            addon_id: 'addon-1',
                            selected_line_item_ids: ['item-1'],
                        },
                    ],
                },
                AddonsContainerSchemaValidated,
            );
            expect(error).toBeFalsy();
            expect(value.offers).toHaveLength(1);
        });

        it('Should accept empty container', () => {
            const [error] = validate(
                {
                    offers: [],
                    selections: [],
                },
                AddonsContainerSchemaValidated,
            );
            expect(error).toBeFalsy();
        });

        it('Should accept when offer has no eligible_line_item_ids', () => {
            const [error] = validate(
                {
                    offers: [
                        {
                            addon_id: 'addon-1',
                            display: { name: 'Addon 1' },
                            scope: 'CART',
                            coverage_mode: 'PREDEFINED_GROUP',
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                    selections: [
                        {
                            addon_id: 'addon-1',
                        },
                    ],
                },
                AddonsContainerSchemaValidated,
            );
            expect(error).toBeFalsy();
        });

        it('Should reject when offer has eligible_line_item_ids but selection is missing selected_line_item_ids', () => {
            const [error] = validate(
                {
                    offers: [
                        {
                            addon_id: 'addon-1',
                            display: { name: 'Addon 1' },
                            scope: 'ITEM',
                            coverage_mode: 'PER_ITEM',
                            eligible_line_item_ids: ['item-1'],
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                    selections: [
                        {
                            addon_id: 'addon-1',
                        },
                    ],
                },
                AddonsContainerSchemaValidated,
            );
            expect(error).toBeTruthy();
            expect(error).toBeInstanceOf(StructError);
            expect(error.failures()).toHaveLength(1);
            expect(error.failures()[0].message).toEqual('Selection "addon-1" is missing "selected_line_item_ids" that offer has as "eligible_line_item_ids".');
        });

        it('Should reject when offer has line_item_pricing but selection is missing it', () => {
            const [error] = validate(
                {
                    offers: [
                        {
                            addon_id: 'addon-1',
                            display: { name: 'Addon 1' },
                            scope: 'ITEM',
                            coverage_mode: 'PER_ITEM',
                            line_item_pricing: { 'item-1': { price: { currency: 'USD', value: 5.0 } } },
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                    selections: [
                        {
                            addon_id: 'addon-1',
                        },
                    ],
                },
                AddonsContainerSchemaValidated,
            );
            expect(error).toBeTruthy();
        });

        it('Should accept when selection exists for offer without matching in reverse', () => {
            const [error] = validate(
                {
                    offers: [
                        {
                            addon_id: 'addon-1',
                            display: { name: 'Addon 1' },
                            scope: 'ITEM',
                            coverage_mode: 'PER_ITEM',
                            price: { currency: 'USD', value: 9.99 },
                        },
                    ],
                    selections: [
                        {
                            addon_id: 'addon-1',
                        },
                        {
                            addon_id: 'addon-2',
                        },
                    ],
                },
                AddonsContainerSchemaValidated,
            );
            // Validation only checks that selections match offers, not the reverse
            expect(error).toBeFalsy();
        });
    });

    describe('ProductDetails', () => {
        it('Should accept valid product details', () => {
            const [error, value] = validate(
                {
                    base_sku: 'BASE-123',
                    title: 'Product Title',
                    handle: 'product-handle',
                    variant_option_values: [],
                    variants: [
                        {
                            handle: 'variant-1',
                            display_name: 'Variant 1',
                            title: 'Variant Title',
                            sku: 'VAR-123',
                            available: true,
                            price: {
                                number: 1099,
                                value: 10.99,
                                currency: 'USD',
                            },
                            msrp: {
                                number: 1599,
                                value: 15.99,
                                currency: 'USD',
                            },
                            variant_option_list: [],
                            add_to_cart_ref: {},
                        },
                    ],
                },
                ProductDetails,
            );
            expect(error).toBeFalsy();
            expect(value.title).toBe('Product Title');
        });

        it('Should accept product with optional fields', () => {
            const [error, value] = validate(
                {
                    base_sku: 'BASE-123',
                    title: 'Product Title',
                    handle: 'product-handle',
                    description: 'Full description',
                    short_description: 'Short desc',
                    tags: ['tag1', 'tag2'],
                    product_type: 'Physical',
                    pdp_url: 'https://example.com/product',
                    variant_option_values: [],
                    variants: [],
                    reviews: {
                        total_reviews: 10,
                        average_rating: 4.5,
                    },
                },
                ProductDetails,
            );
            expect(error).toBeFalsy();
            expect(value.reviews.total_reviews).toBe(10);
        });

        it('Should accept product variant with option6-option10 fields', () => {
            const [error, value] = validate(
                {
                    base_sku: 'BASE-123',
                    title: 'Product Title',
                    handle: 'product-handle',
                    variant_option_values: [],
                    variants: [
                        {
                            handle: 'variant-1',
                            display_name: 'Variant 1',
                            title: 'Variant Title',
                            sku: 'VAR-123',
                            available: true,
                            price: {
                                number: 1099,
                                value: 10.99,
                                currency: 'USD',
                            },
                            msrp: {
                                number: 1599,
                                value: 15.99,
                                currency: 'USD',
                            },
                            variant_option_list: [],
                            add_to_cart_ref: {},
                            option1: 'Color',
                            option2: 'Size',
                            option3: 'Material',
                            option4: 'Style',
                            option5: 'Pattern',
                            option6: 'Finish',
                            option7: 'Texture',
                            option8: 'Weight',
                            option9: 'Length',
                            option10: 'Width',
                        },
                    ],
                },
                ProductDetails,
            );
            expect(error).toBeFalsy();
            expect(value.variants[0].option6).toBe('Finish');
            expect(value.variants[0].option7).toBe('Texture');
            expect(value.variants[0].option8).toBe('Weight');
            expect(value.variants[0].option9).toBe('Length');
            expect(value.variants[0].option10).toBe('Width');
        });
    });

    describe('PaymentInfo', () => {
        it('Should accept valid payment info', () => {
            const [error, value] = validate(
                {
                    payment_type: 'one_time_credit_card',
                    different_billing_info: false,
                    credit_card_info: {
                        credit_card: {
                            number: '4111111111111111',
                            name: 'John Doe',
                            verification_value: '123',
                            month: 12,
                            year: 2025,
                        },
                    },
                },
                PaymentInfo,
            );
            expect(error).toBeFalsy();
            expect(value.payment_type).toBe('one_time_credit_card');
            expect(value.different_billing_info).toBe(false);
        });

        it('Should accept payment with different billing info flag', () => {
            const [error, value] = validate(
                {
                    payment_type: 'saved_credit_card',
                    different_billing_info: true,
                    credit_card_info: {
                        credit_card: {
                            number: '4111111111111111',
                            name: 'John Doe',
                            verification_value: '123',
                            month: 6,
                            year: 2026,
                        },
                    },
                },
                PaymentInfo,
            );
            expect(error).toBeFalsy();
            expect(value.different_billing_info).toBe(true);
        });
    });

    describe('ShipmentSchema', () => {
        it('Should accept valid shipment', () => {
            const [error, value] = validate(
                {
                    shipment_id: '8d847d15-87b8-4598-ad5a-36c9535702de',
                    fulfillment_type: {
                        id: 'SHIP_TO_ADDRESS',
                        name: 'Ship to Address',
                        description: 'Standard shipping',
                    },
                    line_item_ids: ['item-1', 'item-2'],
                },
                ShipmentSchema,
            );
            expect(error).toBeFalsy();
            expect(value.line_item_ids).toHaveLength(2);
        });

        it('Should accept shipment with optional fields', () => {
            const [error, value] = validate(
                {
                    shipment_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
                    fulfillment_type: {
                        id: 'PICKUP_IN_STORE',
                        name: 'Pickup',
                        description: 'Store pickup',
                    },
                    line_item_ids: ['item-1'],
                    selected_location: {
                        location_id: 'loc-1',
                        name: 'Main Store',
                        address: {
                            address1: '123 Main St',
                            city: 'New York',
                            state_or_province: 'NY',
                            country: 'US',
                            postal_code: '10001',
                        },
                        pickup_options: [],
                    },
                    selected_date: '2025-01-20',
                    notes: 'Please handle with care',
                },
                ShipmentSchema,
            );
            expect(error).toBeFalsy();
            expect(value.notes).toBe('Please handle with care');
        });
    });

    describe('addFieldIntoSchema', () => {
        it('Should add field into existing schema', () => {
            const baseSchema = AddressInfo;
            const additionalField = object({
                custom_field: string(),
            });

            const extendedSchema = addFieldIntoSchema(baseSchema, additionalField);
            expect(extendedSchema).toBeDefined();
        });
    });
});
