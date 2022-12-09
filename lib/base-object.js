/**
 *  BaseObject for all Genesis classes.
 *  This class will have all of the logging helpers.
 */

import _ from 'lodash';
import Errors from './errors.json' assert { type: 'json' };

export default class BaseObject {
    /**
     *
     * @param {object} config
     * @param {object} env
     * @param {object} context
     */
    constructor(config, env, context) {
        this.config = config;
        this.env = env;
        this.context = context;
    }

    /**
     * Stringify an object unless it is already a string.
     *
     * @param {object} obj Object to be stringified
     */
    _stringifyIfNeeded(obj) {
        if (typeof obj === 'string') {
            return obj;
        }

        return this._safeStringify(obj);
    }

    _safeStringify(obj) {
        try {
            return obj instanceof Error ? JSON.stringify(obj, Object.getOwnPropertyNames(obj)) : JSON.stringify(obj);
        } catch (err) {
            const cache = new Set();
            return JSON.stringify(obj, (key, value) => {
                if (typeof value === 'object' && value !== null) {
                    if (cache.has(value)) {
                        try {
                            return JSON.parse(JSON.stringify(value));
                        } catch (ignored) {
                            return {};
                        }
                    }
                    cache.add(value);
                }
                return value;
            });
        }
    }

    logErrorFromRequest(functionName, err, scope) {
        return new Promise((resolve) => {
            resolve(this.error(scope, functionName, this._safeStringify(err)));
        });
    }

    getSmartFlowUserId() {
        return this.context.headers ? this.context.headers.userId : null;
    }

    warn(scope, method, ...params) {
        if (this.context?.warn) {
            this.context.warn(
                JSON.stringify({
                    scope,
                    method,
                    userId: this.getSmartFlowUserId(),
                    params: this._stringifyIfNeeded(params),
                }),
            );
        }
    }

    error(scope, method, ...params) {
        if (this.context?.error) {
            this.context.error(
                JSON.stringify({
                    scope,
                    method,
                    userId: this.getSmartFlowUserId(),
                    params: this._stringifyIfNeeded(params),
                }),
            );
        }
    }

    debug(scope, method, ...params) {
        if (this.context?.verbose) {
            this.context.debug(
                JSON.stringify({
                    scope,
                    method,
                    userId: this.getSmartFlowUserId(),
                    params: this._stringifyIfNeeded(params),
                }),
            );
        }
    }

    log(scope, method, ...params) {
        if (this.context?.info) {
            this.context.info(
                JSON.stringify({
                    scope,
                    method,
                    userId: this.getSmartFlowUserId(),
                    params: this._stringifyIfNeeded(params),
                }),
            );
        }
    }

    // TODO: Implement event method
    // eslint-disable-next-line no-unused-vars
    event(scope, eventName, isSuccess, ...params) {
        // appInsightsClient.trackEvent({name: eventName,  properties: {scope, isSuccess, params}});
    }

    replySuccess(reply, result, statusCode, headers = {}) {
        if (this.context?.res) {
            this.context.res = {
                body: result,
                status: statusCode || 200,
                headers: { ...headers, 'Content-Type': 'application/json' },
            };

            return this.context.res;
        }
        return reply.response(result).code(statusCode || 200);
    }

    replyError(reply, e) {
        let error = e;
        throw error;
        // if (!error || !_.isObject(error) || !error.code) {
        //     error = Errors.Unexpected;
        // }

        // if (this.context?.res) {
        //     this.context.res = {
        //         body: error,
        //         status: error.code,
        //         headers: { 'Content-Type': 'json/application' },
        //     };
        //     return this.context.res;
        // }
        // return reply.response(error).code(error.code);
    }
}
