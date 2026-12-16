import { LanguagePicker } from './LanguagePicker'
import { useLanguage } from './useLanguage'
import { sellerLink, sellerPages } from './utils/sellerPages';
import { ListSkeleton, PageSkeleton } from './components/LoadingSkeleton';
import { productReference } from './utils/publicLinks';
import { StoreName } from './components/SellerBadge';
import { workspaceLinks } from './components/workspaceLinks';
import { useBillingLive } from './hooks/useBillingLive';
import SellerBilling from './components/SellerBilling';
import NotificationCenter from './components/NotificationCenter';
import MobileCart from './components/MobileCart';
import { SeasonProvider } from './components/SeasonContext';
import { SeasonalMark, SeasonalWordmark } from './components/SeasonalMark';
import chapuuHome from './assets/chapuu-home.svg';
import ProductPage from './pages/ProductPage';
import DesktopCart from './components/DesktopCart';
import CollectionPage from './pages/CollectionPage';
import { searchLink } from './utils/discovery';
import { useLocation as useGeoLocation } from './hooks/useLocation';
import { useState, useEffect, useRef, useLayoutEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAppStore } from './store/useStore';

// Static imports for common/lightweight pages (always needed)
import Login, { SignedOut } from './pages/Login';
import Signup from './pages/Signup';
import Checkout from './pages/Checkout';
import GlobalCart from './pages/GlobalCart';
import OrderConfirmation from './pages/OrderConfirmation';
import OrderTracker from './pages/OrderTracker';
import ScanHandler from './pages/ScanHandler';
import CustomerDashboard from './pages/CustomerDashboard';
import CustomerOrders from './pages/CustomerOrders';
import DiscoverPage from './pages/DiscoverPage';
import SearchPage from './pages/SearchPage';
import FAQ from './pages/FAQ';
import TermsAndConditions from './pages/TermsAndConditions';
import ReservationForm from './pages/ReservationForm';

// Lazy imports for heavy role-specific pages (loaded on demand)
const BusinessAgreement = lazy(() => import('./components/BusinessAgreement'));
const BusinessDashboard = lazy(() => import('./pages/BusinessDashboard'));
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const MenuBuilder = lazy(sellerPages.get('/seller/menu'));
const SellerAnalytics = lazy(sellerPages.get('/seller/analytics'));
const DeliveryDashboard = lazy(() => import('./pages/staff/DeliveryDashboard'));
const InventoryDashboard = lazy(sellerPages.get('/seller/inventory'));
const ReservationManager = lazy(sellerPages.get('/seller/reservations'));
const TableQRCodes = lazy(sellerPages.get('/seller/qrcodes'));
const TVSettings = lazy(sellerPages.get('/seller/tv'));
const PublicDisplay = lazy(() => import('./pages/PublicDisplay'));
const CustomerProfile = lazy(() => import('./pages/CustomerProfile'));
const PointOfSale = lazy(sellerPages.get('/seller/pos'));
const OrderVerification = lazy(() => import('./pages/OrderVerification'));
const StoreBrandingPrint = lazy(() => import('./pages/admin/StoreBrandingPrint'));
const PrintReceipt = lazy(() => import('./pages/seller/PrintReceipt'));
const StaffPortal = lazy(() => import('./pages/StaffPortal'));

import { ArrowLeft, SlidersHorizontal, Heart, CircleHelp, FileSignature, MapPin, FileText, Utensils, LogOut, ShoppingBag, TerminalSquare, Package, Shield, X, Navigation, BarChart3, ShoppingCart, LayoutGrid, User, ChevronDown, ClipboardList, Search, Sun, Moon } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import apiClient, { setStoreResetFn } from './api/client';
import { LocationModal } from './components/LocationModal';
import { resolveMediaUrl } from './utils/imageUtils';
import { ProfileDropdown } from './components/ProfileDropdown';
import { useTheme } from './hooks/useTheme';

function LegacyStoresRedirect() {
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);
  const type = params.get('type');
  const defaultView = new Map([['RESTAURANT', 'restaurants'], ['SHOP', 'shops'], ['SAVED', 'favorites']]).get(type);
  params.delete('type');
  if (!params.has('view')) params.set('view', defaultView || 'places');
  return <Navigate to={{ pathname: '/', search: '?' + params.toString(), hash }} replace />;
}

function ProtectedRoute({ children, role }) {
  const userRole = useAppStore(state => state.userRole);
  const location = useLocation();
  // A sign-out can clear the store before the router finishes leaving a protected page.
  const signedOut = useAppStore(state => state.signedOut);
  if (!userRole && signedOut && location.key === signedOut) return <Navigate to="/signed-out" replace />;
  if (!userRole) return <Navigate to="/login" state={{ from: location }} replace />;
  if (role && userRole !== role && !(role === 'ADMIN' && userRole === 'SUPERUSER')) {
    return <div className="p-8 text-center text-ui-error-text" role="alert">Access Denied</div>;
  }
  return children;
}

const getBottomNavPaths = (role) => {
  if (role === 'CUSTOMER') {
    return ['/', '/?view=restaurants', '/cart', '/orders', '/reserve'];
  }
  if (['ADMIN', 'SUPERUSER'].includes(role)) return ['/admin'];
  if (role === 'CHEF') return ['/seller'];
  if (role === 'SELLER') {
    return ['/seller', '/seller/menu', '/seller/analytics', '/seller/inventory'];
  }
  if (role === 'ACCOUNTANT') {
    return ['/seller'];
  }
  if (role === 'DELIVERY') {
    return ['/seller', '/delivery'];
  }
  if (role === 'CHAPUUSTAFF') {
    return ['/staff-portal'];
  }
  return [];
};

const getDrawerLinks = (role, storeId) => workspaceLinks(role, storeId)
  .filter(link => role === 'SELLER' || !getBottomNavPaths(role).includes(link.path))
  .map(link => ({ path:link.path, label:link.label, icon: <link.Icon size={20} /> }));

