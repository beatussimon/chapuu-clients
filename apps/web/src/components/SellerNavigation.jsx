import { NavLink } from 'react-router-dom';
import { StoreName } from './SellerBadge';
import { useEffect, useId, useRef, useState } from 'react';
import { Building2, ChevronDown, FileSignature, LayoutDashboard, ListOrdered, MapPin, Menu, PanelLeftClose, PanelLeftOpen, RefreshCw, Store, X } from 'lucide-react';
import './SellerNavigation.css';

const navigationButton = 'seller-nav-focus inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[var(--ui-text)] hover:bg-[var(--ui-inset)]';

function BusinessMenu({ business, collapsed, expandSidebar, closeDrawer }) {
    const [expanded, setExpanded] = useState(business.locationsActive);
    const menuId = useId();
    const open = expanded && !collapsed;
    const { owner, label, needsSignature, openAgreement } = business;
    const title = owner ? 'Business' : label;
    const Icon = owner ? Building2 : FileSignature;
    const showAgreement = () => {
        closeDrawer?.();
        openAgreement();
    };

    return <div>
        <button type="button" className="seller-nav-focus seller-nav-item seller-business-toggle"
            aria-label={title} aria-expanded={owner ? open : undefined} aria-controls={owner ? menuId : undefined}
            aria-haspopup={owner ? undefined : 'dialog'}
            onClick={() => {
                if (!owner) return showAgreement();
                if (!open) business.preloadLocations();
                if (collapsed) expandSidebar();
                setExpanded(!open);
            }}>
            <Icon size={19} aria-hidden="true" />
            {collapsed ? <span className="seller-nav-tooltip" aria-hidden="true">{title}</span> :
                <span className="flex-1">{title}</span>}
            {needsSignature && <span className="seller-signature-dot" aria-hidden="true" />}
            {owner && !collapsed && <ChevronDown size={16} aria-hidden="true" className={open ? 'rotate-180' : ''} />}
        </button>
        {owner && <div id={menuId} hidden={!open} className="seller-business-links">
            <NavLink className="seller-nav-focus" to="/seller/locations" onClick={closeDrawer}>
                <MapPin size={16} aria-hidden="true" /> All locations
            </NavLink>
            <button type="button" className="seller-nav-focus" aria-haspopup="dialog" onClick={showAgreement}>
                <FileSignature size={16} aria-hidden="true" /> {label}
            </button>
        </div>}
    </div>;
}

function SellerNavigationList({ activeView, collapsed = false, items, onSelect, business, expandSidebar, closeDrawer }) {
    return (
        <nav aria-label="Seller sections" className="grid gap-1">
            {items.map(({ id, label, icon, badge, badgeLabel }) => {
                const Icon = icon;
                const current = activeView === id;

                return (
                    <button
                        key={id}
                        type="button"
                        aria-current={current ? 'page' : undefined}
                        aria-label={badge > 0 ? `${label}, ${badge} ${badgeLabel}` : label}
                        onClick={() => onSelect(id)}
                        className={`seller-nav-focus seller-nav-item relative flex min-h-11 items-center gap-3 rounded-full text-left text-[0.9375rem] transition-colors ${collapsed ? 'justify-center' : 'px-3'} ${current ? 'bg-[var(--ui-inset)] font-semibold text-[var(--ui-text)]' : 'text-[var(--ui-muted)] hover:bg-[var(--ui-inset)] hover:text-[var(--ui-text)]'}`}
                    >
                        <Icon size={19} aria-hidden="true" className="shrink-0" />
                        {!collapsed && <span className="flex-1">{label}</span>}
                        {badge > 0 && (
                            <span aria-hidden="true" className={`seller-nav-badge ${collapsed ? 'absolute -right-1 -top-0.5' : ''}`}>
                                {collapsed && badge > 99 ? '99+' : badge}
                            </span>
                        )}
                        {collapsed && <span className="seller-nav-tooltip" aria-hidden="true">{label}</span>}
                    </button>
                );
            })}
            {business && !business.inHeader && <BusinessMenu business={business} collapsed={collapsed}
                expandSidebar={expandSidebar} closeDrawer={closeDrawer} />}
        </nav>
    );
}

