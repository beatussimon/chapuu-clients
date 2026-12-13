export function storePoint(store) {
    const { latitude, longitude } = store;
    if (!String(latitude ?? '').trim() || !String(longitude ?? '').trim()) return null;
    const lat = Number(latitude);
    const lng = Number(longitude);
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export function storeDirections(store) {
    const point = storePoint(store);
    if (point) return 'https://www.google.com/maps/dir/?api=1&destination=' + point.lat + ',' + point.lng;
    if (!store.location?.trim()) return null;
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(store.name + ' ' + store.location);
}

export function sellerContact(store, message, ios = false) {
    const phone = store.contact_phone?.replace(/[\s().-]/g, '');
    const email = store.contact_email?.trim();
    const body = encodeURIComponent(message.trim());
    return {
        sms: /^\+?\d{5,15}$/.test(phone) ? 'sms:' + phone + (ios ? '&' : '?') + 'body=' + body : null,
        email: email && /^[^\s?&#@]+@[^\s?&#@]+$/.test(email) ? 'mailto:' + email + '?body=' + body : null,
    };
}
