/* eslint-disable no-console */

import { AlertTypes } from '../alerts/common.js';
import { ErrorNotMapped, ErrorUnexpected, FirmlyError } from '../errors.js';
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
     * Logs unmapped error. If the log is too long, we log it in the tracer in order
     * to not lose content.
     *
     * @param {object} context
     * @param {string} methodName
     * @param {json} error Must be a FirmlyError
     * @param {string} message
     */
    unmappedError(context, methodName, message, errorThrown, errorToThrow = ErrorUnexpected) {
        if (errorThrown instanceof FirmlyError) {
            // If the error is already mapped to a Firmly Error, pass it along
            throw errorThrown;
        }

        const errorObj = errorThrown?.error || errorThrown;

        const firstPart = `${new Date().toISOString()} ${this.version}#${this.scope}`;
        const secondPart = `.${methodName}; ${ErrorNotMapped.error}; Error thrown: ${errorObj}; Message: ${message}`;
        // if the log is too long, it won't show properly, so we are persisting it on the tracer to not lose the content.
        if (firstPart.length + secondPart.length >= 110) {
            context.tracer?.addData?.({
                unmapped_error: {
                    scope: this.scope,
                    method_name: methodName,
                    error: errorObj || errorThrown,
                    message,
                    domain: context.shopConfig?.store_id,
                    platform: context.shopConfig?.platform_id,
                },
            });
        }

        if (errorThrown instanceof Error) {
            // This is an Error with a stack, aka. coding issue.
            context.tracer?.setError(errorObj || errorThrown);
        }

        this.error(secondPart, errorThrown);
        context.alert?.({ type: AlertTypes.UnmappedMerchantError, scope: this.scope, methodName, message, errorThrown });
        context.postAlertToTeams?.(context, context.env?.TEAMS_UNMAPPED_ERROR_URL, errorThrown);
        throw errorToThrow;
    }
}

/**
 * @param {string} scope File's name from where the logger is being created.
 * @param {string} version Version that it is running.
 */
export function getLogger(scope, version) {
    return new Logger(scope, version);
}
