import { ErrorNotMapped } from '../errors.js';
import { isEmpty } from './dash.js';
import { getLogger } from './log.js';

/**
 * Enriches the {error} with {message} and logs it.
 *
 * We only log the error's name and the message, since there is a character limit.
 *
 * It is expected that scope comes in the following format:
 * {RepoName}#{packageVersion}#{FileName}.{MethodName}
 * ex: BluePrintAdapter#1.0.1#Cart.getCart
 * @param {object} context
 * @param {string} scope
 * @param {json} error Must be a FirmlyError
 * @param {string} message
 * @param {boolean} isErrorMapped Default true. When false, it means the error was not properly mapped
 * and it should be investigated
 */
export function logEnrichAndThrowError(context, scope, error, message, isErrorMapped = true) {
    const logger = getLogger(scope);

    let errorToBeThrown;
    // enriches the error with message
    if (!isEmpty(message)) {
        errorToBeThrown = error.extend({
            description: `${error.description} ${message}`,
        });
    } else {
        errorToBeThrown = error;
    }

    if (!isErrorMapped) {
        // since the error is not mapped, the message that we received from the
        // backend might be to long to log it. So this is a way we can store the entire message
        // to later investigate it.
        context.tracer?.addData?.({
            message,
        });

        logger.error(`${ErrorNotMapped.error}. Error thrown: ${error.error}`, message);
    } else {
        logger.error(error.error, message);
    }

    throw errorToBeThrown;
}
