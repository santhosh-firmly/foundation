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
    let value = toCurrency(currency, amount);
    value.number = +(value.value * 100).toFixed(0);
    value.symbol = getSymbolFromCurrency(currency) || currency;
    return value;
}