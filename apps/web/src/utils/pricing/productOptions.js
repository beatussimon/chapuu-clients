import { selectedGroups, unitPrice } from './price.js';
export { quoteCart, quoteStores, unitPrice } from './price.js';

export function limits(group) {
    const min = Math.max(group.required ? 1 : 0, group.min_selection ?? 0);
    return [min, group.type === 'single' ? 1 : group.max_selection ?? group.choices.length];
}

export function initialOptions(product) {
    return Object.fromEntries((product.options || []).map(group => {
        const defaults = group.choices.filter(choice => choice.is_default).map(choice => choice.id);
        return [group.id, group.type === 'single' ? defaults[0] ?? '' : defaults];
    }));
}

export function validGroup(group, value) {
    if (group.type === 'single' ? typeof value !== 'string' : !Array.isArray(value)) return false;
    const ids = Array.isArray(value) ? value : value ? [value] : [];
    const [min, max] = limits(group);
    return ids.length >= min && ids.length <= max && new Set(ids).size === ids.length
        && ids.every(id => group.choices.some(choice => choice.id === id));
}

export function validOptions(product, selections = {}) {
    const groups = product.options || [];
    return !!selections && Object.keys(selections).every(id => groups.some(group => group.id === id))
        && groups.every(group => validGroup(group, selections[group.id]));
}

// Native choice controls use the same limits, including a clearable optional radio group.
export function toggleChoice(group, value, choiceId) {
    if (!group.choices.some(choice => choice.id === choiceId)) return value;
    const [min, max] = limits(group);
    if (group.type === 'single') return value === choiceId && !min ? '' : choiceId;
    if (value.includes(choiceId)) return value.filter(id => id !== choiceId);
    return value.length < max ? [...value, choiceId] : value;
}

export function optionText(item) {
    return selectedGroups(item).map(group =>
        group.title + ': ' + group.choices.map(choice => choice.name).join(', ')
    ).join(' · ');
}

export function lineKey(item) {
    if (!item.product) return 'unavailable:' + item.id;
    const keys = Object.keys(item.selected_options || {}).sort();
    if (!keys.length) return item.product.id;
    return item.product.id + ':' + JSON.stringify(keys.map(key => {
        const value = item.selected_options[key];
        return [key, Array.isArray(value) ? [...value].sort() : value];
    }));
}

export function orderLine(item, quote) {
    return {
        product: item.product.id, quantity: item.quantity,
        selected_options: item.selected_options ?? {}, expected_unit_price: quote?.unitPrice?.(item) ?? unitPrice(item),
    };
}

export function availableQuantity(cart, product, previous) {
    if (!product.requires_inventory || product.stock_quantity == null) return Infinity;
    return Math.max(0, product.stock_quantity - cart.reduce((count, item) =>
        item.product?.id === product.id && (!previous || lineKey(item) !== lineKey(previous))
            ? count + item.quantity : count, 0));
}

// Stock belongs to the product. Quantity and selections belong to one cart line.
export function mergeCart(cart, item, previous) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 ||
        !validOptions(item.product, item.selected_options) ||
        item.quantity > availableQuantity(cart, item.product, previous)) return null;
    const next = cart.slice();
    const index = previous ? next.findIndex(i => lineKey(i) === lineKey(previous)) : next.length;
    if (index < 0) return null;
    if (previous) next.splice(index, 1);
    const match = next.findIndex(i => lineKey(i) === lineKey(item));
    if (match < 0) next.splice(index, 0, item);
    else next[match] = { ...item, quantity: next[match].quantity + item.quantity };
    return next;
}
