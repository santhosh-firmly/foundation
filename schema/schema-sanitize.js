import xss from 'xss';

const XSS_CONFIG = {
    whiteList: {}, // empty, means filter out all tags
    stripIgnoreTag: true, // filter out all HTML not in the whitelist
    stripIgnoreTagBody: ['script', 'style'], // the script tag is a special case, we need to filter out its content
};

// Maximum depth to prevent stack overflow attacks
const MAX_DEPTH = 20;

function sanitizeString(str) {
    if (str.startsWith('javascript:')) {
        return '';
    }

    return xss(str, XSS_CONFIG);
}

function validateDepth(depth) {
    if (depth > MAX_DEPTH) {
        throw new Error(`Maximum depth limit (${MAX_DEPTH}) exceeded during sanitization`);
    }
}

function isNullOrUndefined(obj) {
    return obj === null || obj === undefined;
}

function isPrimitiveType(obj) {
    const objType = typeof obj;
    return objType !== 'object';
}

function sanitizeArray(array, depth) {
    let hasChanges = false;
    const sanitizedArray = [];

    for (let i = 0; i < array.length; i++) {
        const original = array[i];
        const sanitized = sanitizeValue(original, depth + 1);
        sanitizedArray[i] = sanitized;

        if (sanitized !== original) {
            hasChanges = true;
        }
    }

    return hasChanges ? sanitizedArray : array;
}

function sanitizeObject(obj, depth) {
    let hasChanges = false;
    const sanitizedObj = Object.create(null); // Create an object with no prototype

    for (const key in obj) {
        if (Object.hasOwn(obj, key)) {
            const original = obj[key];
            const sanitized = sanitizeValue(original, depth + 1);
            sanitizedObj[key] = sanitized;

            if (sanitized !== original) {
                hasChanges = true;
            }
        }
    }

    return hasChanges ? sanitizedObj : obj;
}

function sanitizeValue(obj, depth = 0) {
    if (isNullOrUndefined(obj)) {
        return obj;
    }

    validateDepth(depth);

    const objType = typeof obj;

    // Handle strings
    if (objType === 'string') {
        return sanitizeString(obj);
    }

    // Handle primitives (non-objects that are not strings)
    if (isPrimitiveType(obj)) {
        return obj;
    }

    // Handle arrays
    if (Array.isArray(obj)) {
        return sanitizeArray(obj, depth);
    }

    // Handle objects
    return sanitizeObject(obj, depth);
}

function shouldSanitizeRequestBody(req) {
    return req.body && typeof req.body === 'object';
}

export function sanitizeRequestBody(req) {
    if (!shouldSanitizeRequestBody(req)) {
        return req;
    }

    const originalBody = req.body;
    const sanitizedBody = sanitizeValue(req.body);

    if (sanitizedBody !== originalBody) {
        req.body = sanitizedBody;
    }

    return req;
}
