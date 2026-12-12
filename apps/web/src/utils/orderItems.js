export function orderOptionLines(summary) {
    if (!Array.isArray(summary)) return [];

    return summary.flatMap(group => {
        const choices = Array.isArray(group?.choices)
            ? group.choices.map(choice => typeof choice?.name === 'string' ? choice.name.trim() : '').filter(Boolean)
            : [];
        if (!choices.length) return [];

        const names = choices.join(', ');
        const title = typeof group.title === 'string' ? group.title.trim() : '';
        return [title ? title + ' · ' + names : names];
    });
}

export function orderItemName(item) {
    return item.product_name || item.product?.name || 'Item';
}

export function orderItemPrice(item) {
    return item.unit_price ?? item.product_price ?? item.product?.price;
}
