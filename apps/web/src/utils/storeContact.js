import { productPath } from './publicLinks.js';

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

export function sellerContact(store, product, ios = false) {
    let phone = store.contact_phone?.replace(/[\s().-]/g, '') ?? '';
    const path = productPath(typeof product === 'number' ? { id: product } : product);
    if (!path) return null;

    // Local store numbers use Tanzania's country code. Preserve explicit international numbers.
    if (/^0?[67]\d{8}$/.test(phone)) phone = '255' + phone.slice(-9);
    else phone = phone.replace(/^(?:\+|00)/, '');
    if (!/^[1-9]\d{7,14}$/.test(phone) || (phone.startsWith('255') && phone.length !== 12)) return null;

    const body = encodeURIComponent('I want this!\nhttps://chapuu.com' + path);
    return {
        sms: 'sms:+' + phone + (ios ? '&' : '?') + 'body=' + body,
        whatsapp: 'https://wa.me/' + phone + '?text=' + body,
    };
}
