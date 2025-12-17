import { filterObjectBy } from './utils/dash.js';

export class FirmlyError {
    constructor(e) {
        Object.assign(this, e);
    }

    isFirmlyError() {
        return true;
    }

    isFirmlyAlertableError() {
        return false;
    }

    extend(e) {
        const filteredError = filterObjectBy(e);
        return new this.constructor({
            ...this,
            ...filteredError,
        });
    }

    equals(e) {
        if (!e) {
            return false;
        }

        return this.code === e.code && this.error === e.error && this.description === e.description;
    }
}

export class FirmlyAlertableError extends FirmlyError {
    constructor(e) {
        super(e);
        // Define _isAlertable as non-enumerable so it doesn't appear in JSON responses
        if (this._isAlertable === undefined) {
            this._isAlertable = true;
            Object.defineProperty(this, '_isAlertable', {
                value: true,
                enumerable: false,
                writable: true,
                configurable: true,
            });
        }
    }
    // cspell:ignore alertable
    isFirmlyAlertableError() {
        return this._isAlertable !== false;
    }

    setNonAlertable() {
        // Return a new instance with _isAlertable set to false, without mutating the original
        const nonAlertableInstance = this.extend({});
        // Ensure _isAlertable is non-enumerable on the new instance
        nonAlertableInstance._isAlertable = false;
        Object.defineProperty(nonAlertableInstance, '_isAlertable', {
            value: false,
            enumerable: false,
            writable: true,
            configurable: true,
        });
        return nonAlertableInstance;
    }
}

export const ErrorMissingTaxSync = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'MissingTaxSync',
    description: 'The taxes are not synced yet. Please refresh the cart and try again.',
});

export const ErrorShopNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ShopNotFound',
    description: 'The shop is not setup in our system.',
});

export const ErrorProductNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ProductNotFound',
    description: 'Product not found.',
});

export const ErrorProductNotSupported = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'ProductNotSupported',
    description: 'Product not supported.',
});

export const ErrorItemNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ItemNotFound',
    description: 'Item not found.',
});

export const ErrorNoLineItem = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'NoLineItemError',
    description: 'Cart does not have any line item. Add an item at least and try again.',
});

export const ErrorUnexpected = /* @__PURE__ */ new FirmlyAlertableError({
    code: 500,
    error: 'Unexpected',
    description: 'Unexpected server error.',
});

export const ErrorInvalidInputBody = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'InvalidInputBody',
    description: 'The body is not processable',
});

export const ErrorCheckout = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'CheckoutError',
    description: 'Payment info or billing address invalid.',
});

export const ErrorInvalidPromoCode = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'InvalidPromoCode',
    description: 'Enter a valid discount code.',
});

export const ErrorPromoNotAvailable = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'PromoNotAvailable',
    description: 'This merchant does not allow promotions for this cart.',
});

export const ErrorMissingShippingInfo = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'MissingShippingInfo',
    description: 'Shipping info needs to be set.',
});

export const ErrorMissingShippingMethod = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'MissingShippingMethod',
    description: 'Shipping method needs to be set.',
});

export const ErrorInvalidShippingMethod = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidShippingMethod',
    description: 'Invalid shipping method.',
});

export const ErrorShipmentNotAvailable = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'ShipmentNotAvailable',
    description: 'Shipment is not available for the data provided, try using a different address or date.',
});

export const ErrorMissingAddonChildId = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'MissingAddonChildId',
    description: 'Hierarchical addon missing selected_child_ids',
});

export const ErrorCaptchaRequired = /* @__PURE__ */ new FirmlyAlertableError({
    code: 403,
    error: 'CaptchaRequired',
    description: 'Captcha required.',
});

export const ErrorGatewayNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'GatewayNotFound',
    description: 'Invalid payment gateway.',
});

export const ErrorShippingNotNeeded = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ShippingNotNeeded',
    description: "You don't have any items that require shipping",
});

export const ErrorPrecondition = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'PreconditionError',
    description: 'A precondition was not completed.',
});

