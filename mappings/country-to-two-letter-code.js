const mapping = {
    'United States': 'US',
};

const reverseMapping = Object.keys(mapping).reduce((acc, name) => {
    acc[mapping[name]] = name;
    return acc;
}, {});

export function twoLetterToCountry(code) {
    if (code && code.length > 2 && Object.keys(mapping).indexOf(code) >= 0) {
        return code;
    }
    return reverseMapping[code];
}

export function countryToTwoletter(name) {
    if (name && name.length === 2) {
        return name;
    }
    return mapping[name];
}
