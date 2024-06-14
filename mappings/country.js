const threeLetterMapping = {
    'United States': 'USA',
};

const twoLetterMapping = {
    'United States of America': 'US',
    'United States': 'US',
};

const reverseThreeLetterMapping = Object.keys(threeLetterMapping).reduce((acc, name) => {
    acc[threeLetterMapping[name]] = name;
    return acc;
}, {});

const reverseTwoLetterMapping = Object.keys(twoLetterMapping).reduce((acc, name) => {
    acc[twoLetterMapping[name]] = name;
    return acc;
}, {});

export function getCountryName(code) {
    if (code && code.length > 3 && Object.keys(twoLetterMapping).indexOf(code) >= 0) {
        return code;
    }
    return reverseThreeLetterMapping[code] || reverseTwoLetterMapping[code];
}

export function getCountryTwoLetterCode(name) {
    if (name && name.length === 2 && Object.keys(reverseTwoLetterMapping).indexOf(name) >= 0) {
        return name;
    }

    if (name && name.length === 3) {
        return twoLetterMapping[reverseThreeLetterMapping[name]];
    }

    return twoLetterMapping[name];
}

export function getCountryThreeLetterCode(name) {
    if (name && name.length === 3 && Object.keys(reverseThreeLetterMapping).indexOf(name) >= 0) {
        return name;
    }

    if (name && name.length === 2) {
        return threeLetterMapping[reverseTwoLetterMapping[name]];
    }

    return threeLetterMapping[name];
}