function ThemeToggle({ appearance, choosePreference }) {
  const target = appearance === 'dark' ? 'light' : 'dark';
  const Icon = target === 'light' ? Sun : Moon;
  const label = target === 'light' ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => choosePreference(target)}
      className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-ui-muted hover:bg-ui-inset hover:text-ui-text"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

function useNavigationHeight(property, visible = true) {
  const navRef = useRef(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!visible || !nav) return;

    const root = document.documentElement;
    const update = () => root.style.setProperty(property, `${nav.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(update);
    update();
    observer.observe(nav);
    return () => {
      observer.disconnect();
      root.style.removeProperty(property);
    };
  }, [property, visible]);

  return navRef;
}

function StoreBack() {
  const location = useLocation();
  const navigate = useNavigate();
  if (location.pathname !== '/menu' && !location.pathname.startsWith('/@')) return null;
  return <button type="button" aria-label="Back to stores"
    className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-ui-inset"
    onClick={() => location.state?.fromDiscovery ? navigate(-1) : navigate('/')}>
    <ArrowLeft size={20} />
  </button>;
}

function TopNavigation({ storeId, storeName, storeBusiness, setBellHost, themeSettings, onChooseLocation, setSearchHost }) {
  const { t } = useLanguage();
  const { location: geoLoc, radius: geoRadius, hasLocation } = useGeoLocation();
  const { cart = [], token, userRole } = useAppStore();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const initialQuery = new URLSearchParams(location.search).get('q') || '';

  const searching = location.pathname === '/search';
  const searchSlot = useRef(null);
  useLayoutEffect(() => {
    if (!searching) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const syncHost = () => setSearchHost(desktop.matches ? searchSlot.current : null);
    syncHost();
    desktop.addEventListener('change', syncHost);
    return () => {
      desktop.removeEventListener('change', syncHost);
      setSearchHost(null);
    };
  }, [searching, setSearchHost]);

  const showNavigation = !location.pathname.startsWith('/tv') || scrolled;
  const navRef = useNavigationHeight('--app-top-nav-height', showNavigation);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', handleScroll);
      return () => window.removeEventListener('scroll', handleScroll);
    }
  }, []);

  if (!showNavigation) return null;

  if (userRole === 'SELLER') return (
    <nav ref={navRef} aria-label="Header" className="app-navigation sticky top-0 z-50 flex items-center justify-between gap-3 bg-ui-canvas px-4 py-2 text-ui-text sm:px-8">
      <Link to="/seller" className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap font-black tracking-wider"><SeasonalMark alt="" /><SeasonalWordmark /></Link>
      <div className="flex min-w-0 items-center gap-1 lg:gap-4">
        <div ref={setBellHost} className="hidden shrink-0 has-[[data-unread=true]]:flex lg:flex" />
        <div className="hidden lg:block">
          <ProfileDropdown storeId={storeId} storeName={storeName} storeBusiness={storeBusiness} themeControl={<ThemeToggle {...themeSettings} />} />
        </div>
        <span className="max-w-[50vw] truncate text-sm font-semibold lg:hidden"><StoreName truncate business={storeBusiness}>{storeName}</StoreName></span>
      </div>
    </nav>
  );

  const cartItemsCount = (cart || []).reduce((sum, item) => sum + (item.quantity || 1), 0);

  return (
    <>
      <nav
        ref={navRef}
        aria-label="Header"
        className="app-navigation sticky top-0 z-50 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 bg-ui-canvas px-3 py-2 text-ui-text backdrop-blur-md sm:px-6 md:flex md:h-18 md:justify-between md:gap-4 md:py-0 lg:px-8"
      >
        {/* 1. Left: Brand Logo & Location Dropdown */}
        <div className="contents md:flex md:min-w-0 md:flex-1 md:items-center md:justify-between md:gap-4 lg:flex-none lg:justify-start">
          <div className="col-start-1 row-start-1 flex items-center gap-1">
            <StoreBack />
            <Link to="/" className="group flex shrink-0 cursor-pointer items-center gap-1.5 sm:gap-2.5">
              <SeasonalMark alt="" className="size-7 sm:size-8 md:size-9" />
              <SeasonalWordmark className="text-base sm:text-lg md:text-xl font-black tracking-wider uppercase text-ui-text" />
            </Link>
          </div>

          {/* Location Dropdown */}
          <button 
            onClick={onChooseLocation}
            className="col-start-2 row-start-1 justify-self-end flex min-h-10 min-w-0 max-w-[min(158px,45vw)] shrink cursor-pointer items-center gap-1 rounded-md px-1 text-xs font-semibold text-ui-text sm:gap-1.5 sm:px-3 md:max-w-60"
            title="Choose delivery location & radius"
          >
            <span className="truncate min-w-0">
              {hasLocation ? (geoLoc?.name?.split(',')[0] || geoLoc?.name || "Location") : t('area')}
            </span>
            <span className="location-radius shrink-0 font-medium text-ui-muted">
              {hasLocation && geoRadius ? ` · ${geoRadius} km` : ''}
            </span>
            <ChevronDown size={12} className="text-ui-muted shrink-0" />
          </button>
        </div>

        {searching ? (
          <div ref={searchSlot} className="desktop-search-slot hidden min-w-0 lg:block" />
        ) : (
          <div className="hidden min-w-0 max-w-md flex-1 items-center rounded-full bg-ui-inset text-ui-muted lg:mx-6 lg:flex">
            <Link to={searchLink(location.search)} aria-label="Search meals and places"
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full pl-4 text-base hover:text-ui-text">
              <Search size={18} className="shrink-0" aria-hidden="true" />
              <span className="truncate">{initialQuery || 'Search meals or places'}</span>
            </Link>
            <Link to={searchLink(location.search)} state={{ showFilters: true }} aria-label="Search filters" title="Search filters"
                className="mr-1 grid size-11 shrink-0 place-items-center rounded-full text-ui-text hover:bg-ui-text/5">
              <SlidersHorizontal size={19} aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* 3. Right: Cart, Theme Toggle, Profile Dropdown (Clean, uncluttered) */}
        <div className="hidden shrink-0 items-center justify-self-end gap-4 lg:flex">
          {cartItemsCount > 0 && (location.pathname === '/' || location.pathname.startsWith('/collections/')) ? (
            <DesktopCart key={location.key} items={cart} />
          ) : (
          <Link
            to="/cart"
            aria-label={cartItemsCount > 0 ? `Cart, ${cartItemsCount} items` : 'Cart'}
            aria-current={location.pathname === '/cart' ? 'page' : undefined}
            className="relative grid size-9 shrink-0 place-items-center rounded-full text-ui-muted transition-colors hover:text-ui-text"
          >
            <ShoppingCart size={20} aria-hidden="true" />
            {cartItemsCount > 0 && <CartCount count={cartItemsCount} />}
          </Link>
          )}

          {token && (
            <Link
              to="/favorites"
              aria-label={t('favorites')}
              aria-current={location.pathname === '/favorites' ? 'page' : undefined}
              className="grid size-9 shrink-0 place-items-center rounded-full text-ui-muted transition-colors hover:text-ui-text aria-[current=page]:text-ui-text"
            >
              <Heart size={20} aria-hidden="true" fill={location.pathname === '/favorites' ? 'currentColor' : 'none'} />
            </Link>
          )}

          {token && <div ref={setBellHost} className="flex items-center" />}
          {token ? (
            <div className={userRole === 'CUSTOMER' ? 'hidden lg:block' : undefined}>
              <ProfileDropdown storeId={storeId} storeName={storeName} storeBusiness={storeBusiness} themeControl={<ThemeToggle {...themeSettings} />} />
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <LanguagePicker compact alignEnd />
              <ThemeToggle {...themeSettings} />
              <Link 
                to="/login"
                className="px-3.5 py-1.5 text-xs font-semibold text-ui-muted hover:text-ui-text"
              >
                {t('signIn')}
              </Link>
              <Link 
                to="/register"
                className="px-4 py-1.5 rounded-full bg-ui-primary text-ui-on-primary text-xs font-bold hover:opacity-90 transition-opacity shadow-xs"
              >
                {t('create')}
              </Link>
            </div>
          )}
        </div>
      </nav>

    </>
  );
}

function CartCount({ count }) {
  return (
    <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-4 rounded-full border border-ui-error-border bg-ui-error-bg px-0.5 text-center text-xs font-bold leading-4 text-ui-error-text">
      {count}
    </span>
  );
}

const dashboardLink = { path: '/seller', label: 'Home', Icon: TerminalSquare };
const merchantLinks = [
  dashboardLink,
  { path: '/seller/menu', label: 'Menu', Icon: Utensils },
  { path: '/seller/analytics', label: 'Stats', Icon: BarChart3 },
  { path: '/seller/inventory', label: 'Stock', Icon: Package },
];

function ChapuuHomeIcon({ size }) {
  const mask = `url("${chapuuHome}") center / contain no-repeat`;
  return <span aria-hidden="true" className="block bg-current"
    style={{ width: size, height: size, mask, WebkitMask: mask }} />;
}

function BottomNav({ liveOrder, moreMenuOpen, onToggleMore, moreTrigger }) {
  const { t } = useLanguage();
  const { userRole, currentUser, cart = [] } = useAppStore();
  const customer = userRole === 'CUSTOMER';
  const picture = resolveMediaUrl(currentUser?.profile_picture);
  const [failedImage, setFailedImage] = useState('');
  const initial = (currentUser?.first_name || currentUser?.username || 'Y')[0].toUpperCase();
  const count = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const { pathname, search } = useLocation();
  const navRef = useNavigationHeight('--app-bottom-nav-height');
  const isSearch = pathname === '/search' || (pathname === '/' && new URLSearchParams(search).has('q'));

  let links = [];
  if (!userRole || userRole === 'CUSTOMER') {
    links = [
      { path: '/', label: t('home'), Icon: ChapuuHomeIcon },
      { path: '/search', label: t('search'), Icon: Search },
    ];
    if (customer) links.push(
      { path: '/cart', label: t('cart'), Icon: ShoppingCart },
      { path: '/orders', label: t('orders'), Icon: ShoppingBag },
    );
  } else if (['ADMIN', 'SUPERUSER'].includes(userRole)) {
    links = [
      { path: '/admin', label: 'Admin', Icon: Shield },
      { ...dashboardLink, label: 'Seller' },
      { path: '/profile', label: t('profile'), Icon: User },
    ];
  } else if (userRole === 'CHEF') {
    links = [{ ...dashboardLink, label: 'Kitchen' }];
  } else if (userRole === 'SELLER') {
    links = merchantLinks;
  } else if (userRole === 'ACCOUNTANT') {
    links = [dashboardLink];
  } else if (userRole === 'DELIVERY') {
    links = [dashboardLink, { path: '/delivery', label: 'Deliveries', Icon: Navigation }];
  } else if (userRole === 'CHAPUUSTAFF') {
    links = [
      { path: '/', label: 'Discover', Icon: ChapuuHomeIcon },
      { path: '/staff-portal', label: 'Staff Portal', Icon: ClipboardList },
      { path: '/profile', label: t('profile'), Icon: User },
    ];
  }

  const navItem = 'flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-0.5 text-xs leading-tight transition-colors';
  const activeItem = 'font-bold text-ui-text [&_svg]:stroke-[2.5]';
  const defaultItem = 'text-ui-muted hover:bg-ui-inset hover:text-ui-text';

  return (
    <nav
      ref={navRef}
      aria-label="Mobile navigation"
      className="app-navigation bottom-nav fixed inset-x-0 bottom-0 z-50 flex items-center justify-around bg-ui-canvas px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden"
    >
      {links.map((link) => {
        const { path, label, Icon } = link;
        const active = path === '/search'
          ? isSearch
          : path === '/orders' && pathname.startsWith('/order/') || pathname === path && (path !== '/' || !isSearch || userRole === 'CHAPUUSTAFF');
        return (
          <Link
            key={path}
            {...sellerLink(path)}
            to={path === '/search' && pathname === '/' ? searchLink(search) : path}
            aria-label={path === '/orders' && liveOrder ? 'Orders, live order' : path === '/cart' && count ? 'Cart, ' + count + ' items' : undefined}
            aria-current={active ? 'page' : undefined}
            className={`${navItem} ${active ? activeItem : defaultItem}`}
          >
            <span className="relative">
              <Icon size={20} aria-hidden="true" />
              {path === '/orders' && liveOrder && (
                <span className="absolute -right-1 -top-0.5 size-2.5 rounded-full bg-ui-canvas p-px" aria-hidden="true">
                  <span className="absolute inset-px rounded-full bg-emerald-500 motion-safe:animate-ping" />
                  <span className="relative block size-full rounded-full bg-emerald-500" />
                </span>
              )}
              {path === '/cart' && count > 0 && <CartCount count={count} />}
            </span>
            {label}
          </Link>
        );
      })}
      <button
        ref={moreTrigger}
        type="button"
        onClick={onToggleMore}
        aria-expanded={moreMenuOpen}
        aria-controls={moreMenuOpen ? 'app-more-drawer' : undefined}
        aria-haspopup="dialog"
        className={`${navItem} ${moreMenuOpen || (customer && pathname === '/profile') || pathname === '/favorites' ? activeItem : defaultItem}`}
      >
        {customer ? (
          <>
            {picture && picture !== failedImage
              ? <img src={picture} alt="" onError={() => setFailedImage(picture)} className="size-6 rounded-full object-cover" />
              : <span aria-hidden="true" className="grid size-6 place-items-center rounded-full bg-ui-primary text-xs font-bold text-ui-on-primary">{initial}</span>}
            {t('you')}
          </>
        ) : !userRole ? <><User size={20} aria-hidden="true" /> {t('you')}</> : <><LayoutGrid size={20} aria-hidden="true" /> {t('more')}</>}
      </button>
    </nav>
  );
}

function BottomDrawer({ onClose, onAgreement, storeId, themeSettings }) {
  const { t } = useLanguage();
  const { userRole, token, cart, clearAuth, currentUser } = useAppStore();
  const cartCount = (cart || []).reduce((sum, item) => sum + (item.quantity || 1), 0);
  const navigate = useNavigate();
  const location = useLocation();
  const drawer = useRef(null);
  const canOpenProfile = token && !['CHAPUUSTAFF', 'ADMIN', 'SUPERUSER'].includes(userRole);
  const displayName = [currentUser?.first_name, currentUser?.last_name].filter(Boolean).join(' ') || currentUser?.username || 'Your account';
  const picture = resolveMediaUrl(currentUser?.profile_picture);
  const [failedPicture, setFailedPicture] = useState('');
  const accountLinks = userRole === 'SELLER' ? [
    { path: '/profile', label: 'Profile & settings', icon: <User size={20} /> },
  ] : [
    ...(token && userRole !== 'CUSTOMER' ? [{path:'/orders', label:'Orders & tracking', icon:<ShoppingBag size={20}/>}] : []),
    ...(token ? [{ path: '/favorites', label: t('favorites'), icon: <Heart size={20} /> }] : []),
    ...(userRole === 'CUSTOMER' ? [] : [{ path: '/cart', label: t('cart'), icon: <ShoppingCart size={20} />, count: cartCount }]),
  ];
  const groups = [
    ...(userRole === 'SELLER' && currentUser?.is_business ? [{
      heading: 'Business', links: [
        { path: '/seller/locations', label: 'All locations', icon: <MapPin size={20} /> },
        { label: 'Business agreement', icon: <FileSignature size={20} />, dialog: onAgreement },
      ],
    }] : []),
    { heading: 'Workspace', links: getDrawerLinks(userRole, storeId) },
    ...(userRole && !['CUSTOMER', 'SELLER'].includes(userRole) ? [
      { heading: 'Discover', links: [{ path: '/search', label: 'Search meals and places', icon: <Search size={20} /> }] },
    ] : []),
    { heading: token ? 'Account' : 'Shopping', links: accountLinks },
    ...(currentUser?.billing_paused ? [{ heading: 'Seller account', links: [
      { path: '/renew', label: 'Renew seller access', icon: <ShoppingBag size={20} /> }
    ] }] : []),
    { heading: 'Preferences', footer: <LanguagePicker drawer />, links: [
      { label: 'Dark mode', icon: <Moon size={20} />,
        action: () => themeSettings.choosePreference(themeSettings.appearance === 'dark' ? 'light' : 'dark') },
    ] },
    { heading: 'Support', links: [
      { path: '/faq', label: 'Help & support', icon: <CircleHelp size={20} /> },
      { path: '/terms', label: 'Terms & conditions', icon: <FileText size={20} /> },
    ] },
  ];

  useLayoutEffect(() => {
    const dialog = drawer.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const handleLogout = () => {
    onClose();
    clearAuth(location.key);
    navigate('/signed-out', { replace: true });
  };

  return (
    <dialog
      ref={drawer}
      id="app-more-drawer"
      aria-labelledby="app-more-heading"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientY < bounds.top || event.clientX < bounds.left || event.clientX > bounds.right) onClose();
      }}
      className="app-drawer fixed inset-x-0 bottom-0 top-auto mx-auto my-0 max-h-[92dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl bg-ui-panel px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ui-text sm:px-7"
    >
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-ui-panel pt-4">
        <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-ui-muted/30" />
        <h2 id="app-more-heading" className="min-w-0 truncate text-xl font-bold tracking-tight">
          {canOpenProfile ? (
            <Link to="/profile" onClick={onClose} aria-label={`View profile for ${displayName}`}
              className="flex min-w-0 items-center gap-3 rounded-full p-2 hover:bg-ui-inset">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ui-primary text-sm text-ui-on-primary">
                {picture && picture !== failedPicture ? (
                  <img src={picture} alt="" className="size-full rounded-full object-cover" onError={() => setFailedPicture(picture)} />
                ) : displayName.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-base">{displayName}</span>
                {currentUser?.username && <span className="block truncate text-sm font-normal text-ui-muted">@{currentUser.username}</span>}
              </span>
            </Link>
          ) : token ? 'More' : 'Welcome to Chapuu'}
        </h2>
        <button type="button" aria-label="Close menu" onClick={onClose}
          className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ui-muted hover:bg-ui-inset">
          <X size={19} />
        </button>
      </header>
      {currentUser?.billing_paused && <p className="text-sm font-medium text-ui-error-text">Seller account expired</p>}
      {!token && <>
        <p className="text-sm text-ui-muted">{t('loginIntro')}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-center text-sm font-semibold">
          <Link to="/login" state={{ from: location }} onClick={onClose}
            className="grid min-h-12 place-items-center rounded-full bg-ui-primary text-ui-on-primary hover:opacity-90">{t('signIn')}</Link>
          <Link to="/register" state={{ from: location }} onClick={onClose}
            className="grid min-h-12 place-items-center rounded-full bg-ui-inset hover:bg-ui-border">{t('create')}</Link>
        </div>
      </>}
      <nav aria-label="Additional tools" className="mt-5 grid gap-4">
        {groups.filter(group => group.links.length).map(group => (
          <section key={group.heading} aria-label={group.heading}>
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wider text-ui-muted">{group.heading}</h3>
            {group.links.map(link => {
              const row = '-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-full px-2 text-left text-[0.9375rem] font-medium hover:bg-ui-inset aria-[current=page]:bg-ui-inset';
              const label = <>
                <span className="shrink-0 text-ui-muted" aria-hidden="true">{link.icon}</span>
                <span className="min-w-0">{link.label}</span>
              </>;
              if (link.dialog) return (
                <button type="button" key={link.label} onClick={link.dialog} className={row} aria-haspopup="dialog">
                  {label}
                </button>
              );
              if (link.action) return (
                <button type="button" key={link.label} onClick={link.action} className={row}
                  role="switch" aria-checked={themeSettings.appearance === 'dark'}>
                  {label}
                  <span aria-hidden="true" className="ml-auto flex h-6 w-10 items-center rounded-full bg-ui-outline p-1 dark:bg-ui-primary">
                    <span className="size-4 rounded-full bg-white transition-transform motion-reduce:transition-none dark:translate-x-4 dark:bg-ui-on-primary" />
                  </span>
                </button>
              );
              return (
                <Link key={link.path} to={link.path} {...sellerLink(link.path)} onClick={onClose} className={row}
                  aria-current={location.pathname === link.path ? 'page' : undefined}>
                  {label}
                  {link.count > 0 && <span className="ml-auto min-w-6 rounded-full bg-ui-inset px-2 text-center text-sm leading-6 tabular-nums">{link.count}</span>}
                </Link>
              );
            })}
            {group.footer}
          </section>
        ))}
      </nav>
      {token && <button type="button" onClick={handleLogout}
        className="-mx-2 mt-2 flex min-h-12 items-center gap-3 rounded-full px-2 text-[0.9375rem] font-medium text-ui-error-text hover:bg-ui-error-bg">
        <LogOut size={20} aria-hidden="true" /> {t('signOut')}
      </button>}
    </dialog>
  );
}

function AppLayout() {
  const { t } = useLanguage();
  const clearAuth = useAppStore(state => state.clearAuth);
  const token = useAppStore(state => state.token);
  const userRole = useAppStore(state => state.userRole);
  const refreshUserRole = useAppStore(state => state.refreshUserRole);
  const businessOwner = useAppStore(state => state.currentUser?.is_business);
  const assignedStore = useAppStore(state => state.currentUser?.employed_store);
  const workspaceKey = userRole + ':' + (assignedStore ?? 'none');
  useBillingLive(token, workspaceKey);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [mobileAgreement, setMobileAgreement] = useState(false);
  const [searchHost, setSearchHost] = useState(null);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);
  const [bellHost, setBellHost] = useState(null);
  const [liveOrderAccount, setLiveOrderAccount] = useState(null);
  const [ownedStore, setOwnedStore] = useState(null);
  const branchAdmin = useAppStore(state => state.currentUser?.branch_admin_for);
  const accountId = useAppStore(state => state.currentUser?.id);
  // Undefined while the account lookup is pending, null if a tool needs to retry it.
  const activeStore = ownedStore && ownedStore.accountId === accountId && ownedStore.role === userRole
    ? (ownedStore.id ? ownedStore : null) : undefined;
  const storeId = activeStore?.id ?? null;
  function updateStoreProfile(data) {
    setOwnedStore(current => current && current.accountId === accountId && current.id === data.id
      ? { ...current, name: data.name, store_type: data.store_type, is_business: data.is_business }
      : current);
  }
  const themeSettings = useTheme();
  const moreTrigger = useRef(null);
  const location = useLocation();

  useEffect(() => {
    if (!moreMenuOpen) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMoreMenuOpen(false);
    };
    const closeForSeller = (event) => {
      if (event.detail === 'seller') setMoreMenuOpen(false);
    };
    desktop.addEventListener('change', closeOnDesktop);
    window.addEventListener('app:drawer-open', closeForSeller);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      window.removeEventListener('app:drawer-open', closeForSeller);
    };
  }, [moreMenuOpen]);

  function closeMore() {
    setMoreMenuOpen(false);
    requestAnimationFrame(() => moreTrigger.current?.focus());
  }

  function openMore() {
    window.dispatchEvent(new CustomEvent('app:drawer-open', { detail: 'more' }));
    setMoreMenuOpen(true);
  }

  useEffect(() => {
    refreshUserRole();
  }, [refreshUserRole]);

  const paused = useAppStore(state => state.currentUser?.billing_paused);
  useEffect(() => {
    if (!token) return;
    const refresh = () => { if (!document.hidden) refreshUserRole(); };
    const onSignOut = event => {
      if ((event.key === 'access_token' || event.key === null) && !localStorage.getItem('access_token')) {
        clearAuth(true);
      }
    };
    window.addEventListener('storage', onSignOut);
    const timer = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('storage', onSignOut);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [token, refreshUserRole, clearAuth]);

  useEffect(() => {
    setStoreResetFn(clearAuth);
  }, [clearAuth]);

  useEffect(() => {
    if (!token || userRole !== 'SELLER') return;
    const controller = new AbortController();
    apiClient.get('/stores/my_store/', { signal: controller.signal }).then(({ data }) => {
      if (!controller.signal.aborted) setOwnedStore({ id: data?.id, public_id: data?.public_id, name: data?.name, store_type: data?.store_type, is_business: data?.is_business, accountId, role: userRole });
    }).catch(error => {
      if (controller.signal.aborted) return;
      setOwnedStore({ accountId, role: userRole });
      console.error('Failed to fetch my store', error);
    });
    return () => controller.abort();
  }, [token, userRole, accountId, businessOwner]);

  const isWebView = typeof window !== 'undefined' && (window.navigator.userAgent.includes('ChapuuMobile') || !!window.ReactNativeWebView);
  useEffect(() => {
    if (isWebView) {
      document.body.classList.add('is-webview');
    } else {
      document.body.classList.remove('is-webview');
    }
  }, [isWebView]);

  // Bidirectional state synchronization with native container
  const lastSyncedCart = useRef(JSON.stringify(useAppStore.getState().cart));
  const lastSyncedToken = useRef(useAppStore.getState().token);
  const lastSyncedRole = useRef(useAppStore.getState().userRole);
  const lastSyncedLocation = useRef(JSON.stringify(useAppStore.getState().userLocation));
  const lastSyncedSavedStores = useRef(JSON.stringify(useAppStore.getState().savedStores));

  useEffect(() => {
    if (isWebView && window.ReactNativeWebView) {
      // 1. Subscribe to local Zustand changes and post to native container
      const unsubscribe = useAppStore.subscribe((state) => {
        if (window.__isSyncingFromNative) {
          // Bypasses sending STORAGE_UPDATE back if this change was triggered by native STATE_SYNC!
          return;
        }

        const cartStr = JSON.stringify(state.cart);
        const locStr = JSON.stringify(state.userLocation);
        const savedStr = JSON.stringify(state.savedStores);
        const hasCartChanged = cartStr !== lastSyncedCart.current;
        const hasTokenChanged = state.token !== lastSyncedToken.current;
        const hasRoleChanged = state.userRole !== lastSyncedRole.current;
        const hasLocationChanged = locStr !== lastSyncedLocation.current;
        const hasSavedChanged = savedStr !== lastSyncedSavedStores.current;

        if (hasCartChanged || hasTokenChanged || hasRoleChanged || hasLocationChanged || hasSavedChanged) {
          lastSyncedCart.current = cartStr;
          lastSyncedToken.current = state.token;
          lastSyncedRole.current = state.userRole;
          lastSyncedLocation.current = locStr;
          lastSyncedSavedStores.current = savedStr;

          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'STORAGE_UPDATE',
            payload: { state }
          }));
        }
      });

      // 2. Listen to native container updates and update local Zustand store
      const handleNativeMessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'STATE_SYNC') {
            const { state } = message.payload;
            if (state) {
              const incomingCartStr = JSON.stringify(state.cart);
              const incomingLocStr = JSON.stringify(state.userLocation);
              const incomingSavedStr = JSON.stringify(state.savedStores);
              
              const hasTokenChanged = state.token !== lastSyncedToken.current;
              const hasRoleChanged = state.userRole !== lastSyncedRole.current;
              const hasCartChanged = incomingCartStr !== lastSyncedCart.current;
              const hasLocationChanged = incomingLocStr !== lastSyncedLocation.current;
              const hasSavedChanged = incomingSavedStr !== lastSyncedSavedStores.current;

              if (hasTokenChanged || hasRoleChanged || hasCartChanged || hasLocationChanged || hasSavedChanged) {
                lastSyncedToken.current = state.token;
                lastSyncedRole.current = state.userRole;
                lastSyncedCart.current = incomingCartStr;
                lastSyncedLocation.current = incomingLocStr;
                lastSyncedSavedStores.current = incomingSavedStr;

                window.__isSyncingFromNative = true;
                useAppStore.setState({
                  token: state.token,
                  userRole: state.userRole,
                  cart: state.cart || [],
                  userLocation: state.userLocation || { lat: null, lng: null, name: null, granted: false },
                  savedStores: state.savedStores || []
                });
                window.__isSyncingFromNative = false;
              }
            }
          }
        } catch {
          // Ignore messages outside the native bridge protocol.
        }
      };

      window.addEventListener('message', handleNativeMessage);
      document.addEventListener('message', handleNativeMessage);

      return () => {
        unsubscribe();
        window.removeEventListener('message', handleNativeMessage);
        document.removeEventListener('message', handleNativeMessage);
      };
    }
  }, [isWebView]);

  const background = location.pathname.startsWith('/products/') ? location.state?.background : null;
  const isPrintBrandingPage = location.pathname.startsWith('/admin/print-branding/');
  const isPOSPage = location.pathname.startsWith('/seller/pos');
  const authScreen = ['/login', '/register', '/signed-out'].includes(location.pathname);
  const bareDisplay = location.pathname.startsWith('/tv');
  const hideNavigation = isPrintBrandingPage || isWebView || isPOSPage || authScreen || bareDisplay;
  const minimalHeader = ['CHEF', 'ACCOUNTANT', 'DELIVERY', 'ADMIN', 'SUPERUSER', 'CHAPUUSTAFF'].includes(userRole) || authScreen || (isWebView && !isPOSPage && !isPrintBrandingPage && !bareDisplay);
  const minimalRef = useNavigationHeight('--app-top-nav-height', minimalHeader);

  if (token && userRole === 'CUSTOMER' && /^\/(seller|admin|staff-portal|delivery)(\/|$)/.test(location.pathname)) {
    return <Navigate to={paused ? '/renew' : '/'} replace />;
  }
  const merchant = Boolean(token && userRole === 'SELLER');
  const sharedProduct = merchant && location.pathname.match(/^\/products\/([^/]+)\/?$/);
  if (sharedProduct) {
    return <Navigate to="/seller/menu" state={{ sharedProductId: productReference(sharedProduct[1]) }} replace />;
  }
  if (merchant && !/^\/(seller(?:\/.*)?|profile|renew|faq|terms|tv(?:\/[0-9a-f-]+)?|verify\/order\/[0-9a-f-]+)\/?$/.test(location.pathname)) {
    return <Navigate to="/seller" replace />;
  }

  const platform = userRole === 'ADMIN' || userRole === 'SUPERUSER';
  const onboarding = userRole === 'CHAPUUSTAFF';
  if (token && (platform || onboarding || ['CHEF', 'ACCOUNTANT', 'DELIVERY'].includes(userRole))) {
    const driver = userRole === 'DELIVERY';
    const workspace = platform ? '/admin' : onboarding ? '/staff-portal' : driver ? '/delivery' : '/seller';
    const printing = platform && location.pathname.startsWith('/admin/print-branding/');
    const workspaceLabel = userRole === 'SUPERUSER' ? 'Platform owner' : platform ? 'Platform admin' : onboarding ? 'Seller onboarding' : '';
    return (
      <div className="web-interface min-h-screen bg-ui-canvas text-ui-text" key={workspaceKey + ':' + accountId}>
        {!printing && <header ref={minimalRef} className="sticky top-0 z-40 flex items-center gap-2 bg-ui-canvas px-4 py-2 sm:px-8">
          <span className="mr-auto inline-flex items-center gap-2 font-black tracking-wider"><SeasonalMark alt="" /><SeasonalWordmark /></span>
          <span className="hidden max-w-52 truncate text-sm text-ui-muted sm:block">{workspaceLabel}</span>
          {branchAdmin && <Link className="text-sm font-bold" to="/seller/locations">Branch</Link>}
          <span ref={setBellHost} />
          <ThemeToggle {...themeSettings} />
          <button type="button" aria-label="Sign out" title="Sign out"
            className="inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-ui-border bg-ui-inset text-sm font-semibold text-ui-text transition-colors hover:border-ui-error-border hover:bg-ui-error-bg hover:text-ui-error-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus sm:px-4"
            onClick={() => clearAuth(true)}>
            <LogOut size={17} aria-hidden="true" /><span className="hidden sm:inline">Sign out</span>
          </button>
        </header>}
        <Toaster position="bottom-right" toastOptions={{ loading: { icon: null } }} />
        <main className={printing ? undefined : "mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8"}>
          <Suspense fallback={<ListSkeleton label="Loading workspace" />}>
            <Routes>
              {branchAdmin && <Route path="/seller/locations" element={<BusinessDashboard />} />}
              <Route path={workspace} element={platform ? <AdminDashboard /> : onboarding ? <StaffPortal /> : driver ? <DeliveryDashboard /> : <SellerDashboard />} />
              {platform && <Route path="/admin/print-branding/:id" element={<StoreBrandingPrint />} />}
              <Route path="*" element={<Navigate to={workspace} replace />} />
            </Routes>
          </Suspense>
        </main>
        {!printing && accountId && <NotificationCenter accountId={accountId} bellHost={bellHost} workspace={workspace} setLiveOrderAccount={setLiveOrderAccount} />}
      </div>
    );
  }

  return (
    <div className={`flex min-h-screen flex-col ${isPrintBrandingPage || location.pathname.startsWith('/seller/print-receipt/') || location.pathname.startsWith('/tv') ? '' : 'web-interface'}`}>

      {minimalHeader && <header ref={minimalRef} className="sticky top-0 z-40 flex items-center justify-between bg-ui-panel px-4 py-1.5 text-ui-text sm:px-8 sm:py-3">
        <StoreBack />
        <Link to="/" aria-label="Chapuu home" className="inline-flex min-h-10 items-center gap-2 font-black tracking-wider">
          <SeasonalMark alt={authScreen ? '' : 'Chapuu'} />{authScreen && <SeasonalWordmark />}
        </Link>
        {authScreen && <div className="flex items-center gap-2">
          <Link to="/" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold hover:underline">{t('explore')}</Link>
          <ThemeToggle {...themeSettings} />
        </div>}
      </header>}
      {!hideNavigation && <TopNavigation storeId={storeId && (ownedStore.public_id || storeId)} storeBusiness={activeStore?.is_business} storeName={userRole === 'SELLER' && storeId ? ownedStore.name : undefined} setBellHost={setBellHost} setSearchHost={setSearchHost} themeSettings={themeSettings} onChooseLocation={() => setIsLocationModalOpen(true)} />}
      <Toaster
        position="bottom-right"
        containerStyle={{ bottom: 'calc(16px + var(--app-bottom-nav-height, 0px) + max(var(--mobile-cart-space, 0px), var(--inbox-space, 0px)))' }}
        toastOptions={{
          className: 'toast',
          loading: { icon: null },
          style: { background: 'var(--ui-panel)', color: 'var(--ui-text)', border: '1px solid var(--ui-border)' },
          success: { iconTheme: { primary: 'var(--ui-success-text)', secondary: 'var(--ui-success-bg)' } },
          error: { iconTheme: { primary: 'var(--ui-error-text)', secondary: 'var(--ui-error-bg)' } },
        }}
      />

      <main className={
        authScreen ? "auth-screen flex-1" : isPrintBrandingPage || bareDisplay
          ? "flex-1 w-full" 
          : isPOSPage
            ? "flex-1 w-full bg-dark-950 overflow-hidden" 
            : "flex-1 w-full max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8"
      }>
        <Suspense fallback={<PageSkeleton path={(background || location).pathname} businessInHeader={businessOwner && !hideNavigation} />}>
          <Routes location={background || location}>
            {/* Public App Routes */}
            <Route path="/" element={<DiscoverPage />} />
            <Route path="/collections/:collection" element={<CollectionPage />} />
            <Route path="/favorites" element={<ProtectedRoute><DiscoverPage /></ProtectedRoute>} />
            <Route path="/menu" element={<CustomerDashboard />} />
            <Route path="/:storeHandle" element={<CustomerDashboard />} />
            <Route path="/products/:id" element={<ProductPage />} />
            <Route path="/search" element={<SearchPage searchHost={searchHost} onChooseLocation={() => setIsLocationModalOpen(true)} />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/signed-out" element={<SignedOut />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Signup />} />
            <Route path="/terms" element={<TermsAndConditions />} />
            <Route path="/tv/:storeId?" element={<PublicDisplay />} />
            <Route path="/verify/order/:id" element={<OrderVerification />} />

            {/* Customer Routes (Accessible by any authenticated user) */}
            <Route path="/stores" element={<LegacyStoresRedirect />} />

            <Route path="/cart" element={<ProtectedRoute><GlobalCart /></ProtectedRoute>} />
            <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><CustomerOrders /></ProtectedRoute>} />
            <Route path="/order/confirmation/:id" element={<ProtectedRoute><OrderConfirmation /></ProtectedRoute>} />
            <Route path="/order/details/:id" element={<ProtectedRoute><OrderTracker historyView /></ProtectedRoute>} />
            <Route path="/order/track/:id" element={<ProtectedRoute><OrderTracker /></ProtectedRoute>} />
            <Route path="/scan" element={<ProtectedRoute><ScanHandler /></ProtectedRoute>} />
            <Route path="/reserve" element={<ProtectedRoute><ReservationForm /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><CustomerProfile /></ProtectedRoute>} />
            <Route path="/renew" element={<ProtectedRoute>{paused || userRole === 'SELLER' ? <SellerBilling renewal /> : <Navigate to="/" replace />}</ProtectedRoute>} />
            <Route path="/seller" element={<ProtectedRoute role={paused ? 'CUSTOMER' : 'SELLER'}>{paused ? <SellerBilling renewal /> : <SellerDashboard onProfileSaved={updateStoreProfile} businessInHeader={businessOwner && !hideNavigation} />}</ProtectedRoute>} />
            <Route path="/seller/tv" element={<ProtectedRoute role="SELLER"><TVSettings storeId={storeId} /></ProtectedRoute>} />
            <Route path="/seller/locations" element={<ProtectedRoute role="SELLER">{businessOwner === false ? <Navigate to="/seller" replace /> : <SellerDashboard onProfileSaved={updateStoreProfile} businessInHeader={businessOwner && !hideNavigation} />}</ProtectedRoute>} />
            <Route path="/seller/menu" element={<ProtectedRoute role="SELLER"><MenuBuilder key={accountId} activeStoreId={storeId} /></ProtectedRoute>} />
            <Route path="/seller/reservations" element={<ProtectedRoute role="SELLER"><ReservationManager storeId={storeId} /></ProtectedRoute>} />
            <Route path="/seller/inventory" element={<ProtectedRoute role="SELLER"><InventoryDashboard key={accountId} activeStore={activeStore} /></ProtectedRoute>} />
            <Route path="/seller/pos" element={<ProtectedRoute role="SELLER"><PointOfSale key={accountId} activeStore={activeStore} /></ProtectedRoute>} />
            <Route path="/seller/analytics" element={<ProtectedRoute role="SELLER"><SellerAnalytics key={accountId} activeStore={activeStore} /></ProtectedRoute>} />
            <Route path="/seller/qrcodes" element={<ProtectedRoute role="SELLER"><TableQRCodes key={accountId} activeStore={activeStore} /></ProtectedRoute>} />
            <Route path="/orders/:orderId/receipt" element={<ProtectedRoute><PrintReceipt /></ProtectedRoute>} />
            <Route path="/seller/print-receipt/:orderId" element={<ProtectedRoute role="SELLER"><PrintReceipt /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute role="ADMIN"><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/print-branding/:id" element={<ProtectedRoute role="ADMIN"><StoreBrandingPrint /></ProtectedRoute>} />
            <Route path="/staff-portal" element={<ProtectedRoute role="CHAPUUSTAFF"><StaffPortal /></ProtectedRoute>} />

            {/* Delivery Routes */}
            <Route path="/delivery" element={<ProtectedRoute role="DELIVERY"><DeliveryDashboard /></ProtectedRoute>} />
          </Routes>
          {/* Keep the originating list mounted so Back restores focus, filters and scroll. */}
          {background && <Routes><Route path="/products/:id" element={<ProductPage />} /></Routes>}
        </Suspense>
      </main>
      {!merchant && !bareDisplay && <MobileCart />}
      {token && accountId && !authScreen && !bareDisplay && !isPrintBrandingPage && !isPOSPage && !location.pathname.startsWith('/seller/print-receipt/') &&
        <NotificationCenter merchant={merchant} bellHost={bellHost} setLiveOrderAccount={setLiveOrderAccount} key={workspaceKey + ":" + accountId} accountId={accountId} />}
      {!hideNavigation && <BottomNav liveOrder={!!accountId && liveOrderAccount === accountId} moreMenuOpen={moreMenuOpen} onToggleMore={openMore} moreTrigger={moreTrigger} />}
      {!hideNavigation && moreMenuOpen && (
        <BottomDrawer
          onClose={closeMore}
          onAgreement={() => { setMoreMenuOpen(false); setMobileAgreement(true); }}
          storeId={storeId && (ownedStore.public_id || storeId)}
          themeSettings={themeSettings}
        />
      )}
      {merchant && businessOwner && mobileAgreement && (
        <Suspense fallback={<span role="status" className="sr-only">Loading agreement…</span>}>
          <BusinessAgreement refresh={refreshUserRole} close={() => {
            setMobileAgreement(false);
            requestAnimationFrame(() => moreTrigger.current?.focus());
          }} />
        </Suspense>
      )}
      {(!hideNavigation || location.pathname === '/search') && (
        <LocationModal
          isOpen={isLocationModalOpen}
          onClose={() => setIsLocationModalOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <SeasonProvider><AppLayout /></SeasonProvider>
    </Router>
  );
}