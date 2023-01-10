export const ShopNotFound = {
    code: 404,
    error: 'ShopNotFound',
    description: 'The shop is not setup in our system.',
};

export const ProductNotFound = {
    code: 404,
    error: 'ProductNotFound',
    description: 'Product not found.',
};

export const ItemNotFound = {
    code: 404,
    error: 'ItemNotFound',
    description: 'Item not found.',
};

export const NoLineItemError = {
    code: 412,
    error: 'NoLineItemError',
    description: 'Cart does not have any line item. Add an item at least and try again.',
};

export const StartCheckoutNeedsToBeCalled = {
    code: 412,
    error: 'StartCheckoutNeedsToBeCalled',
    description: 'startCheckout method needs to be called first.',
};

export const Unexpected = {
    code: 500,
    error: 'Unexpected',
    description: 'Unexpected server error.',
};

export const CheckoutError = {
    code: 412,
    error: 'CheckoutError',
    description: 'Payment info or billing address invalid.',
};

export const InvalidPromoCode = {
    code: 409,
    error: 'InvalidPromoCode',
    description: 'Enter a valid discount code.',
};

export const PromoNotAvailable = {
    code: 409,
    error: 'PromoNotAvailable',
    description: 'This merchant does not allow promotions for this cart.',
};

export const MissingShippingInfo = {
    code: 412,
    error: 'MissingShippingInfo',
    description: 'Shipping info needs to be set.',
};

export const MissingShippingMethod = {
    code: 412,
    error: 'MissingShippingMethod',
    description: 'Shipping method needs to be set.',
};

export const InvalidShippingMethod = {
    code: 400,
    error: 'InvalidShippingMethod',
    description: 'Invalid shipping method.',
};

export const ShippingMethodUnavailable = {
    code: 412,
    error: 'ShippingMethodUnavailable',
    description: 'The precondition is not satisfied: Given shipping method is unavailable or not applicable to the current cart.',
};

export const CountryNotSupported = {
    code: 412,
    error: 'CountryNotSupported',
    description: "We don't currently support this country/region. Enter a new address and try again.",
};

export const OperationNotSupported = {
    code: 412,
    error: 'OperationNotSupported',
    description: 'This operation is not supported for this store.',
};

export const InvalidState = {
    code: 400,
    error: 'InvalidState',
    description: 'This state is not valid for the given country.',
};

export const InvalidToken = {
    code: 400,
    error: 'InvalidToken',
    description: 'Jwt token is invalid.',
};

export const InvalidAPIToken = {
    code: 400,
    error: 'InvalidAPIToken',
    description: 'API token is invalid.',
};

export const InventoryError = {
    code: 409,
    error: 'InventoryError',
    description: 'Inventory has changed. Quantity should not exceed new maximum quantity.',
};

export const NotEnoughStockError = {
    code: 409,
    error: 'NotEnoughStockError',
    description: 'The amount of the required item it not available in stock.',
};

export const Unauthorized = {
    code: 401,
    error: 'Unauthorized',
    description: 'Caller is not authroized to make this call',
};

export const UnregisteredDevice = {
    code: 404,
    error: 'UnregisteredDevice',
    description: 'Device does not have an active registration in the system.',
};

export const InvalidDeviceIssuedJWT = {
    code: 401,
    error: 'InvalidDeviceIssuedJWT',
    description: 'Device issued JWT is invalid.  Either it has expired or the signature is incorrect.',
};

export const DatabaseError = {
    code: 500,
    error: 'DatabaseError',
    description: 'A data access error has ocurred.  If the error persists, please contact the admin.',
};

export const NotImplemented = {
    code: 501,
    error: 'NotImplemented',
    description: 'This action is not implemented. Please contact the admin.',
};

export const MultipleDiscountCodesNotSupported = {
    code: 409,
    error: 'MultipleDiscountCodesNotSupported',
    description: 'This store does not support multiple discount codes.',
};

export const UnprocessableEntity = {
    code: 422,
    error: 'UnprocessableEntity',
    description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
};

export const CartNotFound = {
    code: 404,
    error: 'CartNotFound',
    description: 'Cart was not found.',
};

export const DomainNotFound = {
    code: 404,
    error: 'DomainNotFound',
    description: 'This domain was not found in firmly servers.',
};

export const InvalidShippingInfo = {
    code: 400,
    error: 'InvalidShippingInfo',
    description: 'The shipping info provided is not valid.',
};

export const MissingEmailAddressOnCheckout = {
    code: 412,
    error: 'MissingEmailAddressOnCheckout',
    description: 'Missing email address during checkout phase.',
};

export const CheckoutBeginFailed = {
    code: 500,
    error: 'CheckoutBeginFailed',
    description: 'Checkout begin failed.',
};

export const PlaceOrderFailed = {
    code: 500,
    error: 'PlaceOrderFailed',
    description: 'Place order failed.',
};

export const SetBillingInfoFailed = {
    code: 500,
    error: 'SetBillingInfoFailed',
    description: 'Set billing info failed.',
};

export const SubmitPaymentFailed = {
    code: 500,
    error: 'SubmitPaymentFailed',
    description: 'Submit payment failed.',
};

export const InvalidKey = {
    code: 409,
    error: 'InvalidKey',
    description: 'The key used for encryption in this request does not exist or is no longer valid.',
};

export const BadRequest = {
    code: 400,
    error: 'BadRequest',
    description: 'Request Syntax is not correct.',
};

export const RouteNotFound = {
    code: 404,
    error: 'RouteNotFound',
    description: 'This route was not found in this server.',
};

export const CannotTransferSession = {
    code: 409,
    error: 'CannotTransferSession',
    description: 'Required information to perform session transfer is not available.',
};

export const CartAlreadyLoggedIn = {
    code: 409,
    error: 'CartAlreadyLoggedIn',
    description: 'This cart already belongs to a logged in customer.',
};

export const UserMustLogin = {
    code: 409,
    error: 'UserMustLogin',
    description: 'This merchant requires the user to be logged in at this step.',
};

export const TooManyRetries = {
    code: 429,
    error: 'TooManyRetries',
    description: 'Given request is not available. Retry changing the parameters or try again later.',
};
