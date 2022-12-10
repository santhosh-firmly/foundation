const Errors = {
    ShopNotFound: {
        code: 404,
        error: 'ShopNotFound',
        description: 'The shop is not setup in our system.',
    },
    ProductNotFound: {
        code: 404,
        error: 'ProductNotFound',
        description: 'Product not found.',
    },
    ItemNotFound: {
        code: 404,
        error: 'ItemNotFound',
        description: 'Item not found.',
    },
    NoLineItemError: {
        code: 412,
        error: 'NoLineItemError',
        description: 'Cart does not have any line item. Add an item at least and try again.',
    },
    StartCheckoutNeedsToBeCalled: {
        code: 412,
        error: 'StartCheckoutNeedsToBeCalled',
        description: 'startCheckout method needs to be called first.',
    },
    Unexpected: {
        code: 500,
        error: 'Unexpected',
        description: 'Unexpected server error',
    },
    CheckoutError: {
        code: 412,
        error: 'CheckoutError',
        description: 'Payment info or billing address invalid.',
    },
    InvalidPromoCode: {
        code: 409,
        error: 'InvalidPromoCode',
        description: 'Enter a valid discount code',
    },
    PromoNotAvailable: {
        code: 409,
        error: 'PromoNotAvailable',
        description: 'This merchant does not allow promotions for this cart.',
    },
    MissingShippingInfo: {
        code: 412,
        error: 'MissingShippingInfo',
        description: 'Shipping info needs to be set',
    },
    MissingShippingMethod: {
        code: 412,
        error: 'MissingShippingMethod',
        description: 'Shipping method needs to be set',
    },
    InvalidShippingMethod: {
        code: 400,
        error: 'InvalidShippingMethod',
        description: 'Invalid shipping method',
    },
    ShippingMethodUnavailable: {
        code: 412,
        error: 'ShippingMethodUnavailable',
        description: 'The precondition is not satisfied: Given shipping method is unavailable or not applicable to the current cart.',
    },
    CountryNotSupported: {
        code: 412,
        error: 'CountryNotSupported',
        description: "We don't currently support this country/region. Enter a new address and try again.",
    },
    InvalidState: {
        code: 400,
        error: 'InvalidState',
        description: 'This state is not valid for the given country.',
    },
    InvalidToken: {
        code: 400,
        error: 'InvalidToken',
        description: 'Jwt token is invalid',
    },
    InventoryError: {
        code: 409,
        error: 'InventoryError',
        description: 'Inventory has changed. Quantity should not exceed new maximum quantity',
    },
    NotEnoughStockError: {
        code: 409,
        error: 'NotEnoughStockError',
        description: 'The amount of the required item it not available in stock.',
    },
    Unauthorized: {
        code: 401,
        error: 'Unauthorized',
        description: 'Caller is not authroized to make this call',
    },
    UnregisteredDevice: {
        code: 404,
        error: 'UnregisteredDevice',
        description: 'Device does not have an active registration in the system.',
    },
    InvalidDeviceIssuedJWT: {
        code: 401,
        error: 'InvalidDeviceIssuedJWT',
        description: 'Device issued JWT is invalid.  Either it has expired or the signature is incorrect.',
    },
    DatabaseError: {
        code: 500,
        error: 'DatabaseError',
        description: 'A data access error has ocurred.  If the error persists, please contact the admin',
    },
    NotImplemented: {
        code: 501,
        error: 'NotImplemented',
        description: 'This action is not implemented. Please contact the admin.',
    },
    MultipleDiscountCodesNotSupported: {
        code: 409,
        error: 'MultipleDiscountCodesNotSupported',
        description: 'This store does not support multiple discount codes.',
    },
    UnprocessableEntity: {
        code: 422,
        error: 'UnprocessableEntity',
        description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
    },
    CartNotFound: {
        code: 404,
        error: 'CartNotFound',
        description: 'Cart was not found.',
    },
    InvalidShippingInfo: {
        code: 400,
        error: 'InvalidShippingInfo',
        description: 'The shipping info provided is not valid.',
    },
    MissingEmailAddressOnCheckout: {
        code: 412,
        error: 'MissingEmailAddressOnCheckout',
        description: 'Missing email address during checkout phase.',
    },
    CheckoutBeginFailed: {
        code: 500,
        error: 'CheckoutBeginFailed',
        description: 'Checkout begin failed.',
    },
    PlaceOrderFailed: {
        code: 500,
        error: 'PlaceOrderFailed',
        description: 'Place order failed.',
    },
    SetBillingInfoFailed: {
        code: 500,
        error: 'SetBillingInfoFailed',
        description: 'Set billing info failed.',
    },
    SubmitPaymentFailed: {
        code: 500,
        error: 'SubmitPaymentFailed',
        description: 'Submit payment failed.',
    },
    InvalidKey: {
        code: 409,
        error: 'InvalidKey',
        description: 'The key used for encryption in this request does not exist or is no longer valid.',
    },
    BadRequest: {
        code: 400,
        error: 'BadRequest',
        description: 'Request Syntax is not correct.',
    },
};

export default Errors;
