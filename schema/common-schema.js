import { isEmpty } from '../utils/dash.js';
import { AddonCoverageMode, AddonScope, CartNoticeCode, CartNoticeSeverity, CartStatus, ConsentsType, ConsentsUiSlot, ShipmentFulfillmentType } from '../utils/enums.js';

import { email, integerOrString, isoDate, phoneNumber, uri, uuid } from './common.js';
import { array, assign, boolean, defaulted, enums, integer, max, min, nonempty, number, object, optional, refine, size, string, trimmed, union } from './definitions.js';

// Basic schemas without dependencies
export const optionalPhone = object({
    phone: optional(nonempty(phoneNumber())),
});

export function addFieldIntoSchema(schema, field) {
    return assign(schema, field);
}

export const Amount = object({
    currency: size(string(), 3, 3),
    value: number(),
    number: optional(number()),
    symbol: optional(string()),
});

export const Consents = array(
    object({
        id: string(),
        ui_slot: enums([ConsentsUiSlot.UNDER_EMAIL_INPUT, ConsentsUiSlot.ABOVE_PLACE_ORDER_BUTTON]),
        text: string(),
        html: optional(string()),
        type: enums([ConsentsType.MARKETING, ConsentsType.TERMS_AND_CONDITIONS, ConsentsType.PRIVACY_POLICY, ConsentsType.OTHER]),
        explicit: boolean(),
        required: boolean(),
        revokable: boolean(),
        signed: boolean(),
    }),
);

export const ShippingRates = array(
    object({
        sku: string(),
        description: string(),
        price: Amount,
        estimated_delivery: optional(string()),
    }),
);

export const AddressInfo = object({
    first_name: optional(nonempty(trimmed(string()))),
    last_name: optional(nonempty(trimmed(string()))),
    company: optional(nonempty(trimmed(string()))),
    address1: nonempty(trimmed(string())),
    address2: optional(trimmed(string())),
    city: nonempty(trimmed(string())),
    state_or_province: nonempty(trimmed(string())),
    state_name: optional(trimmed(string())),
    country: nonempty(trimmed(string())),
    postal_code: nonempty(trimmed(string())),
    phone: optional(nonempty(phoneNumber())),
    email: optional(email()),
});

export const ShippingInfo = assign(
    AddressInfo,
    object({
        first_name: nonempty(trimmed(string())),
        last_name: nonempty(trimmed(string())),
        phone: nonempty(phoneNumber()), // TODO: Use regex do validate the phone
        email: nonempty(email()),
    }),
);

export const CreditCard = object({
    number: string(),
    name: string(),
    verification_value: string(),
    month: max(min(integerOrString(), 1), 12),
    year: min(integerOrString(), 2023),
});

export const CreditCardInfo = object({
    credit_card: CreditCard,
});

export const PaymentInfo = object({
    payment_type: enums(['one_time_credit_card', 'saved_credit_card']),
    different_billing_info: defaulted(boolean(), () => false),
    credit_card_info: CreditCardInfo,
});

export const BaseImageObject = object({
    url: uri(),
    alt: optional(string()),
    type: defaulted(enums(['preview', 'small', 'medium', 'large', 'default', 'video']), () => 'default'),
    aspect_ratio: optional(number()),
    width: optional(integer()),
    height: optional(integer()),
});

export const ImageObject = assign(
    BaseImageObject,
    object({
        position: optional(integer()),
        srcset: optional(array(BaseImageObject)),
    }),
);

export const VariantOptionValue = object({
    display_name: string(),
    value: string(),
    swatch: optional(
        object({
            url: optional(string()),
            rgb: optional(string()),
        }),
    ),
    available: optional(boolean()),
    images: optional(array(ImageObject)),
});

export const VariantOptionValues = object({
    option_values: array(VariantOptionValue),
    display_name: string(),
    property_accessor: string(),
    position: integer(),
});

export const Reviews = object({
    total_reviews: integer(),
    average_rating: number(),
    review_list_url: optional(string()),
    review_list: optional(
        array(
            object({
                reviewer_name: optional(string()),
                review_date: optional(isoDate()),
                rating: optional(integer()),
                review_title: optional(string()),
                review_text: optional(string()),
                verified_purchase: optional(boolean()),
                helpful_votes: optional(integer()),
            }),
        ),
    ),
    rating_list: optional(
        array(
            object({
                rating: integer(),
                count: integer(),
                percentage: number(),
            }),
        ),
    ),
});

