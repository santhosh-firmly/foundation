export function _isEqual(l, r, level = 0) {
    if (l == null || r == null || typeof l !== 'object' || typeof r !== 'object') {
        return false;
    }
    const keysl = Object.keys(l);
    const keysr = Object.keys(r);
    if (keysl.length !== keysr.length) {
        return false;
    }
    const rHasOwnProperty = Object.prototype.hasOwnProperty.bind(r);
    for (const key of keysl) {
        if (!rHasOwnProperty(key)) {
            return false;
        }
        if (l[key] !== r[key]) {
            let deepRet = false;
            if (typeof l[key] === 'object' && typeof r[key] === 'object' && level < 2) {
                // check only for 2 levels.
                deepRet = _isEqual(l[key], r[key], level + 1);
            } else {
                return false;
            }
            if (!deepRet) {
                return false;
            }
            // Otherwise continue, as the inner object is equal.
        }
    }
    return true;
}

export function filterObjectBy(obj, filterFunction = ([, value]) => value !== undefined && value !== null) {
    return Object.fromEntries(Object.entries(obj).filter(filterFunction));
}

export const omitBy = filterObjectBy;

export function pick(input, ...p) {
    return Object.fromEntries(p.filter((key) => key in input).map((key) => [key, input[key]]));
}

export function omit(input, ...o) {
    return filterObjectBy(input, ([key]) => !o.includes(key));
}

export function isChanged(l, r, keys) {
    return keys.reduce((a, k) => a || l[k] !== r[k], false);
}

export function isEqual(l, r) {
    if (l === r) {
        return true;
    }
    return _isEqual(l, r, 0);
}

export function isEmpty(value) {
    return (
        value === undefined ||
        value === null ||
        (typeof value === 'object' && Object.keys(value).length === 0) ||
        (typeof value === 'string' && value.trim().length === 0)
    );
}
