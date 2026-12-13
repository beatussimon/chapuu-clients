export function relatedProducts(menu, product, storeId) {
    if (!storeId || !Array.isArray(menu)) return [];
    const seen = new Set([product.id]);
    const sameCategory = [];
    const other = [];
    for (const item of menu) {
        if (!item?.id || seen.has(item.id) || (item.store_id ?? item.store) !== storeId ||
            item.is_active === false || item.computed_is_available === false ||
            (item.requires_inventory && !(item.stock_quantity > 0))) continue;
        seen.add(item.id);
        if (product.category != null && item.category === product.category) sameCategory.push(item);
        else other.push(item);
        if (sameCategory.length === 4) break;
    }
    return [...sameCategory, ...other].slice(0, 4);
}