export const ProductVariant = object({
    handle: string(),
    display_name: string(),
    description: optional(string()),
    title: string(),
    sku: string(),
    available: boolean(),
    variant_attributes: optional(array(object({ key: string(), value: string() }))),
    highlights: optional(array(string())),
    price: object({
        number: integer(),
        value: number(),
        currency: string(),
        symbol: optional(string()),
    }),
    msrp: object({
        number: integer(),
        value: number(),
        currency: string(),
        symbol: optional(string()),
    }),
    variant_option_list: array(string()),
    add_to_cart_ref: object(),
    option1: optional(string()),
    option2: optional(string()),
    option3: optional(string()),
    option4: optional(string()),
    option5: optional(string()),
    option6: optional(string()),
    option7: optional(string()),
    option8: optional(string()),
    option9: optional(string()),
    option10: optional(string()),
    images: optional(array(ImageObject)),
    requires_shipping: optional(boolean()),
    taxable: optional(boolean()),
    weight: optional(number()),
    weight_unit: optional(string()),
    modified_at: optional(isoDate()),
});

export const ProductProperties = object({
    vendor: optional(string()),
    product_family: optional(string()),
});

export const UiHints = object({
    no_variants: optional(boolean()),
    no_options: optional(boolean()),
});

export const ProductDetails = object({
    base_sku: string(),
    title: string(),
    handle: string(),
    description: optional(string()),
    short_description: optional(string()),
    tags: optional(array(string())),
    product_type: optional(string()),
    pdp_url: optional(string()),
    images: optional(array(ImageObject)),
    variant_option_values: array(VariantOptionValues),
    variants: array(ProductVariant),
    properties: optional(ProductProperties),
    reviews: optional(Reviews),
    product_attributes: optional(object()),
    ui_hints: optional(UiHints),
    domain: optional(string()),
    domain_name: optional(string()),
});

export const LineItemId = uuid();
export const PlatformLineItemId = string();

export const DiscountDetails = object({
    code: string(),
    description: string(),
});

// V2 API Schema definitions
// First define the schemas that don't depend on others

export const TimeSchema = object({
    utc: isoDate(), // Use isoDate validation for proper time format
    local: string(),
    local_timezone: string(),
    display: optional(string()),
});

export const DistanceSchema = object({
    value: number(),
    unit: enums(['miles', 'kilometers']),
    formatted: string(),
});

export const OperatingHoursSchema = object({
    day: string(),
    open_time: string(),
    close_time: string(),
    is_closed: optional(boolean()),
});

export const CurrencySchema = object({
    code: string(),
    symbol: optional(string()),
});

// Then define schemas that depend on the basic ones

export const TimeSlotSchema = object({
    slot_id: optional(string()),
    start_time: TimeSchema,
    end_time: TimeSchema,
    description: optional(string()),
    price: optional(Amount),
});

export const DeliveryOptionSchema = object({
    date: string(),
    time_slots: array(TimeSlotSchema),
});

export const PickupOptionSchema = object({
    id: string(),
    description: string(),
    price: optional(Amount),
});

export const FulfillmentTypeSchema = object({
    id: enums([ShipmentFulfillmentType.SHIP_TO_ADDRESS, ShipmentFulfillmentType.SCHEDULED_DELIVERY, ShipmentFulfillmentType.PICKUP_IN_STORE]),
    name: string(),
    description: string(),
});

export const ShippingMethod = object({
    sku: string(),
    price: Amount,
    description: string(),
    estimated_delivery: optional(string()),
});

export const ShippingMethodCollection = array(ShippingMethod);

export const ShippingMethodV2 = refine(
    object({
        id: string(),
        hide_price: optional(boolean()),
        /**
         * price is optional - required when hide_price is false/undefined, can be present when hide_price is true
         */
        price: optional(Amount),
        message: optional(string()),
        description: string(),
        estimated_delivery: optional(string()),
    }),
    'ShippingMethodV2',
    (value) => {
        // Price is always optional for backward compatibility, but required when hide_price is false/undefined
        if ((value.hide_price === undefined || value.hide_price === false) && value.price === undefined) {
            return 'Price is required when hide_price is not true';
        }
        return true;
    },
);

