function selectionsFor(group, selected) {
    if (Object.prototype.hasOwnProperty.call(selected, group.id)) {
        const value = selected[group.id];
        return Array.isArray(value) ? value : value ? [value] : [];
    }
    // Older native lines omit options. The backend uses the defaults in that case.
    return group.choices.filter(choice => choice.is_default).map(choice => choice.id);
}

export function selectedGroups({ product, selected_options = {} }) {
    return (product.options || []).map(group => {
        const ids = selectionsFor(group, selected_options);
        const choices = group.choices.filter(choice => ids.includes(choice.id));
        return { title: group.title, choices };
    }).filter(group => group.choices.length);
}

const cents = amount => Math.round(Number(amount) * 100);

export function tierPrice(product, quantity) {
    let price = Number(product.price);
    for (const tier of product.volume_prices || []) {
        if (quantity < tier.min_quantity) break;
        price = Number(tier.unit_price);
    }
    return price;
}

export function unitPrice(item, quantity = item.quantity ?? 1) {
    let price = cents(tierPrice(item.product, quantity));
    for (const group of selectedGroups(item)) {
        for (const choice of group.choices) price += cents(choice.price_delta ?? 0);
    }
    return price / 100;
}

// One store per checkout. Variants share quantity breaks, but keep their own option prices.
export function quoteCart(items, store) {
    const counts = new Map();
    for (const item of items) {
        const key = String(item.product.id);
        counts.set(key, (counts.get(key) || 0) + item.quantity);
    }
    let subtotal = 0, saving = 0;
    const unit = item => unitPrice(item, counts.get(String(item.product.id)));
    for (const item of items) {
        subtotal += cents(unit(item)) * item.quantity;
        saving += (cents(item.product.price) - cents(tierPrice(item.product,
            counts.get(String(item.product.id))))) * item.quantity;
    }
    const percent = Number(store?.discount_percent || 0);
    const minimum = Number(store?.discount_minimum || 0);
    // Match the server's whole-shilling discount rounding.
    const discount = subtotal >= cents(minimum) ? Math.floor(subtotal * percent / 10000) : 0;
    return {
        subtotal: subtotal / 100, volumeSaving: saving / 100, percent, minimum,
        discount, total: (subtotal - discount * 100) / 100, unitPrice: unit,
    };
}

export function itemStoreId(item) {
    const store = item.store ?? item.product?.store ?? item.product?.store_id;
    return String(store?.id ?? store ?? '');
}

export function remainingCart(cart, storeId) {
    return cart.filter(item => itemStoreId(item) !== String(storeId));
}

export function quoteStores(items) {
    const groups = new Map();
    for (const item of items) {
        const id = itemStoreId(item);
        if (!groups.has(id)) groups.set(id, { store: item.store, items: [], id });
        groups.get(id).items.push(item);
    }
    let total = 0;
    for (const group of groups.values()) {
        group.quote = quoteCart(group.items, group.store);
        total += cents(group.quote.total);
    }
    return {
        groups: [...groups.values()], total: total / 100,
        unitPrice: item => groups.get(itemStoreId(item)).quote.unitPrice(item),
    };
}

export function productIds(items) {
    return [...new Set(items.map(item => String(item.product.id)))].sort().join(',');
}

// Apply live prices without rewriting a saved cart or dropping a missing product.
// Changed option groups require the buyer to review their choices before a transfer.
export function currentCart(items, store) {
    const products = new Map(store?.checkout_prices?.map(p => [String(p.id), p]));
    const result = [];
    for (const item of items) {
        const current = products.get(String(item.product.id));
        if (!current || JSON.stringify(current.options || []) !== JSON.stringify(item.product.options || [])) {
            return null;
        }
        for (const group of current.options || []) {
            const ids = selectionsFor(group, item.selected_options || {});
            const min = Math.max(group.required ? 1 : 0, group.min_selection ?? 0);
            const max = group.type === 'single' ? 1 : group.max_selection ?? group.choices.length;
            if (ids.length < min || ids.length > max ||
                ids.some(id => !group.choices.some(choice => id === choice.id))) return null;
        }
        result.push({ ...item, product: { ...item.product, ...current } });
    }
    return result;
}
