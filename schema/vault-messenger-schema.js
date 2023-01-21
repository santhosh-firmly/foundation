import { array, enums, object, optional, string } from './definitions.js';
import { CreditCard, AddressInfo } from './common-schema.js';

const ValidCardBrands = enums(['Visa', 'Mastercard', 'Amex', 'DinnersClub', 'Discovery']);

export const OpaquePaymentHandle = object({
    psp: string(),
    auth_key: optional(string()),
    brands: optional(array(ValidCardBrands)),
    // Before adding attributes to the property bag, verify if the above attributes can be fit for the value.
    custom_properties: optional(object()),
});

export const TokenizationPayload = object({
    credit_card: CreditCard,
    billing_info: optional(AddressInfo),
});
