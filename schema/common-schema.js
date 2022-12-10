import Joi from 'joi';

export const AddressInfo = Joi.object({
    first_name: Joi.string().trim().description('First name').optional(),
    last_name: Joi.string().trim().description('Last name').optional(),
    company: Joi.string().trim().description('Company').optional(),
    address1: Joi.string().trim().description('Address1').required(),
    address2: Joi.string().trim().allow('').description('Address2').optional(),
    city: Joi.string().trim().description('City').required(),
    state_or_province: Joi.string().trim().description('State or Province').required(),
    country: Joi.string().trim().description('Country').required(),
    postal_code: Joi.string().trim().description('Postal code').required(),
    phone: Joi.string().trim().description('Phone').optional(),
    email: Joi.string()
        .email({ tlds: { allow: false } })
        .description('Email')
        .optional(),
});

// TODO: Verify if we need this first_name and last_name fields on AddressInfo.
export const ShippingInfo = AddressInfo.keys({
    first_name: Joi.string().trim().description('First name').required(),
    last_name: Joi.string().trim().description('Last name').required(),
    phone: Joi.string().description('Phone').required(),
    email: Joi.string()
        .email({ tlds: { allow: false } })
        .description('Email')
        .required(),
});

export const CreditCard = Joi.object({
    number: Joi.string().description('Credit number').required(),
    name: Joi.string().description('Name on the card').required(),
    verification_value: Joi.string().description('Verification value such as the CVV').required(),
    month: Joi.number().integer().min(1).max(12).description('Expiration Month').required(),
    year: Joi.number().integer().min(2019).description('Expiration Year').required(),
}).description('Credit card information');

export const CreditCardInfo = Joi.object({
    credit_card: CreditCard,
});

export const PaymentInfo = Joi.object({
    payment_type: Joi.string().valid('one_time_credit_card', 'saved_credit_card').description('Payment type').required(),
    different_billing_info: Joi.boolean().description('If the user wants to use a different address for billing').default(false).optional(),
    credit_card_info: CreditCardInfo,
});

export const Amount = Joi.object({
    currency: Joi.string().length(3).description('Currency code'),
    value: Joi.number().description('The amount'),
});

export const ImageObject = Joi.object({
    url: Joi.string().uri().description('Url of the image of the product swatch that would show up in the drop down list').required(),
    alt: Joi.string().description('Alt text for the image').optional().allow(null),
    width: Joi.number().description('Image width in pixels').optional(),
    height: Joi.number().description('Image height in pixels').optional(),
    modified_at: Joi.string().isoDate().description('Modified time').optional(),
    position: Joi.number().integer().optional(),
});

export const VariantOptionValue = Joi.object({
    handle: Joi.string().description('The unique key for the dimension').required(),
    title: Joi.string().description('The UI title for the variant').optional(),
    image: ImageObject.description('Url of the image of the product swatch that would show up in the drop down list').optional(),
});

export const VariantOptionValues = Joi.object({
    option_values: Joi.array().items(VariantOptionValue),
    option_name: Joi.string().description('Option name such as Color or Size').required(),
});

export const ProductVariant = Joi.object({
    handle: Joi.string().description('The unique key for the dimension').required(),
    title: Joi.string().description('UI string for the variant'),
    sku: Joi.string().description('The actual sku for the variant'),
    variant_option_list: Joi.array().items(Joi.string().allow(null)).description('List of the option value for the variat').required(),
    image: ImageObject.description('Url of the image of the product variant image.  e.g.  A leopard print colored of the T-shirt')
        .allow(null)
        .optional(),
    price: Amount.description('Price of the product variant').required(),
    msrp: Amount.description('MSRP the product variant').allow(null).optional(),
    available: Joi.boolean().description('Whether this variant is available for purchase').required(),
    requires_shipping: Joi.boolean().description('Whether this variant requires shippikng').required(),
    taxable: Joi.boolean().description('Whether this variant is taxable').required(),
    weight: Joi.number().description('Weight').optional(),
    weight_unit: Joi.string().description('Weight unit.').optional(),
    modified_at: Joi.string().isoDate().description('Modified time').optional(),
});

export const ProductProperties = Joi.object({
    vendor: Joi.string().description('Which vendor is the item sourced from').allow(null).allow('').optional(),
    product_family: Joi.string().description('Product family').allow(null).allow('').optional(),
});

export const ProductDetails = Joi.object({
    base_sku: Joi.string().description('Base sku').required(),
    variant_option_values_list: Joi.array().items(VariantOptionValues),
    variants: Joi.array().items(ProductVariant).required(),
    title: Joi.string().description('UI string for the product').required(),
    description: Joi.string().description('The UI description for the product').optional(),
    handle: Joi.string().description('The unique key for the dimension').required(),
    images: Joi.array()
        .items(ImageObject)
        .description('Url of the image of the product image.  The default one for a product with multiple variants.')
        .optional(),
    price: Amount.description('Price of the product').optional(),
    msrp: Amount.description('MSRP of product').allow(null).optional(),
    tags: Joi.array().items(Joi.string()).optional(),
    product_type: Joi.string().description('Product type').allow(null).allow('').optional(),
    properties: ProductProperties.description('Extended product properties').allow(null).optional(),
});