export const ShippingMethodCollectionV2 = array(ShippingMethodV2);

export const ShippingMethodLineItem = assign(
    ShippingMethod,
    object({
        line_item_id: optional(LineItemId),
        applicable_line_items: optional(array(LineItemId)),
        platform_line_item_id: optional(PlatformLineItemId),
    }),
);

export const PickupLocationSchema = object({
    location_id: string(),
    name: string(),
    address: AddressInfo,
    phone: optional(phoneNumber()),
    operating_hours: optional(array(OperatingHoursSchema)),
    distance: optional(DistanceSchema),
    pickup_options: array(
        object({
            date: string(),
            time_slots: array(TimeSlotSchema),
        }),
    ),
});

export const AvailableDateSchema = object({
    date: string(),
    description: optional(string()),
    time_slots: optional(array(TimeSlotSchema)),
});

// Define schemas that depend on all the above

export const DeliveryAvailabilitySchema = object({
    shipment_id: uuid(),
    fulfillment_type: FulfillmentTypeSchema,
    available_dates: array(AvailableDateSchema),
});

export const ScheduledDeliveryAvailabilitySchema = object({
    available_dates: array(AvailableDateSchema),
    fulfillment_type: FulfillmentTypeSchema,
    delivery_windows: optional(
        array(
            object({
                window_id: string(),
                name: string(),
                description: string(),
                price: Amount,
                date_range: object({
                    start_date: string(),
                    end_date: string(),
                }),
            }),
        ),
    ),
});

export const PickupAvailabilitySchema = object({
    shipment_id: uuid(),
    fulfillment_type: FulfillmentTypeSchema,
    pickup_locations: array(PickupLocationSchema),
    pickup_options: optional(array(PickupOptionSchema)),
});

export const ShipmentAvailabilitySchema = union([DeliveryAvailabilitySchema, ScheduledDeliveryAvailabilitySchema, PickupAvailabilitySchema]);

export const LineItem = object({
    line_item_id: LineItemId,
    description: optional(string()),
    universal_product_id: optional(string()),
    sku: string(),
    base_sku: optional(string()),
    variant_handles: optional(array(string())),
    variant_description: optional(string()),
    quantity: integer(),
    parent_line_item_id: optional(uuid()),
    extended_attributes: optional(object()),
    fixed_quantity: optional(boolean()),
    recurring: optional(enums(['monthly', 'quaterly', 'yearly'])),
    price: Amount,
    msrp: Amount,
    line_price: Amount,
    discount: optional(Amount),
    line_discount: optional(Amount),
    requires_shipping: defaulted(boolean(), () => true),
    requires_scheduled_delivery: optional(boolean()),
    taxable: optional(boolean()),
    discounts: optional(array(DiscountDetails)),
    image: ImageObject,
    line_item_tax: optional(Amount),
    platform_line_item_id: optional(PlatformLineItemId),
    properties: optional(object()),
});

export const ShipmentSchema = object({
    shipment_id: uuid(),
    platform_shipment_id: optional(string()),
    fulfillment_type: FulfillmentTypeSchema,
    fulfillment_type_options: optional(array(FulfillmentTypeSchema)),
    line_item_ids: array(string()),
    shipping_method_options: optional(array(ShippingMethodV2)),
    shipping_method: optional(ShippingMethodV2),
    selected_location: optional(PickupLocationSchema),
    selected_date: optional(string()),
    selected_time_slot: optional(TimeSlotSchema),
    pickup_option: optional(PickupOptionSchema),
    notes: optional(string()),
});

const CreditCardSummary = object({
    payment_type: string('CreditCard'),
    last_four: string(),
    month: max(min(integerOrString(), 1), 12),
    year: min(integerOrString(), 2022),
    card_type: optional(string()),
});

const PayPalSummary = object({
    payment_type: string('PayPal'),
    attributes: object({
        paypal_token: string(),
        url: optional(uri()),
        sandbox: defaulted(boolean(), () => false),
        requires_review: optional(boolean()),
        payer_id: optional(string()),
    }),
});

const ClickToPaySummary = object({
    payment_type: string('ClickToPay'),
    card_art: optional(string()),
});

// TODO: Tech debt: We need to call the schema validation by the same way
//                  for input and output -> This schema may fail in dev due to input validation
export const PaymentSummary = union([CreditCardSummary, PayPalSummary, ClickToPaySummary]);