export default function SellerNavigation({
    children, items, activeView, onSelect, business, storeDetails, userProfile, wsConnected, orderSyncFailed, canLaunchPos, onRefresh,
}) {
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const connection = orderSyncFailed ? 'Sync failed' : wsConnected ? 'Live' : 'Offline';
    const refresh = async () => {
        setRefreshing(true);
        try {
            await onRefresh();
        } finally {
            setRefreshing(false);
        }
    };
    const drawerRef = useRef(null);
    const triggerRef = useRef(null);
    const current = items.find(item => item.id === activeView);
    const storeType = storeDetails?.store_type === 'SHOP' ? 'Shop' : 'Restaurant';

    useEffect(() => {
        const desktop = window.matchMedia('(min-width: 64rem)');
        const handleDrawerOpen = (event) => {
            if (event.detail === 'more') drawerRef.current?.close();
        };
        const handleResize = (event) => {
            if (event.matches) drawerRef.current?.close();
        };

        window.addEventListener('app:drawer-open', handleDrawerOpen);
        desktop.addEventListener('change', handleResize);
        return () => {
            window.removeEventListener('app:drawer-open', handleDrawerOpen);
            desktop.removeEventListener('change', handleResize);
        };
    }, []);

    const openDrawer = () => {
        const drawer = drawerRef.current;
        if (!drawer || drawer.open) return;

        window.dispatchEvent(new CustomEvent('app:drawer-open', { detail: 'seller' }));
        drawer.showModal();
        setDrawerOpen(true);
    };

    return (
        <div className={items.length > 1 ? "seller-shell no-print grid w-full gap-4 lg:gap-10" : "no-print w-full"} data-collapsed={collapsed}>
            {items.length > 1 && <aside className="seller-sidebar hidden self-start lg:block" aria-label="Seller dashboard">
                <div className={`mb-2 flex items-center gap-2 pb-2 ${collapsed ? 'justify-center' : 'justify-between pl-3'}`}>
                    {!collapsed && <span className="text-sm font-semibold">Seller dashboard</span>}
                    <button
                        type="button"
                        aria-controls="seller-desktop-sections"
                        aria-expanded={!collapsed}
                        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        onClick={() => setCollapsed(value => !value)}
                        className={`seller-nav-item relative ${navigationButton}`}
                    >
                        {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
                        <span className="seller-nav-tooltip" aria-hidden="true">{collapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
                    </button>
                </div>
                <div id="seller-desktop-sections">
                    <SellerNavigationList items={items} activeView={activeView} collapsed={collapsed} onSelect={onSelect}
                        business={business} expandSidebar={() => setCollapsed(false)} />
                </div>
            </aside>}

            <div className="min-w-0">
                <header className={business?.locationsActive ? undefined : 'mb-4 flex flex-wrap items-center justify-between gap-3 lg:mb-6 lg:gap-4'}>
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                        {items.length > 1 && <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-controls="seller-mobile-sections"
                            aria-expanded={drawerOpen}
                            aria-label="Open Seller navigation"
                            className={activeView === 'TEAM'
                                ? 'seller-nav-focus relative grid size-11 shrink-0 place-items-center rounded-full bg-ui-inset lg:hidden'
                                : 'seller-floating-menu lg:hidden'}
                            onClick={openDrawer}
                            ref={triggerRef}
                        >
                            <Menu size={20} aria-hidden="true" />
                            {business?.needsSignature && <span className="seller-signature-dot" aria-hidden="true" />}
                        </button>}
                        {!business?.locationsActive && <div className="min-w-0 flex-1">
                            <h1 className="break-words text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{current?.label ?? 'Seller dashboard'}</h1>
                            {!business && storeDetails?.name && (
                                <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-[var(--ui-muted)]">
                                    <Store size={14} aria-hidden="true" className="shrink-0" />
                                    <StoreName truncate business={storeDetails.is_business}>{storeDetails.name}</StoreName>
                                    {storeDetails.store_type && <span className="hidden shrink-0 sm:inline">· {storeType}</span>}
                                </p>
                            )}
                        </div>}
                    </div>
                    {!business?.locationsActive && <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
                        {canLaunchPos && (
                            <a href="/seller/pos" aria-label="Launch POS" className="seller-nav-focus inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--ui-primary)] px-3 text-sm font-semibold text-[var(--ui-on-primary)] hover:opacity-85 sm:px-4">
                                <ListOrdered size={17} aria-hidden="true" />
                                {activeView === 'TEAM' ? <span><span className="max-[26rem]:hidden">Launch </span>POS</span> : 'Launch POS'}
                            </a>
                        )}
                        <button
                            type="button"
                            title="Refresh dashboard"
                            aria-label={`Refresh dashboard, ${connection}`}
                            className="seller-nav-focus seller-nav-connection min-h-11 shrink-0 rounded-full px-3"
                            data-live={wsConnected && !orderSyncFailed}
                            disabled={refreshing}
                            aria-busy={refreshing}
                            onClick={refresh}
                        >
                            <RefreshCw size={17} aria-hidden="true" className={refreshing ? 'motion-safe:animate-spin' : undefined} />
                            <span role="status">{connection}</span>
                        </button>
                    </div>}
                </header>

                {children}
            </div>

            <dialog
                id="seller-mobile-sections"
                ref={drawerRef}
                aria-labelledby="seller-navigation-title"
                className="seller-nav-drawer"
                onClose={() => {
                    setDrawerOpen(false);
                    if (triggerRef.current?.getClientRects().length) triggerRef.current.focus();
                }}
                onClick={(event) => {
                    if (event.target === event.currentTarget) event.currentTarget.close();
                }}
            >
                <div className="flex min-h-full flex-col p-4">
                    <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--ui-border)] pb-3">
                        <div className="flex min-w-0 items-center gap-2">
                            <LayoutDashboard size={19} className="shrink-0" aria-hidden="true" />
                            <h2 id="seller-navigation-title" className="text-base font-semibold">Seller dashboard</h2>
                        </div>
                        <button
                            type="button"
                            aria-label="Close Seller navigation"
                            onClick={() => drawerRef.current?.close()}
                            className={`${navigationButton} shrink-0`}
                        >
                            <X size={19} aria-hidden="true" />
                        </button>
                    </div>
                    <SellerNavigationList items={items} activeView={activeView} business={business}
                        closeDrawer={() => drawerRef.current?.close()}
                        onSelect={id => {
                            onSelect(id);
                            drawerRef.current?.close();
                        }} />
                    {(storeDetails?.name || userProfile?.username) && (
                        <div className="mt-auto pt-4">
                            <div className="break-words border-t border-[var(--ui-border)] p-3 text-sm text-[var(--ui-muted)]">
                                {storeDetails?.name && <p className="mb-1 font-semibold text-[var(--ui-text)]"><StoreName business={storeDetails.is_business}>{storeDetails.name}</StoreName></p>}
                                {userProfile?.username && <p>{userProfile.role} · @{userProfile.username}</p>}
                            </div>
                        </div>
                    )}
                </div>
            </dialog>
        </div>
    );
}
