/* eslint-disable no-console */

/**
 * Helper class that wraps all logs.
 * With this helper class, it is possible to format, enhance, transform or clean the logs in the future.
 */
class Logger {
    /**
     * Contructor for the Logger class
     *
     * @param {string} scope Log scope. This string will be concatenated with the rest of the log information
     */
    constructor(scope) {
        this.scope = scope;
    }

    debug(...args) {
        console.debug(this.scope, ...args);
    }

    info(...args) {
        console.info(this.scope, ...args);
    }

    warn(...args) {
        console.warn(this.scope, ...args);
    }

    error(...args) {
        console.error(this.scope, ...args);
    }
}

export function getLogger(scope) {
    return new Logger(scope);
}
