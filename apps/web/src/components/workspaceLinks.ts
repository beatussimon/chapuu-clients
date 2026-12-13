import { CalendarDays, ChartColumn, ClipboardList, MonitorCog, Package, QrCode, Shield,
    ShoppingCart, Store, TerminalSquare, Truck, Tv, Utensils } from 'lucide-react';

export function workspaceLinks(role: string | null, storeId?: number | string | null) {
    const admin = role === 'ADMIN' || role === 'SUPERUSER';
    const merchant = role === 'SELLER';
    const links = [];
    if (admin) links.push({ path: '/admin', label: 'Platform admin', Icon: Shield });
    if (role === 'CHAPUUSTAFF') links.push({ path: '/staff-portal', label: 'Staff portal', Icon: ClipboardList });
    if (merchant) links.push(
        { path: '/seller', label: 'Seller dashboard', Icon: Store },
        { path: '/seller/pos', label: 'Point of sale', Icon: ShoppingCart },
        { path: '/seller/reservations', label: 'Reservations and seating', Icon: CalendarDays },
        { path: '/seller/menu', label: 'Menu builder', Icon: Utensils },
        { path: '/seller/inventory', label: 'Stock and inventory', Icon: Package },
        { path: '/seller/analytics', label: 'Analytics', Icon: ChartColumn },
        { path: '/seller/qrcodes', label: 'Table QR codes', Icon: QrCode },
    );
    if (role === 'CHEF' || role === 'ACCOUNTANT') {
        const label = { CHEF: 'Kitchen dashboard', ACCOUNTANT: 'Accounting center', DELIVERY: 'Driver dashboard' }[role];
        links.push({ path: '/seller', label, Icon: TerminalSquare });
    }
    if (role === 'DELIVERY') links.push({ path: '/delivery', label: 'Delivery dispatch', Icon: Truck });
    if (storeId && merchant) links.push({ path: '/tv/' + storeId, label: 'Public TV', Icon: Tv });
    if (merchant) links.push({ path: '/seller/tv', label: 'TV settings', Icon: MonitorCog });
    return links;
}
