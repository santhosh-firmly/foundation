/* eslint-disable no-console */
import { isEmpty } from './dash.js';

/**
 * Helper class that wraps all logs.
 * With this helper class, it is possible to format, enhance, transform or clean the logs in the future.
 */
class Logger {
    /**
     * Contructor for the Logger class
     * @param {string} scope File's name from where the logger is being created.
     * @param {string} version Version that it is running.
     */
    constructor(scope, version) {
        this.scope = scope;
        this.version = version ? `v${version}`: '';
        this.methodName = '';
    }

    debug(...args) {
        console.debug(new Date().toISOString(), `${this.version}:${this.scope}.${this.methodName}`, ...args);
    }

    info(...args) {
        console.info(new Date().toISOString(), `${this.version}${this.scope}.${this.methodName}`, ...args);
    }

    warn(...args) {
        console.warn(new Date().toISOString(), `${this.version}${this.scope}.${this.methodName}`, ...args);
    }

    error(...args) {
        console.error(new Date().toISOString(), `${this.version}${this.scope}.${this.methodName}`,  ...args);
    }

    _setMethodName(methodName) {
        this.methodName = `${methodName}`;
    }

    _clearMethodName() {
        this.methodName = '';
    }

    /**
     * Enriches the {error} with {message} and logs it.
     *
     * We only log the error's name and the message, since there is a character limit.
     *
     * @param {object} context
     * @param {string} methodName
     * @param {json} error Must be a FirmlyError
     * @param {string} message
     * @param {boolean} isErrorMapped Default true. When false, it means the error was not properly mapped
     * and it should be investigated
     */
    logEnrichAndThrowError(context, methodName, error, message, isErrorMapped = true) {
        const me = this;

        me._setMethodName(methodName);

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
                unmapped_error: message,
            });

            me.error(`Error not mapped. Error thrown: ${error.error}`, message);
        } else {
            me.error(error.error, message);
        }

        me._clearMethodName();

        throw errorToBeThrown;
    }
}

export function getLogger(version) {
    return new Logger(version);
}
