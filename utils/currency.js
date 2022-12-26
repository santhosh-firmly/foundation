export default function toCurrency(currency, amount) {
    return {
        currency,
        value: +(amount || 0.0).toFixed(2),
    };
}