export const LineItemId = Joi.string().guid().description('Smartflow line item id');
export const PlatformLineItemId = Joi.string().description('Platform line item id');

export const DiscountDetails = Joi.object({
    code: Joi.string().description('Coupon code').required(),
    description: Joi.string().description('Description of the discount').required(),
});

export const LineItem = Joi.object({
    line_item_id: LineItemId.required(),
    description: Joi.string().description('Product description').optional(),
    universal_product_id: Joi.string().description('EAN or UPC').optional(),
    sku: Joi.string()
        .description('The id that we are placing the orders in.  For instance, for shopify, that would be the variant id.')
        .required(),
    base_sku: Joi.string().description('The base sku').optional(),
    variant_option_list: Joi.array().items(Joi.string().allow(null)).description('List of the option value for the variat').required(),
    variant_description: Joi.string().description('Variant description').allow(null).optional(),
    quantity: Joi.number().integer().required(),
    parent_line_item_id: Joi.string().guid().allow(null).description('Smartflow line item id').optional(),
    extended_attributes: Joi.object()
        .description('Property bag to store all of the values for future uses.  e.g. Warranty info etc.')
        .optional(),
    price: Amount.description('Unit price').required(),
    line_price: Amount.description('Price for the line item for the given quantity.').required(),
    discount: Amount.description('Unit discount').optional(),
    line_discount: Amount.description('Total discount').optional(),
    requires_shipping: Joi.bool()
        .default('true')
        .description('Determines if this line item requires shipping information to be set to the cart.')
        .required(),
    discounts: Joi.array().items(DiscountDetails).description('List of discounts applicable to this line').optional(),
    image: ImageObject.description('Product image').required(),
    line_item_tax: Amount.description('Line item level tax').optional(),
    platform_line_item_id: PlatformLineItemId.optional(),
});

export const ShippingMethod = Joi.object({
    sku: Joi.string().description('The id that we are placing the orders in.').required(),
    price: Amount.required(),
    description: Joi.string().description('Shipping method description.').required(),
});

export const ShippingMethodCollection = Joi.array().items(ShippingMethod).description('Shipping method options');

export const ShippingMethodLineItem = ShippingMethod.keys({
    // letting optional due to meta implementation
    // TO-DO: Wait for PM analysis
    line_item_id: LineItemId.optional(),
    applicable_line_items: Joi.array().items(LineItemId).optional(),
    platform_line_item_id: PlatformLineItemId.optional(),
});

export const PaymentSummary = Joi.object({
    // TODO: Normalize payment_type on foundation, adapters and vault messenger
    payment_type: Joi.string()
        .valid('AurusPay', 'CreditCard', 'PayPal')
        .description('Payment gateway used for the current cart/order')
        .default('CreditCard')
        .optional(),
    last_four: Joi.string().description('Last four digits of Credit number').required(),
    month: Joi.number().integer().min(1).max(12).description('Expiration Month').required(),
    year: Joi.number().integer().min(2019).description('Expiration Year').required(),
    card_type: Joi.string().description('Card type').optional(),
});

export const ClientInfo = Joi.object({
    client_ip: Joi.string().description('Client ip').required(),
    ua: Joi.string().description('User agent string').required(),
});

// This is the common schema shopping cart that we have
export const ShoppingCart = Joi.object({
    cart_status: Joi.string().valid('active', 'pending', 'submitted').optional(),
    // Currently, the platform_id is a string of a number
    platform_id: Joi.string().required(),
    shop_id: Joi.string().description('Smartflow shopid').required(),
    cart_id: Joi.string().guid().description('Shopping Cart Id of the common schema shopping cart').required(),
    line_items: Joi.array().items(LineItem).description('Line items').required(),
    is_tax_included_in_price: Joi.boolean().description('Is tax included').optional(),
    sub_total: Amount.description('Sub total of the line items').optional(),
    cart_discount: Amount.description('Amount of discount').optional(),
    shipping_total: Amount.description('Total of the shipping costs').optional(),
    tax: Amount.description('Tax amount for the whole cart').optional(),
    total: Amount.description('Cart total').required(),
    shipping_method_options: ShippingMethodCollection.optional(),
    shipping_method: ShippingMethodLineItem.optional(),
    additional_shipping_methods: Joi.array().items(ShippingMethod).optional(),
    coupons: Joi.array().items(Joi.string()).description('List of coupons').optional(),
    platform_order_number: Joi.string().description('Platform order number such as #1007').optional(),
    shipping_info: ShippingInfo.description('Shipping info').optional(),
    validation_errors: Joi.object().description('Validation errors.  The keys are the steps').optional(),
    submitted_at: Joi.date().description('Order submission time in UTC').optional(),
    payment_handle: Joi.string()
        .description('Opaque handle with payment information to be used by vault messenger tokenization')
        .optional(),
    payment_method: PaymentSummary.description('Payment method used').optional(),
    client_info: ClientInfo.description('Client info for the transaction').optional(),
    app_id: Joi.string().description('Application id').optional(),
    properties: Joi.object().description('Custom properties').optional(),
    payment_url: Joi.string().description('Payment url for the current merchant/order').optional(),
});

export const ProductDetailsCollection = Joi.array().items(ProductDetails);
