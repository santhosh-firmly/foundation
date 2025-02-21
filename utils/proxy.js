/**
 * Creates a proxy that intercepts a specific method on an object.
 * @param {Object} object - The target object whose method will be intercepted
 * @param {string} methodName - The name of the method to intercept
 * @param {Function} interceptor - The interceptor function that will be called instead of the original method
 * @param {Object} interceptor.targetObject - The original object being proxied
 * @param {Function} interceptor.originalFunction - The original method being intercepted
 * @param {*} interceptor.thisArg - The 'this' context for the function call
 * @param {Array} interceptor.args - The arguments passed to the original method
 * @returns {Proxy} A proxy object that intercepts the specified method
 */
export function interceptFunctionByName(object, methodName, interceptor) {
    return new Proxy(object, {
        get: (targetObject, prop) => {
            if (methodName === prop) {
                return new Proxy(targetObject[prop], {
                    apply: (originalFunction, thisArg, args) => {
                        return interceptor(targetObject, originalFunction, thisArg, args);
                    },
                });
            }

            return targetObject[prop];
        },
    });
}

/**
 * Creates a proxy that intercepts all function calls on an object.
 * @param {Object} object - The target object whose methods will be intercepted
 * @param {Function} interceptor - The interceptor function that will be called instead of the original methods
 * @param {Object} interceptor.targetObject - The original object being proxied
 * @param {Function} interceptor.originalFunction - The original method being intercepted
 * @param {*} interceptor.thisArg - The 'this' context for the function call
 * @param {string} interceptor.prop - The name of the method being called
 * @param {Array} interceptor.args - The arguments passed to the original method
 * @returns {Proxy} A proxy object that intercepts all method calls
 */
export function interceptAllFunctions(object, interceptor) {
    return new Proxy(object, {
        get: (targetObject, prop) => {
            if (typeof targetObject[prop] === 'function') {
                return new Proxy(targetObject[prop], {
                    apply: async (originalFunction, thisArg, args) => {
                        return interceptor(targetObject, originalFunction, thisArg, prop, args);
                    },
                });
            }

            return targetObject[prop];
        },
    });
}
