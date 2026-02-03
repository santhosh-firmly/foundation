/* eslint-disable no-console */

import { AlertTypes } from '../alerts/common.js';
import { ErrorNotMapped, ErrorUnexpected, FirmlyError } from '../errors.js';
import { contextStore } from '../server/stores.js';

import { interceptAllFunctions } from './proxy.js';
/**
 * Helper class that wraps all logs.
 * With this helper class, it is possible to format, enhance, transform or clean the logs in the future.
 */
class Logger {
    /**
     * Contructor for the Logger class
     * @param {string} scope File's name from where the logger is being created.
     */
    constructor(scope) {
        this.scope = scope;
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    debug(...args) {
        const serializedArgs = args.map((arg) => this._serializeError(arg));
        console.debug(new Date().toISOString(), `${this.scope}`, ...serializedArgs);
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    info(...args) {
        const serializedArgs = args.map((arg) => this._serializeError(arg));
        console.info(new Date().toISOString(), `${this.scope}`, ...serializedArgs);
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    warn(...args) {
        const serializedArgs = args.map((arg) => this._serializeError(arg));
        console.warn(new Date().toISOString(), `${this.scope}`, ...serializedArgs);
    }

    /**
     * Serializes Error objects to ensure they log properly
     * @param {any} arg - Argument that might be an Error
     * @returns {any} Serialized error object or original argument
     */
    _serializeError(arg) {
        if (arg instanceof Error) {
            return {
                name: arg.name,
                message: arg.message,
                stack: arg.stack,
                ...(arg.cause && { cause: this._serializeError(arg.cause) }),
            };
        }
        return arg;
    }

    /**
     *
     * @param  {...any} args
     *  It is not mandatory, but it is recommended that the first argument {args} to be the
     * method's name.
     */
    error(...args) {
        const serializedArgs = args.map((arg) => this._serializeError(arg));
        console.error(new Date().toISOString(), `${this.scope}`, ...serializedArgs);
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

        const firstPart = `${new Date().toISOString()} ${this.scope}`;
        const secondPart = `.${methodName}; ${ErrorNotMapped.error}; Error thrown: ${errorObj}; Message: ${message}`;
        // if the log is too long, it won't show properly, so we are persisting it on the tracer to not lose the content.
        if (firstPart.length + secondPart.length >= 110) {
            const unmappedErrorData = {
                scope: this.scope,
                method_name: methodName,
                error: errorObj || errorThrown,
                message,
                domain: context.shopConfig?.store_id,
                platform: context.shopConfig?.platform_id,
            };

            // Include error details if errorThrown is an Error instance
            if (errorThrown instanceof Error) {
                unmappedErrorData.error_name = errorThrown.name;
                unmappedErrorData.error_message = errorThrown.message;
                unmappedErrorData.route_name = context.route?.name;
                unmappedErrorData.route_path = context.route?.path;
                if (errorThrown.stack) {
                    unmappedErrorData.error_stack_trace = errorThrown.stack;
                }
            }

            context.tracer?.addData?.({
                unmapped_error: unmappedErrorData,
            });
        }

        if (errorThrown instanceof Error) {
            // This is an Error with a stack, aka. coding issue.
            // Always pass the original Error instance, not errorObj (which might be a string/object)
            context.tracer?.setError(errorThrown);

            // Explicitly extract and store stack trace for better debugging
            if (errorThrown.stack) {
                const unmappedErrorData = {
                    error_stack_trace: errorThrown.stack,
                    error_name: errorThrown.name,
                    error_message: errorThrown.message,
                    route_name: context.route?.name,
                    route_path: context.route?.path,
                };
                context.tracer?.addData?.({
                    unmapped_error: unmappedErrorData,
                });
            }
        }

        this.error(secondPart, errorThrown);
        context.alert?.({ type: AlertTypes.UnmappedMerchantError, scope: this.scope, methodName, message, errorThrown });
        context.postAlertToTeams?.(context, context.env?.TEAMS_UNMAPPED_ERROR_URL, errorThrown);
        throw errorToThrow;
    }
}

/**
 * @param {string} scope File's name from where the logger is being created.
 */
export function getLogger(scope) {
    return new Logger(scope);
}

export function wrapConsole() {
    globalThis.originalConsole = globalThis.originalConsole || globalThis.console;

    globalThis.console = interceptAllFunctions(globalThis.originalConsole, (targetObject, originalFunction, thisArg, propName, args) => {
        const context = contextStore.getStore();
        // Skip sending logs to tracer if noTrace flag is set
        if (!context?.noTrace) {
            // Pass log level (propName) as first argument so it's included in the log array
            context?.tracer?.log?.(propName, ...args);
        }
        return globalThis.originalConsole[propName](...args);
    });
}

export function unwrapConsole() {
    if (globalThis.originalConsole) {
        globalThis.console = globalThis.originalConsole;
        delete globalThis.originalConsole;
    }
}
