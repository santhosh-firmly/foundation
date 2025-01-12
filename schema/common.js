import { coerce, define, integer, size, string } from './definitions.js';

export function uuid() {
    const v4Regex = /^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    return define('UUID', (input) => v4Regex.test(input));
}

export function email() {
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    return define('e-mail', (input) => !!input && input.length < 320 && emailRegex.test(input));
}

export function isoDate() {
    const dateRegex = new RegExp(
        [
            // Format with milliseconds: 2024-01-01T12:00:00.000Z
            '(\\d{4}-[01]\\d-[0-3]\\dT[0-2]\\d:[0-5]\\d:[0-5]\\d\\.\\d+([+-][0-2]\\d:[0-5]\\d|Z))',
            // Format without milliseconds: 2024-01-01T12:00:00Z
            '|(\\d{4}-[01]\\d-[0-3]\\dT[0-2]\\d:[0-5]\\d:[0-5]\\d([+-][0-2]\\d:[0-5]\\d|Z))',
            // Format without seconds: 2024-01-01T12:00Z
            '|(\\d{4}-[01]\\d-[0-3]\\dT[0-2]\\d:[0-5]\\d([+-][0-2]\\d:[0-5]\\d|Z))',
        ].join(''),
    );

    return define('ISO8601Date', (input) => dateRegex.test(input));
}

export function uri() {
    return define('URI', (input) => {
        const urlStartRegex = /^https?:\/\//;
        if (!input || input.includes('null') || input.includes('undefined') || !urlStartRegex.test(input)) {
            return false;
        }
        try {
            new URL(input);
            return true;
        } catch (error) {
            return false;
        }
    });
}

export function integerOrString() {
    return coerce(integer(), string(), (value) => {
        const result = parseInt(value, 10);
        return Number.isNaN(result) ? value : result;
    });
}
export function phoneNumber() {
    return size(
        coerce(string(), string(), (value) => {
            const result = value.replace(/[^0-9]/g, '');
            return result;
        }),
        10,
        13,
    );
}
