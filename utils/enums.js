export const ShipmentFulfillmentType = {
    SCHEDULED_DELIVERY: 'SCHEDULED_DELIVERY',
    PICKUP_IN_STORE: 'PICKUP_IN_STORE',
    SHIP_TO_ADDRESS: 'SHIP_TO_ADDRESS',
};

export const AddonScope = {
    ITEM: 'ITEM',
    GROUP: 'GROUP',
    CART: 'CART',
    INHERIT: 'INHERIT',
};

export const AddonCoverageMode = {
    PER_ITEM: 'PER_ITEM',
    PREDEFINED_GROUP: 'PREDEFINED_GROUP',
    FREE_GROUPING: 'FREE_GROUPING',
};

export const ConsentsUiSlot = {
    UNDER_EMAIL_INPUT: 'UNDER_EMAIL_INPUT',
    ABOVE_PLACE_ORDER_BUTTON: 'ABOVE_PLACE_ORDER_BUTTON',
};

export const ConsentsType = {
    MARKETING: 'MARKETING',
    TERMS_AND_CONDITIONS: 'TERMS_AND_CONDITIONS',
    PRIVACY_POLICY: 'PRIVACY_POLICY',
    OTHER: 'OTHER',
};

export const CartNoticeType = {
    ITEM_UNAVAILABLE: 'item_unavailable',
    PRICE_CHANGE: 'price_change',
    PROMO_INVALID: 'promo_invalid',
    SHIPPING_UNAVAILABLE: 'shipping_unavailable',
};

export const CartNoticeSeverity = {
    WARNING: 'warning',
    INFO: 'info',
    ERROR: 'error',
};

export const CartStatus = {
    ACTIVE: 'active',
    PENDING: 'pending',
    SUBMITTED: 'submitted',
    ITEM_NOT_SHIPPABLE: 'item_not_shippable',
    CHECKOUT_BLOCKED: 'checkout_blocked',
};

export const CartNoticeCode = {
    ITEM_NOT_SHIPPABLE: 'ITEM_NOT_SHIPPABLE',
    ITEM_OUT_OF_STOCK: 'ITEM_OUT_OF_STOCK',
    PROMO_EXPIRED: 'PROMO_EXPIRED',
    PROMO_NOT_APPLICABLE: 'PROMO_NOT_APPLICABLE',
    SHIPPING_NOT_AVAILABLE: 'SHIPPING_NOT_AVAILABLE',
    PRICE_INCREASED: 'PRICE_INCREASED',
    PRICE_DECREASED: 'PRICE_DECREASED',
};
