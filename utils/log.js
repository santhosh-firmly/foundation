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
        console.debug(this.scope, new Date(), ...args);
    }

    info(...args) {
        console.info(this.scope, new Date(), ...args);
    }

    warn(...args) {
        console.warn(this.scope, new Date(), ...args);
    }

    error(...args) {
        console.error(this.scope, new Date(), ...args);
    }
}

export function getLogger(scope) {
    return new Logger(scope);
}