export const ClientInfo = object({
    client_ip: string(),
    ua: string(),
});

export const PaymentMethodOptions = object({
    type: string(),
    pan: optional(string()),
    wallet: string(),
    art: optional(string()),
    last_four: optional(string()),
    month: optional(max(min(integerOrString(), 1), 12)),
    year: optional(min(integerOrString(), 2023)),
    card_type: optional(string()),
    billing_info: optional(AddressInfo),
});

export const otpEnum = enums(['email', 'phone']);

export const SessionInfo = object({
    requires_login: optional(boolean()),
    is_email_registered: optional(boolean()),
    is_logged_in: optional(boolean()),
    cookies: optional(array(string())),
    accepts_membership: optional(array(string())),
    accepts_otp: optional(array(otpEnum)),
});

export const DiscountsBreakdown = object({
    label: string(),
    discount: Amount,
});

export const Product = object({
    loc: string(),
    image: optional(ImageObject),
    handle: string(),
    title: string(),
    pdp_url: optional(string()),
});

export const ProductCollection = array(Product);

// Cart notice schema for displaying refresh-related notifications
export const CartNotice = object({
    code: enums([
        CartNoticeCode.ITEM_NOT_SHIPPABLE,
        CartNoticeCode.ITEM_OUT_OF_STOCK,
        CartNoticeCode.PROMO_EXPIRED,
        CartNoticeCode.PROMO_NOT_APPLICABLE,
        CartNoticeCode.SHIPPING_NOT_AVAILABLE,
        CartNoticeCode.PRICE_INCREASED,
        CartNoticeCode.PRICE_DECREASED,
    ]),
    severity: enums([CartNoticeSeverity.WARNING, CartNoticeSeverity.INFO, CartNoticeSeverity.ERROR]),
    item_id: optional(string()),
    details: optional(
        object({
            description: optional(string()),
            promo_code: optional(string()),
            old_value: optional(Amount),
            new_value: optional(Amount),
            reason: optional(string()),
        }),
    ),
});

// This is the common schema shopping cart that we have
export const ShoppingCart = object({
    display_name: optional(string()),
    cart_status: optional(enums(Object.values(CartStatus))),
    platform_id: string(),
    shop_id: string(),
    cart_id: uuid(),
    shop_properties: optional(
        object({
            paypal: optional(
                object({
                    payment_enabled: optional(boolean()),
                    requires_review: optional(boolean()),
                    clientId: optional(string()),
                    merchantId: optional(string()),
                    express_enabled: optional(boolean()),
                    sandbox: optional(boolean()),
                    integration_version: optional(string()),
                    intent: optional(string()),
                }),
            ),
            place_order_vault: optional(boolean()),
            clear_promo_code_not_allowed: optional(boolean()),
            optional_fields: optional(
                object({
                    shipping_phone: optional(boolean()),
                }),
            ),
        }),
    ),
    line_items: array(LineItem),
    is_tax_included_in_price: optional(boolean()),
    sub_total: optional(Amount),
    cart_discount: optional(Amount),
    store_credit: optional(Amount),
    available_store_credit: optional(Amount),
    reward_points: optional(Amount),
    available_reward_points: optional(Amount),
    session: optional(SessionInfo),
    shipping_total: optional(Amount),
    tax: optional(Amount),
    total: Amount,
    shipping_method_options: optional(ShippingMethodCollection),
    shipping_method: optional(ShippingMethodLineItem),
    additional_shipping_methods: optional(array(ShippingMethod)),
    coupons: optional(array(string())),
    platform_order_number: optional(string()),
    cart_discount_breakdown: optional(array(DiscountsBreakdown)),
    shipping_info: optional(ShippingInfo),
    shipping_info_options: optional(array(ShippingInfo)),
    validation_errors: optional(object()),
    submitted_at: optional(isoDate()),
    payment_handle: optional(string()),
    payment_method: optional(PaymentSummary),
    payment_summary: optional(PaymentSummary),
    client_info: optional(ClientInfo),
    app_id: optional(string()),
    properties: optional(object()),
    payment_url: optional(string()),
    urls: object({
        thank_you_page: optional(uri()),
        order_status_page: optional(uri()),
    }),
    payment_method_options: optional(array(PaymentMethodOptions)),
    notice: optional(array(string())),
    billing_info: optional(AddressInfo),
    attribution: optional(object()),
    custom_properties: optional(object()),
});

