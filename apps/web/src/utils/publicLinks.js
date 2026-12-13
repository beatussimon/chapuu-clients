const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const productKey = new RegExp('^(?:[a-z0-9][a-z0-9-]{0,89}-)?(' + uuid + ')$', 'i');

export function productReference(segment) {
    const match = productKey.exec(segment);
    if (match) return match[1].toLowerCase();
    if (/^[1-9]\d*$/.test(segment) && Number.isSafeInteger(Number(segment))) return Number(segment);
    return null;
}

export function productPath(product) {
    if (product?.public_id && /^[a-z0-9][a-z0-9-]{0,89}$/.test(product.slug ?? '') &&
        productReference(product.public_id) === product.public_id) {
        return '/products/' + product.slug + '-' + product.public_id;
    }
    // Allow cart entries persisted before the upgrade to resolve to their current link.
    return Number.isSafeInteger(product?.id) && product.id > 0 ? '/products/' + product.id : null;
}
