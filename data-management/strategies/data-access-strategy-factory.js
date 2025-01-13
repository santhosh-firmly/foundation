import { ErrorUnprocessableEntity } from '../../errors.js';

import D1 from './d1.js';
import KV from './kv.js';
import LocalStorage from './local-storage.js';
import R2 from './r2.js';

export function getDataAccessStrategy(strategy) {
    switch (strategy) {
        case 'local':
            return LocalStorage;
        case 'd1':
            return D1;
        case 'kv':
            return KV;
        case 'r2':
            return R2;
        default:
            return ErrorUnprocessableEntity;
    }
}