export const ProductDetailsCollection = array(ProductDetails);

export const AddonDisplaySchema = object({
    name: string(),
    description: optional(string()),
    long_description: optional(string()),
    image_url: optional(uri()),
    links: optional(array(string())),
});

export const AddonConstraintsSchema = object({
    exclusive_group_id: optional(string()),
    requires_addon_ids: optional(array(string())),
});

export const AddonOfferSchema = object({
    addon_id: string(),
    platform_addon_id: optional(string()),
    display: AddonDisplaySchema,
    scope: enums([AddonScope.ITEM, AddonScope.GROUP, AddonScope.CART, AddonScope.INHERIT]),
    coverage_mode: enums([AddonCoverageMode.PER_ITEM, AddonCoverageMode.PREDEFINED_GROUP, AddonCoverageMode.FREE_GROUPING]),
    hide_price: optional(boolean()),
    eligible_line_item_ids: optional(array(string())),
    price: Amount,
    // Enhanced pricing support for per-item offers
    line_item_pricing: optional(object()), // Keyed by line_item_id -> { hide_price: optional(boolean()), price: Amount }
    constraints: optional(AddonConstraintsSchema),
    child_offers: optional(
        array(
            object({
                addon_id: string(),
                platform_addon_id: optional(string()),
                display: AddonDisplaySchema,
                scope: enums([AddonScope.ITEM, AddonScope.GROUP, AddonScope.CART, AddonScope.INHERIT]),
                coverage_mode: enums([AddonCoverageMode.PER_ITEM, AddonCoverageMode.PREDEFINED_GROUP, AddonCoverageMode.FREE_GROUPING]),
                hide_price: optional(boolean()),
                eligible_line_item_ids: optional(array(string())),
                price: Amount,
                // Enhanced pricing support for per-item offers
                line_item_pricing: optional(object()), // Keyed by line_item_id -> { hide_price: optional(boolean()), price: Amount }
                constraints: optional(AddonConstraintsSchema),
            }),
        ),
    ),
});

export const AddonSelectionSchema = object({
    addon_id: string(),
    selected_line_item_ids: optional(array(string())),
    selected_child_ids: optional(array(string())),
    hide_price: optional(boolean()),
    // Enhanced pricing support (calculated server-side, not required in API input)
    price: optional(Amount),
    line_item_pricing: optional(object()), // Keyed by line_item_id -> { hide_price: optional(boolean()), price: Amount }
    metadata: optional(object()),
});

export const AddonsContainerSchema = object({
    offers: array(AddonOfferSchema),
    selections: array(AddonSelectionSchema),
});

export const AddonsContainerSchemaValidated = refine(AddonsContainerSchema, 'OffersAndSelectionsMatch', (value) => {
    if (isEmpty(value)) return true;
    const { offers, selections } = value;
    if (!offers?.length || !selections?.length) return true;

    const errors = [];
    const fieldsPairs = [
        ['eligible_line_item_ids', 'selected_line_item_ids'],
        ['child_offers', 'selected_child_ids'],
        ['line_item_pricing', 'line_item_pricing'],
    ];
    for (const offer of offers) {
        const selection = selections.find((s) => s.addon_id === offer.addon_id);
        if (!selection) continue;
        for (const [offerField, selectionField] of fieldsPairs) {
            if (!isEmpty(offer[offerField]) && isEmpty(selection[selectionField])) {
                errors.push(`Selection "${selection.addon_id}" is missing "${selectionField}" that offer has as "${offerField}".`);
            }
        }
    }
    if (errors.length > 0) {
        return errors.join('\n');
    }
    return true;
});

// V2 Shopping Cart with multi-shipment support
export const ShoppingCartV2 = assign(
    ShoppingCart, // Inherit the basic fields from V1 ShoppingCart
    object({
        shipping_method_options: optional(ShippingMethodCollectionV2),
        shipping_method: optional(ShippingMethodV2),
        shipments: optional(array(ShipmentSchema)),
        addons: optional(AddonsContainerSchemaValidated),
        addon_total: optional(Amount),
        tax_total: optional(Amount),
        notices: optional(array(CartNotice)),
        schema_version: string('2.0'),
    }),
);
