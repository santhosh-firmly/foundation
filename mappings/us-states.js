const mapping = {
    Alabama: 'AL',
    Alaska: 'AK',
    Arizona: 'AZ',
    Arkansas: 'AR',
    California: 'CA',
    Colorado: 'CO',
    Connecticut: 'CT',
    Delaware: 'DE',
    'District of Columbia': 'DC',
    Florida: 'FL',
    Georgia: 'GA',
    Hawaii: 'HI',
    Idaho: 'ID',
    Illinois: 'IL',
    Indiana: 'IN',
    Iowa: 'IA',
    Kansas: 'KS',
    Kentucky: 'KY',
    Louisiana: 'LA',
    Maine: 'ME',
    Maryland: 'MD',
    Massachusetts: 'MA',
    Michigan: 'MI',
    Minnesota: 'MN',
    Mississippi: 'MS',
    Missouri: 'MO',
    Montana: 'MT',
    Nebraska: 'NE',
    Nevada: 'NV',
    'New Hampshire': 'NH',
    'New Jersey': 'NJ',
    'New Mexico': 'NM',
    'New York': 'NY',
    'North Carolina': 'NC',
    'North Dakota': 'ND',
    Ohio: 'OH',
    Oklahoma: 'OK',
    Oregon: 'OR',
    Pennsylvania: 'PA',
    'Puerto Rico': 'PR',
    'Rhode Island': 'RI',
    'South Carolina': 'SC',
    'South Dakota': 'SD',
    Tennessee: 'TN',
    Texas: 'TX',
    Utah: 'UT',
    Vermont: 'VT',
    Virginia: 'VA',
    Washington: 'WA',
    'West Virginia': 'WV',
    Wisconsin: 'WI',
    Wyoming: 'WY',
    'Armed Forces Europe, Middle East, Africa, Canada': 'AE',
    'Armed Forces Americas': 'AA',
    'Armed Forces Pacific': 'AP',
};

const lowerCaseStateNames = Object.keys(mapping).map((m) => m.toLowerCase());

const reverseMapping = Object.keys(mapping).reduce((acc, name) => {
    acc[mapping[name]] = name;
    return acc;
}, {});

function capitalize(str) {
    return str.replace(/(^\w|\s\w)/g, (m) => m.toUpperCase());
}

export function getStateName(code) {
    if (code && code.length > 2 && lowerCaseStateNames.indexOf(code.toLowerCase()) >= 0) {
        // Already provided the state name as input
        return capitalize(code);
    }
    return reverseMapping[code?.toUpperCase()];
}

export function getStateCode(stateName) {
    // Capitalize every word
    const name = capitalize(stateName);
    if (name && name.length === 2 && Object.keys(reverseMapping).indexOf(name.toUpperCase()) >= 0) {
        return name.toUpperCase();
    }
    return mapping[name];
}
