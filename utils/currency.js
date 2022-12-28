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
