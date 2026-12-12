export function activeOrders(rows) {
    const unique = new Map();
    for (const row of rows) {
        if (['QUEUED', 'PREPARING', 'READY'].includes(row.state)) unique.set(row.id, row);
    }
    return [...unique.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id);
}

export function menuItems(rows, storeId) {
    const unique = new Map();
    for (const row of rows) {
        const owner = row.store_id ?? row.store?.id ?? row.store;
        if (storeId && owner != null && String(owner) !== String(storeId)) continue;
        if (row.is_active === false || row.is_available === false || !row.name) continue;
        const category = row.category_name || row.category?.name || (typeof row.category === 'string' ? row.category : '');
        unique.set(row.id, { ...row, group: category || 'Menu', photo: row.image_url || row.image || '' });
    }
    return [...unique.values()].sort((a,b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
}

export function slidesFor(menu, ads) {
    const slides = [];
    const promotions = ads.filter(ad => ad.media && ad.is_active !== false);
    const photos = menu.filter(item => item.photo);
    if (!photos.length) return promotions.map(ad => ({ ad }));
    let next = 0;
    photos.forEach((item, index) => {
        slides.push({ item });
        if ((index + 1) % 3 === 0 && promotions[next]) slides.push({ ad: promotions[next++] });
    });
    while (next < promotions.length) {
        if (slides.at(-1)?.ad) slides.push({ item: photos[next % photos.length] });
        slides.push({ ad: promotions[next++] });
    }
    return slides;
}

export function pageOf(items, size, tick) {
    const pages = Math.max(1, Math.ceil(items.length / size));
    const index = tick % pages;
    return { pages, index, rows: items.slice(index * size, (index + 1) * size) };
}

export async function allPages(request, route) {
    const items = [];
    const seen = new Set();
    for (let n = 1; ; n++) {
        const { data } = await request(route + (n === 1 ? '' : (route.includes('?') ? '&' : '?') + 'page=' + n));
        if (Array.isArray(data)) return items.concat(data);
        if (!Array.isArray(data?.results)) throw new Error('Invalid display feed');
        items.push(...data.results);
        if (!data.next) return items;
        if (seen.has(data.next)) throw new Error('Repeated display page');
        seen.add(data.next);
    }
}