export const ErrorCountryNotSupported = /* @__PURE__ */ new FirmlyError({
    code: 412,
    error: 'CountryNotSupported',
    description: "We don't currently support this country/region. Enter a new address and try again.",
});

export const ErrorOperationNotSupported = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'OperationNotSupported',
    description: 'This operation is not supported for this store.',
});

export const ErrorClearPromoCodeNotAllowed = /* @__PURE__ */ new FirmlyError({
    code: 409,
    error: 'ClearPromoCodeNotAllowed',
    description: 'Clear promo code is not allowed for this merchant.',
});

export const ErrorInvalidState = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidState',
    description: 'This state is not valid for the given country.',
});

export const ErrorInvalidToken = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidToken',
    description: 'Jwt token is invalid.',
});

export const ErrorMissingAuthHeader = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'MissingAuthHeader',
    description: 'x-firmly-authorization header is missing or invalid.',
});

export const ErrorMissingAppId = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ErrorMissingAppId',
    description: 'x-firmly-app-id header is missing or invalid.',
});

export const ErrorInvalidAppId = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ErrorInvalidAppId',
    description: 'App ID is invalid.',
});

export const ErrorInvalidAPIToken = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidAPIToken',
    description: 'API token is invalid.',
});

export const ErrorNotEnoughStock = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'NotEnoughStockError',
    description: 'The amount of the required item is not available in stock.',
});

export const ErrorUnauthorized = /* @__PURE__ */ new FirmlyAlertableError({
    code: 401,
    error: 'Unauthorized',
    description: 'Caller is not authorized to make this call',
});

export const ErrorUnregisteredDevice = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'UnregisteredDevice',
    description: 'Device does not have an active registration in the system.',
});

export const ErrorInvalidDeviceIssuedJWT = /* @__PURE__ */ new FirmlyAlertableError({
    code: 401,
    error: 'InvalidDeviceIssuedJWT',
    description: 'Device issued JWT is invalid.  Either it has expired or the signature is incorrect.',
});

export const ErrorNotImplemented = /* @__PURE__ */ new FirmlyAlertableError({
    code: 501,
    error: 'NotImplemented',
    description: 'This action is not implemented. Please contact the admin.',
});

export const ErrorMultipleDiscountCodesNotSupported = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'MultipleDiscountCodesNotSupported',
    description: 'This store does not support multiple discount codes.',
});

export const ErrorUnprocessableEntity = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'UnprocessableEntity',
    description: 'The given payload has unprocessable, invalid or non-existent data. Please check the data and try again.',
});

export const ErrorCartNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'CartNotFound',
    description: 'Cart was not found.',
});

export const ErrorDomainNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'DomainNotFound',
    description: 'This domain was not found in firmly servers.',
});

export const ErrorDynamoNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'DynamoNotFound',
    description: 'The provided Dynamo was not found.',
});

export const ErrorInvalidShippingInfo = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidShippingInfo',
    description: 'The shipping info provided is not valid.',
});

export const ErrorShippingAddressNotSupported = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'ShippingAddressNotSupported',
    description: 'The shipping address provided is not supported.',
});

export const ErrorInvalidPhoneNumber = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidPhoneNumber',
    description: 'The phone number provided is not valid.',
});

export const ErrorMissingEmailAddressOnCheckout = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'MissingEmailAddressOnCheckout',
    description: 'Missing email address during checkout phase.',
});

export const ErrorInvalidKey = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'InvalidKey',
    description: 'The key used for encryption in this request does not exist or is no longer valid.',
});

export const ErrorBadRequest = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'BadRequest',
    description: 'Request Syntax is not correct.',
});

export const ErrorRouteNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'RouteNotFound',
    description: 'This route was not found in this server.',
});

export const ErrorCannotTransferSession = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'CannotTransferSession',
    description: 'Required information to perform session transfer is not available.',
});

export const ErrorSessionTokenExpired = /* @__PURE__ */ new FirmlyAlertableError({
    code: 401,
    error: 'SessionTokenExpired',
    description: 'Your session expired. Please, refresh your cart and try again',
});

