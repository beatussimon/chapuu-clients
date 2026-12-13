// Warm the route module on intent. Stock, prices and orders are always requested on entry.
export const sellerPages = new Map([
    ['/seller/pos', () => import('../pages/seller/PointOfSale')],
    ['/seller/menu', () => import('../pages/seller/MenuBuilder')],
    ['/seller/analytics', () => import('../pages/seller/SellerAnalytics')],
    ['/seller/inventory', () => import('../pages/InventoryDashboard')],
    ['/seller/reservations', () => import('../pages/ReservationManager')],
    ['/seller/qrcodes', () => import('../pages/TableQRCodes')],
    ['/seller/tv', () => import('../pages/TVSettings')],
]);

export function sellerLink(path) {
    const load = sellerPages.get(path);
    if (!load) return {};
    const prepare = () => {
        if (!navigator.connection?.saveData) load().catch(() => {});
    };
    return { onPointerEnter: prepare, onFocus: prepare };
}
