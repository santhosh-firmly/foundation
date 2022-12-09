import Joi from 'joi';
import { CreditCard, AddressInfo } from './common-schema.js';

export const ValidCardBrands = Joi.string()
    .valid('Visa', 'Mastercard', 'Amex', 'DinnersClub', 'Discovery')
    .description('Credit card brand');

export const OpaquePaymentHandle = Joi.object({
    psp: Joi.string().description('Payment service provider to be used for tokenization').required(),
    auth_key: Joi.string().description('For merchants that this applies, this is the authentication key').optional(),
    brands: Joi.array()
        .items(ValidCardBrands)
        .description('A list of brands to be enforced for this merchant. If null, all cards will be accepted')
        .optional(),
    // Before adding attributes to the property bag, verify if the above attributes can be fit for the value.
    custom_properties: Joi.object()
        .description("Generic property bag for individual attributes for specific merchant's requirements")
        .optional(),
})
    .description('Opaque payment handle to be encrypted and sent to the vault for tokenization')
    .required();

export const TokenizationPayload = Joi.object({
    credit_card: CreditCard.required(),
    billing_info: AddressInfo.description('Billing Information to be tokenized').optional(),
})
    .description('Payload schema of tokenization API before the serialization and encryption')
    .required();
