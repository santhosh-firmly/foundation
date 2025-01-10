import { create } from 'superstruct';

import { FirmlyError } from '../errors.js';
import { getLogger } from '../utils/log.js';

const logger = getLogger('schema-validate');

// The `create` method only returns the first fail. This method gather
// all the schema errors and returns an array with each error.
function getAllFailures(err) {
    const errors = [];
    for (const failure of err.failures()) {
        const path = failure.path.join('.');
        const message = `At path: ${path} -- ${failure.message}`;
        errors.push(message);
    }

    return errors.join('.\n');
}

// this method is being exported here because it is also used in e2e-api-tests
export function validateSchema(schema, value, errorType, throwError = true, logError = true) {
    try {
        return create(value, schema);
    } catch (e) {
        const errors = getAllFailures(e);

        if (logError) {
            // e.branch contains PII, cannot log it
            if (e.branch) {
                delete e.branch;
            }

            logger.error('validateSchema', {
                message: 'ALERT. API response schema error',
                error: errorType,
                description: errors,
                details: e,
            });
        }

        if (throwError) {
            throw new FirmlyError({
                code: 400,
                error: errorType,
                description: errors,
            });
        }

        return value;
    }
}
