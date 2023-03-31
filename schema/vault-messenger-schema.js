import { array, enums, object, optional, string } from './definitions.js';
import { CreditCard, AddressInfo } from './common-schema.js';

const ValidCardBrands = enums(['Visa', 'Mastercard', 'Amex', 'DinnersClub', 'Discovery']);

export const OpaquePaymentHandleSchema = object({
    psp: string(),
    auth_key: optional(string()),
    brands: optional(array(ValidCardBrands)),
    // Before adding attributes to the property bag, verify if the above attributes can be fit for the value.
    custom_properties: optional(object()),
    cart_metadata: optional(object()),
});

export const TokenizationPayloadSchema = object({
    credit_card: CreditCard,
    billing_info: optional(AddressInfo),
});

export const PlaceOrderV1PayloadSchema = object({
    credit_card: CreditCard,
    billing_info: AddressInfo,
    captcha_token: optional(string()),
});

export const EncryptedCreditCard = object({
    number: string(),
    name: string(),
    verification_value: string(),
    month: string(),
    year: string(),
});
