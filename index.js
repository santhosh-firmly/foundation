// Function to freeze objects that are immutable.
// By freezing such objects we can find code errors much earlier than when they go to production.
// TODO: Use deepFreeze on require imports
// eslint-disable-next-line no-unused-vars
const deepFreeze = (obj) => {
    Object.keys(obj).forEach((prop) => {
        if (typeof obj[prop] === 'object' && !Object.isFrozen(obj[prop])) deepFreeze(obj[prop]);
    });
    return Object.freeze(obj);
};

// export { default as SessionStateDbAccessor } from './lib/session-state-db-accessor.js';
// export { default as HttpClient } from './lib/clients/http-client.js';
export { default as Metrics } from './lib/utils/metrics.js';
export { default as BaseObject } from './lib/base-object.js';
// export {  } from './lib/jwt-sign.js';
// export { default as JwtVerify } from './lib/jwt-verify.js';
export { default as SecretAccessor } from './lib/data-layer/secrets-accessor.js';

export { default as Errors } from './lib/errors.json';
export { default as CountryToCodeMapping } from './lib/mappings/country_to_code.json';
export { default as CountryNameToTwoLetterCode } from './lib/mappings/country_name_to_two_letter_code.json';
export { default as UsStateNameToTwoLetterCode } from './lib/mappings/us_state_name_to_two_letter_code.json';

export { default as handleRequest } from './lib/server/request-handler.js';
export { default as Router } from './lib/server/router.js';

export * as CommonSchema from './schema/common-schema.js';
export * as VaultMessengerSchema from './schema/vault-messenger-schema.js';
