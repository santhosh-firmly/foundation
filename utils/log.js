/* eslint-disable no-console */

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
        this.version = version ? `v${version}` : '';
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    debug(...args) {
        console.debug(new Date().toISOString(), `${this.version}#${this.scope}`, ...args);
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    info(...args) {
        console.info(new Date().toISOString(), `${this.version}#${this.scope}`, ...args);
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    warn(...args) {
        console.warn(new Date().toISOString(), `${this.version}#${this.scope}`, ...args);
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    error(...args) {
        console.error(new Date().toISOString(), `${this.version}#${this.scope}`, ...args);
    }

    /**
     * Logs unmapped error in the tracer
     *
     * @param {object} context
     * @param {string} methodName
     * @param {json} error Must be a FirmlyError
     * @param {string} message
     */
    unmappedError(context, methodName, message, errorThrown) {
        // prettier-ignore
        const log = `${new Date().toISOString()} ${this.version}#${this.scope}.${methodName}; Error thrown: ${errorThrown?.error}. Message: ${message}`;
        context.tracer?.addData?.({
            unmapped_error: log,
        });
    }
}

/**
 * @param {string} scope File's name from where the logger is being created.
 * @param {string} version Version that it is running.
 */
export function getLogger(scope, version) {
    return new Logger(scope, version);
}
