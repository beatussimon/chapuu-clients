const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 });

export function compactAxis(value, currency) {
    const rate = Number(currency.rate_to_base);
    return compact.format(rate > 0 ? value / rate : value);
}