export const ErrorMissingRequiredCookie = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'MissingRequiredCookie',
    description: 'Required cookie is missing to perform session transfer.',
});

export const ErrorMissingRequiredHandle = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'MissingRequiredHandle',
    description: 'Required handle is missing to perform session transfer.',
});

export const ErrorCartAlreadyLoggedIn = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'CartAlreadyLoggedIn',
    description: 'This cart already belongs to a logged in customer.',
});

export const ErrorUserMustLogin = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'UserMustLogin',
    description: 'This merchant requires the user to be logged in at this step.',
});

export const ErrorLoginFailed = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'LoginFailed',
    description: 'An error happened during during login. Please, try to login again.',
});

export const ErrorCannotCreateCart = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'CannotCreateCart',
    description: 'Could not create cart',
});

export const ErrorAllProductsNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'AllProductsNotFound',
    description: 'All Products not found.',
});

export const ErrorAllProductsNotImplemented = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'AllProductsNotImplemented',
    description: 'All Products not Implemented.',
});

export const ErrorProductListNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ProductListNotFound',
    description: 'Product list not found.',
});

export const ErrorProductListNotImplemented = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ProductListNotImplemented',
    description: 'Product list not implemented.',
});

export const ErrorProductNotImplemented = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ProductNotImplemented',
    description: 'Product not Implemented.',
});

export const ErrorInvalidJWTToken = /* @__PURE__ */ new FirmlyError({
    code: 401,
    error: 'InvalidJWTToken',
    description: 'The JWT token is invalid.',
});

export const ErrorProductUrlNotImplemented = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ProductUrlNotImplemented',
    description: 'ProductUrl not Implemented.',
});

export const ErrorInvalidUrl = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidUrl',
    description: 'Url not valid.',
});

export const ErrorExceedMaxQtyCart = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ExceedMaxQtyCart',
    description: 'The request exceeds the maximun qty allowed in shopping cart.',
});

export const ErrorMissingEmail = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'MissingEmail',
    description: 'Missing email address.',
});

export const ErrorCreditCardInsufficientFunds = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInsufficientFunds',
    description: 'Insufficient funds',
});

export const ErrorCreditCardDeclined = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardDeclined',
    description: 'Credit card declined',
});

export const ErrorCreditCardInvalidNumber = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInvalidNumber',
    description: 'Credit card number is invalid',
});

export const ErrorCreditCardInvalidExpiry = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInvalidExpiry',
    description: 'Credit card expiry date is invalid',
});

export const ErrorCreditCardInvalidExpiryMonth = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInvalidExpiryMonth',
    description: 'Credit card expiry month is invalid',
});

export const ErrorCreditCardInvalidExpiryYear = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInvalidExpiryYear',
    description: 'Credit card expiry Year is invalid',
});

export const ErrorCreditCardInvalidExpiryDate = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInvalidExpiryDate',
    description: 'Credit card expiry date is invalid',
});

export const ErrorCreditCardInvalidSecurityCode = /* @__PURE__ */ new FirmlyAlertableError({
    code: 422,
    error: 'CreditCardInvalidSecurityCode',
    description: 'Credit card security code is invalid',
});

export const ErrorStartExpressCheckout = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ErrorStartExpressCheckout',
    description: 'Could not start checkout.',
});

export const ErrorSubmitExpressCheckout = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ErrorSubmitExpressCheckout',
    description: 'Could not submit checkout.',
});

export const ErrorNotMapped = /* @__PURE__ */ new FirmlyAlertableError({
    code: 500,
    error: 'ErrorNotMapped',
    description: '',
});

export const ErrorPaymentMethodNotAvailable = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'PaymentMethodNotAvailable',
    description: 'The payment method is not available. Please, choose a diferent one or try again later.',
});

export const ErrorForbidden = /* @__PURE__ */ new FirmlyAlertableError({
    code: 403,
    error: 'Forbidden',
    description: 'The requested resource is forbidden.',
});

export const ErrorServiceUnavailable = /* @__PURE__ */ new FirmlyAlertableError({
    code: 503,
    error: 'ErrorServiceUnavailable',
    description: 'Service temporarily unavailable. Please try again later.',
});

