export class FirmlyError {
    constructor(e) {
        Object.assign(this, e);
        Object.freeze(this);
    }

    extend(e) {
        return new FirmlyError({
            ...this,
            ...e,
        });
    }
}

export const ShopNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ShopNotFound',
    description: 'The shop is not setup in our system.',
});

export const ProductNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ProductNotFound',
    description: 'Product not found.',
});

export const ItemNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ItemNotFound',
    description: 'Item not found.',
});

export const NoLineItemError = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'NoLineItemError',
    description: 'Cart does not have any line item. Add an item at least and try again.',
});

export const StartCheckoutNeedsToBeCalled = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'StartCheckoutNeedsToBeCalled',
    description: 'startCheckout method needs to be called first.',
});

export const Unexpected = /* @__PURE__ */ new FirmlyError({
    code: 500,
    error: 'Unexpected',
    description: 'Unexpected server error.',
});

export const InvalidInputBody = /* @__PURE__ */ new FirmlyError({
    code: 422,
    error: 'InvalidInputBody',
    description: 'The body is not processable',
});

export const CheckoutError = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'CheckoutError',
    description: 'Payment info or billing address invalid.',
});

export const InvalidPromoCode = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'InvalidPromoCode',
    description: 'Enter a valid discount code.',
});

export const PromoNotAvailable = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'PromoNotAvailable',
    description: 'This merchant does not allow promotions for this cart.',
});

export const MissingShippingInfo = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'MissingShippingInfo',
    description: 'Shipping info needs to be set.',
});

export const MissingShippingMethod = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'MissingShippingMethod',
    description: 'Shipping method needs to be set.',
});

export const InvalidShippingMethod = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'InvalidShippingMethod',
    description: 'Invalid shipping method.',
});

export const GatewayNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'GatewayNotFound',
    description: 'Invalid payment gateway.',
});

export const ShippingNotNeeded = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'ShippingNotNeeded',
    description: "You don't have any items that require shipping",
});

export const ShippingMethodUnavailable = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'ShippingMethodUnavailable',
    description: 'The precondition is not satisfied: Given shipping method is unavailable or not applicable to the current cart.',
});

export const PreconditionError = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'PreconditionError',
    description: 'A precondition was not completed.',
});

export const CountryNotSupported = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'CountryNotSupported',
    description: "We don't currently support this country/region. Enter a new address and try again.",
});

export const OperationNotSupported = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'OperationNotSupported',
    description: 'This operation is not supported for this store.',
});

export const InvalidState = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'InvalidState',
    description: 'This state is not valid for the given country.',
});

export const InvalidToken = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'InvalidToken',
    description: 'Jwt token is invalid.',
});

export const MissingAuthHeader = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'MissingAuthHeader',
    description: 'x-firmly-authorization header is missing or invalid.',
});

export const InvalidAPIToken = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'InvalidAPIToken',
    description: 'API token is invalid.',
});

export const InventoryError = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'InventoryError',
    description: 'Inventory has changed. Quantity should not exceed new maximum quantity.',
});

export const NotEnoughStockError = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'NotEnoughStockError',
    description: 'The amount of the required item it not available in stock.',
});

export const Unauthorized = /* @__PURE__ */ new FirmlyError({
    code: 401,
    error: 'Unauthorized',
    description: 'Caller is not authroized to make this call',
});

export const UnregisteredDevice = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'UnregisteredDevice',
    description: 'Device does not have an active registration in the system.',
});

export const InvalidDeviceIssuedJWT = /* @__PURE__ */ new FirmlyError({
    code: 401,
    error: 'InvalidDeviceIssuedJWT',
    description: 'Device issued JWT is invalid.  Either it has expired or the signature is incorrect.',
});

export const DatabaseError = /* @__PURE__ */ new FirmlyError({
    code: 500,
    error: 'DatabaseError',
    description: 'A data access error has ocurred.  If the error persists, please contact the admin.',
});

export const NotImplemented = /* @__PURE__ */ new FirmlyError({
    code: 501,
    error: 'NotImplemented',
    description: 'This action is not implemented. Please contact the admin.',
});

