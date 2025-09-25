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

export function sanitizeRequestBody(req) {
    // Recursive function to sanitize the request body
    function sanitizeObject(obj, depth = 0) {
        if (obj === null || obj === undefined) {
            return obj;
        }

        // Prevent stack overflow by limiting recursion depth
        if (depth > MAX_DEPTH) {
            throw new Error(`Maximum depth limit (${MAX_DEPTH}) exceeded during sanitization`);
        }

        const objType = typeof obj;

        // If it's a string, sanitize it directly
        if (objType === 'string') {
            return sanitizeString(obj);
        }

        // For primitive types, return without processing
        if (objType !== 'object') {
            return obj;
        }

        // If it's an array
        if (Array.isArray(obj)) {
            let hasChanges = false;
            const sanitizedArray = [];

            for (let i = 0; i < obj.length; i++) {
                const original = obj[i];
                const sanitized = sanitizeObject(original, depth + 1);
                sanitizedArray[i] = sanitized;

                if (sanitized !== original) {
                    hasChanges = true;
                }
            }

            // Only return new array if there were changes
            return hasChanges ? sanitizedArray : obj;
        }

        // For objects
        let hasChanges = false;
        const sanitizedObj = {};

        for (const key in obj) {
            if (Object.hasOwn(obj, key)) {
                const original = obj[key];
                const sanitized = sanitizeObject(original, depth + 1);
                sanitizedObj[key] = sanitized;

                if (sanitized !== original) {
                    hasChanges = true;
                }
            }
        }

        // Only return new object if there were changes
        return hasChanges ? sanitizedObj : obj;
    }

    if (req.body && typeof req.body === 'object') {
        const originalBody = req.body;
        const sanitizedBody = sanitizeObject(req.body);

        if (sanitizedBody !== originalBody) {
            req.body = sanitizedBody;
        }
    }

    return req;
}
