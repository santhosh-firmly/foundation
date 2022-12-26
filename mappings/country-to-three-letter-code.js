const mapping = {
    'United States': 'USA',
};

const reverseMapping = Object.keys(mapping).reduce((acc, name) => {
    acc[mapping[name]] = name;
    return acc;
}, {});

export function threeLetterToCountry(code) {
    if (code && code.length > 3 && Object.keys(mapping).indexOf(code) >= 0) {
        return code;
    }
    return reverseMapping[code];
}

export function countryToThreeletter(name) {
    if (name && name.length === 3) {
        return name;
    }
    return mapping[name];
}
