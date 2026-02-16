/**
 * PCI and PII redaction for R2 trace payloads.
 * Apply before encrypting. Keys matched case-insensitively; walk is recursive.
 * @see mono-docs/5-discussions/active/2026-01-27-arch-r2-request-response-logging.md
 */

const REDACTED = '[REDACTED]';

// PCI: unconditional keys (redact at any path)
const PCI_KEYS = new Set(
    [
        'pan', 'card_number', 'primary_account_number', 'account_number',
        'encryptedcardnumber', 'encrypted_card_number',
        'cvv', 'cvc', 'verification_value', 'security_code', 'card_cvc', 'card_cvn', 'cvv2',
        'card_security_code', 'encryptedsecuritycode', 'encrypted_security_code',
        'bin', 'last4', 'last_four', 'first_digits', 'last_digits', 'first6', 'first6last4',
        'expiry_month', 'expiry_year', 'expirymonth', 'expiryyear', 'exp_month', 'exp_year',
        'card_expiration_month', 'card_expiration_year', 'card_expiry_date', 'expmonth', 'expyear',
        'expirationmonth', 'expirationyear', 'encryptedexpirymonth', 'encryptedexpiryyear',
        'encrypted_expiry_month', 'encrypted_expiry_year',
        'card_holder_name', 'cardholder_name', 'cardholdername', 'card_name', 'cardholder', 'holder_name',
        'track_data', 'track1', 'track2', 'track_1', 'track_2', 'magnetic_stripe_data',
    ].map((k) => k.toLowerCase()),
);

// PCI: context-dependent (redact only when parent key suggests payment/card)
const PCI_CONTEXT_KEYS = new Set(['number', 'month', 'year', 'name']);
const PAYMENT_CONTEXT_KEYS = new Set([
    'credit_card', 'card', 'payment_method', 'payment_instrument', 'payment_summary',
    'source', 'billing_details', 'payment', 'creditcard', 'paymentinfo',
].map((k) => k.toLowerCase()));

// PII keys (case-insensitive)
const PII_KEYS = new Set(
    [
        'first_name', 'firstname', 'last_name', 'lastname', 'full_name', 'customer_name',
        'recipient_name', 'billing_name', 'shipping_name', 'name',
        'email', 'phone', 'phone_number', 'phonenumber', 'mobile', 'fax', 'telephone',
        'address1', 'address_1', 'address2', 'address_2', 'line1', 'line2', 'line_1', 'line_2',
        'address_line1', 'address_line2', 'street', 'street1', 'street2', 'city', 'state',
        'state_or_province', 'state_name', 'province', 'postal_code', 'postalcode', 'zip',
        'zip_code', 'country', 'address_city', 'address_state', 'address_zip', 'address_country',
        'payer_id', 'payerid', 'customer_id', 'customerid', 'user_id', 'userid', 'ip_address',
        'client_ip', 'ip', 'device_id', 'deviceid', 'signature', 'ssn', 'social_security_number',
        'tax_id', 'tax_id_number', 'driver_license', 'driver_license_number', 'passport_number',
        'passport', 'date_of_birth', 'dob', 'birth_date', 'company',
        'thank_you_page_html', 'html', 'body',
    ].map((k) => k.toLowerCase()),
);

function normalizeKey(key) {
    return typeof key === 'string' ? key.toLowerCase() : '';
}

function isPaymentContext(parentKey) {
    const n = normalizeKey(parentKey || '');
    return n && PAYMENT_CONTEXT_KEYS.has(n);
}

function walkAndRedactPCI(obj, parentKey = null) {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map((item, i) => walkAndRedactPCI(item, parentKey));
    }

    const out = {};
    for (const [key, value] of Object.entries(obj)) {
        const nKey = normalizeKey(key);
        const isContextDependent = PCI_CONTEXT_KEYS.has(nKey);
        const shouldRedact =
            PCI_KEYS.has(nKey) ||
            (isContextDependent && isPaymentContext(parentKey));

        if (shouldRedact) {
            out[key] = REDACTED;
            continue;
        }

        out[key] = walkAndRedactPCI(value, key);
    }
    return out;
}

function walkAndRedactPII(obj) {
    if (obj === null || typeof obj !== 'object') {
        return obj;
    }

    if (Array.isArray(obj)) {
        return obj.map((item) => walkAndRedactPII(item));
    }

    const out = {};
    for (const [key, value] of Object.entries(obj)) {
        const nKey = normalizeKey(key);
        if (PII_KEYS.has(nKey)) {
            out[key] = REDACTED;
            continue;
        }
        // Redact string values that look like URLs (may contain tokens)
        if (typeof value === 'string' && /^https?:\/\//i.test(value)) {
            out[key] = REDACTED;
            continue;
        }
        out[key] = walkAndRedactPII(value);
    }
    return out;
}

/**
 * Redact PCI fields from a payload (sync). Mutates and returns the same object shape.
 * @param {object} payload - Trace envelope or any nested object
 * @returns {object} Redacted copy
 */
export function redactPCIFields(payload) {
    if (payload === null || typeof payload !== 'object') {
        return payload;
    }
    return walkAndRedactPCI(JSON.parse(JSON.stringify(payload)));
}

/**
 * Redact PII fields from a payload (sync). Apply after redactPCIFields.
 * @param {object} payload - Trace envelope or any nested object
 * @returns {object} Redacted copy
 */
export function redactPIIFields(payload) {
    if (payload === null || typeof payload !== 'object') {
        return payload;
    }
    return walkAndRedactPII(JSON.parse(JSON.stringify(payload)));
}

/**
 * Redact both PCI and PII. Order: PCI first, then PII.
 * @param {object} payload - Trace envelope
 * @returns {object} Redacted copy
 */
export function redactTracePayload(payload) {
    return redactPIIFields(redactPCIFields(payload));
}
