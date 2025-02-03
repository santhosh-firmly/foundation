import getSymbolFromCurrency from 'currency-symbol-map';

export default function toCurrency(currency, amount) {
    let value;
    if (typeof amount === 'string') {
        value = parseFloat(amount);
    } else {
        value = amount;
    }

    return {
        currency,
        value: +(value || 0.0).toFixed(2),
    };
}

export function toCurrencyLocale(currency, amount) {
    let value;
    if (typeof amount === 'string') {
        value = parseFloat(amount);
    } else {
        value = amount;
    }

    return {
        currency,
        value: +(value || 0.0).toFixed(2),
        number: +(+(value || 0.0).toFixed(2) * 100).toFixed(0),
        symbol: getSymbolFromCurrency(currency) || currency,
    };
}


