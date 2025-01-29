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

export function getCurrencySymbol(currency, locale = 'en-US') {
    return (0).toLocaleString(
        locale, 
        { style: 'currency', 
         currency: currency, 
         minimumFractionDigits: 0, 
         maximumFractionDigits: 0 }).replace(/\d/g, '').trim();
}
