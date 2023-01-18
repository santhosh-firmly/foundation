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
        console.debug(new Date().toISOString(), this.scope, ...args);
    }

    info(...args) {
        console.info(new Date().toISOString(), this.scope, ...args);
    }

    warn(...args) {
        console.warn(new Date().toISOString(), this.scope, ...args);
    }

    error(...args) {
        console.error(new Date().toISOString(), this.scope, ...args);
    }
}

export function getLogger(scope) {
    return new Logger(scope);
}