export const MultipleDiscountCodesNotSupported = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'MultipleDiscountCodesNotSupported',
    description: 'This store does not support multiple discount codes.',
});

export const UnprocessableEntity = /* @__PURE__ */ new FirmlyError({
    code: 422,
    error: 'UnprocessableEntity',
    description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
});

export const CartNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'CartNotFound',
    description: 'Cart was not found.',
});

export const DomainNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'DomainNotFound',
    description: 'This domain was not found in firmly servers.',
});

export const InvalidShippingInfo = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'InvalidShippingInfo',
    description: 'The shipping info provided is not valid.',
});

export const MissingEmailAddressOnCheckout = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'MissingEmailAddressOnCheckout',
    description: 'Missing email address during checkout phase.',
});

export const CheckoutBeginFailed = /* @__PURE__ */ new FirmlyError({
    code: 500,
    error: 'CheckoutBeginFailed',
    description: 'Checkout begin failed.',
});

export const PlaceOrderFailed = /* @__PURE__ */ new FirmlyError({
    code: 500,
    error: 'PlaceOrderFailed',
    description: 'Place order failed.',
});

export const SetBillingInfoFailed = /* @__PURE__ */ new FirmlyError({
    code: 500,
    error: 'SetBillingInfoFailed',
    description: 'Set billing info failed.',
});

export const SubmitPaymentFailed = /* @__PURE__ */ new FirmlyError({
    code: 500,
    error: 'SubmitPaymentFailed',
    description: 'Submit payment failed.',
});

export const InvalidKey = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'InvalidKey',
    description: 'The key used for encryption in this request does not exist or is no longer valid.',
});

export const BadRequest = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'BadRequest',
    description: 'Request Syntax is not correct.',
});

export const RouteNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'RouteNotFound',
    description: 'This route was not found in this server.',
});

export const CannotTransferSession = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'CannotTransferSession',
    description: 'Required information to perform session transfer is not available.',
});

export const CartAlreadyLoggedIn = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'CartAlreadyLoggedIn',
    description: 'This cart already belongs to a logged in customer.',
});

export const UserMustLogin = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'UserMustLogin',
    description: 'This merchant requires the user to be logged in at this step.',
});

export const LoginFailed = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'LoginFailed',
    description: 'An error happened during during login. Please, try to login again.',
});

export const TooManyRetries = /* @__PURE__ */ new FirmlyError({
    code: 429,
    error: 'TooManyRetries',
    description: 'Given request is not available. Retry changing the parameters or try again later.',
});

export const CannotCreateCart = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'CannotCreateCart',
    description: 'Could not create cart',
});

export const ErrorAllProductsNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'AllProductsNotFound',
    description: 'All Products not found.',
});

export const ErrorDomainNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'DomainNotFound',
    description: 'Domain not found.',
});

export const ErrorAllProductsNotImplemented = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'AllProductsNotImplemented',
    description: 'All Products not Implemented.',
});

export const ErrorProductNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ProductNotFound',
    description: 'Product not found.',
});

export const ErrorProductListNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ProductListNotFound',
    description: 'Product list not found.',
});

export const ErrorProductListNotImplemented = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ProductListNotImplemented',
    description: 'Product list not implemented.',
});

export const ErrorProductNotImplemented = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ProductNotImplemented',
    description: 'Product not Implemented.',
});

export const InvalidJWTToken = /* @__PURE__ */ new FirmlyError({
    code: 401,
    error: 'InvalidJWTToken',
    description: 'The JWT token is invalid.',
});

export const ErrorProductUrlNotImplemented = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'ProductUrlNotImplemented',
    description: 'ProductUrl not Implemented.',
});

export const ErrorInvalidUrl = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'InvalidUrl',
    description: 'Url not valid.',
});

export const ExceedMaxQtyCart = /* @__PURE__ */ new FirmlyError({
    code: 400,
    error: 'ExceedMaxQtyCart',
    description: 'The request exceeds the maximun qty allowed in shopping cart.',
});