export const ErrorStoreUnavailable = /* @__PURE__ */ new FirmlyAlertableError({
    code: 503,
    error: 'StoreUnavailable',
    description: 'Store temporarily unavailable. Please try again later.',
});

export const ErrorPleaseTryAgainLater = /* @__PURE__ */ new FirmlyAlertableError({
    code: 409,
    error: 'PleaseTryAgainLater',
    description: 'Please, try again later.',
});

// This error is used only internally, never it is returned to the user
export const ErrorNotExpectedForRoute = /* @__PURE__ */ new FirmlyAlertableError({
    code: 500,
    error: 'ErrorNotExpectedForRoute',
    description: 'This is an internal error. We use it when a route returned an error that was not expected for it.',
});

export const ErrorCreditCardNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'CreditCardNotFound',
    description: 'Credit Card was not found using these parameters.',
});

export const ErrorPartnerNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'PartnerNotFound',
    description: `Partner could not be found`,
});

export const deviceAuthErrors = [ErrorMissingAuthHeader, ErrorInvalidJWTToken, ErrorInvalidToken, ErrorPartnerNotFound];
export const appAuthErrors = [ErrorForbidden, ErrorInvalidAPIToken, ErrorPartnerNotFound];

export const ErrorWalletProviderNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'WalletProviderNotFound',
    description: `The wallet provider does not exist`,
});

export const ErrorInvalidOtp = /* @__PURE__ */ new FirmlyAlertableError({
    code: 401,
    error: 'InvalidOtp',
    description: 'The OTP is invalid.',
});

export const ErrorWalletNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'WalletNotFound',
    description: 'This email or phone number does not have a wallet from this provider.',
});

export const ErrorInvalidOTPType = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'InvalidOTPType',
    description: 'The OTP type provided is either missing or invalid.',
});

export const ErrorUserNotFound = /* @__PURE__ */ new FirmlyError({
    code: 404,
    error: 'UserNotFound',
    description: 'User not found',
});

export const ErrorInvalidEmail = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'ErrorInvalidEmail',
    description: 'Email provided is invalid',
});

export const ErrorInvalidRedirectUrl = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidRedirectUrl',
    description: 'The redirect URL is not valid.',
});

export const ErrorMissingRequiredParameters = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'MissingRequiredParameters',
    description: 'Some request parameters are missing.',
});

export const ErrorMerchantNotSupported = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'MerchantNotSupported',
    description: 'This merchant is not supported.',
});

// V2 API specific errors

export const ErrorShipmentNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'ShipmentNotFound',
    description: 'The specified shipment was not found in the cart.',
});

export const ErrorInvalidFulfillmentType = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidFulfillmentType',
    description: 'The specified fulfillment type is not valid or not supported.',
});

export const ErrorLocationNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'LocationNotFound',
    description: 'The specified location was not found.',
});

export const ErrorInvalidAddon = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidAddon',
    description: 'The specified addon is not valid for this cart.',
});

export const ErrorAddonNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'AddonNotFound',
    description: 'The specified addon was not found in the cart.',
});

export const ErrorInvalidDeliveryDate = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidDeliveryDate',
    description: 'The specified delivery date is not valid for this order.',
});

export const ErrorInvalidShipmentType = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidShipmentType',
    description: 'The specified shipment type is not valid or not supported.',
});

export const ErrorLineItemNotFound = /* @__PURE__ */ new FirmlyAlertableError({
    code: 404,
    error: 'LineItemNotFound',
    description: 'The specified line item was not found in the cart.',
});

export const ErrorInvalidPostalCode = /* @__PURE__ */ new FirmlyAlertableError({
    code: 400,
    error: 'InvalidPostalCode',
    description: 'The specified postal code is not valid or not supported.',
});

export const ErrorRequiredConsentsNotSigned = /* @__PURE__ */ new FirmlyAlertableError({
    code: 412,
    error: 'RequiredConsentsNotSigned',
    description: 'Required consents must be signed to complete this order.',
});
