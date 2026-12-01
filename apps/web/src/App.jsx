import { useLocation as useGeoLocation } from './hooks/useLocation';
import { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAppStore } from './store/useStore';

// Static imports for common/lightweight pages (always needed)
import Login from './pages/Login';
import Signup from './pages/Signup';
import StoreSelection from './pages/StoreSelection';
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
const SellerDashboard = lazy(() => import('./pages/SellerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const MenuBuilder = lazy(() => import('./pages/seller/MenuBuilder'));
const SellerAnalytics = lazy(() => import('./pages/seller/SellerAnalytics'));
const DeliveryDashboard = lazy(() => import('./pages/staff/DeliveryDashboard'));
const InventoryDashboard = lazy(() => import('./pages/InventoryDashboard'));
const ReservationManager = lazy(() => import('./pages/ReservationManager'));
const TableQRCodes = lazy(() => import('./pages/TableQRCodes'));
const PublicDisplay = lazy(() => import('./pages/PublicDisplay'));
const CustomerProfile = lazy(() => import('./pages/CustomerProfile'));
const PointOfSale = lazy(() => import('./pages/seller/PointOfSale'));
const OrderVerification = lazy(() => import('./pages/OrderVerification'));
const StoreBrandingPrint = lazy(() => import('./pages/admin/StoreBrandingPrint'));
const PrintReceipt = lazy(() => import('./pages/seller/PrintReceipt'));
const StaffPortal = lazy(() => import('./pages/StaffPortal'));

import { Utensils, LayoutDashboard, LogOut, ShoppingBag, TerminalSquare, QrCode, Calendar, Package, Shield, Store, Menu, X, Navigation, Tv, BarChart3, Compass, UtensilsCrossed, HelpCircle, ListOrdered, ShoppingCart, TrendingUp, LayoutGrid, User, ChevronDown, ClipboardList, Sparkles, Moon, Flame, MapPin, Search, Mic, Sun } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import apiClient, { setStoreResetFn } from './api/client';
import { LocationModal } from './components/LocationModal';
import { ProfileDropdown } from './components/ProfileDropdown';

function ProtectedRoute({ children, role }) {
  const userRole = useAppStore(state => state.userRole);
  const location = useLocation();
  if (!userRole) return <Navigate to="/login" state={{ from: location }} replace />;
  if (role && userRole !== role && userRole !== 'ADMIN' && userRole !== 'SUPERUSER') {
    return <div className="p-8 text-center text-red-400">Access Denied</div>;
  }
  return children;
}

const getBottomNavPaths = (role) => {
  if (role === 'CUSTOMER') {
    return ['/', '/stores?type=RESTAURANT', '/cart', '/orders', '/reserve'];
  }
  if (['SELLER', 'ADMIN', 'SUPERUSER', 'CHEF'].includes(role)) {
    return ['/seller', '/seller/menu', '/seller/analytics', '/seller/inventory'];
  }
  if (role === 'ACCOUNTANT') {
    return ['/seller'];
  }
  if (role === 'DELIVERY') {
    return ['/seller', '/delivery'];
  }
  if (role === 'CHAPUUSTAFF') {
    return ['/', '/staff-portal'];
  }
  return [];
};

const getDrawerLinks = (userRole, storeId) => {
  const links = [];
  if (!userRole) return links;

  // Admin / Superuser exclusive
  if (['ADMIN', 'SUPERUSER'].includes(userRole)) {
    links.push({
      path: '/admin',
      label: 'Platform Admin',
      icon: <Shield className="text-purple-400" size={20} />,
      description: 'Global system overview & settings'
    });
  }

  // Seller / Admin / Superuser
  if (['SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole)) {
    links.push(
      {
        path: '/seller',
        label: 'Seller Dashboard',
        icon: <TerminalSquare className="text-amber-500" size={20} />,
        description: 'Live order feeds & queue metrics'
      },
      {
        path: '/seller/reservations',
        label: 'Host / Reservations',
        icon: <Calendar className="text-emerald-500" size={20} />,
        description: 'Floor plans & seated guest sheets'
      },
      {
        path: '/seller/menu',
        label: 'Menu Builder',
        icon: <Utensils className="text-amber-500" size={20} />,
        description: 'Manage products, prices & categories'
      },
      {
        path: '/seller/inventory',
        label: 'Stock / Inventory',
        icon: <Package className="text-blue-500" size={20} />,
        description: 'Inventory levels & stock adjustments'
      },
      {
        path: '/seller/analytics',
        label: 'Analytics',
        icon: <BarChart3 className="text-rose-500" size={20} />,
        description: 'Platform revenue & daily trends'
      },
      {
        path: '/seller/qrcodes',
        label: 'Table QR Codes',
        icon: <QrCode className="text-indigo-500" size={20} />,
        description: 'Generate scan-to-order codes'
      },
      {
        path: `/tv/${storeId || 1}`,
        label: 'Public TV Display',
        icon: <Tv className="text-teal-500" size={20} />,
        description: 'Real-time kitchen order board'
      }
    );
  } else {
    // Specialized staff roles
    if (userRole === 'CHEF') {
      links.push(
        {
          path: '/seller',
          label: 'Kitchen Dashboard',
          icon: <TerminalSquare className="text-amber-500" size={20} />,
          description: 'Live kitchen orders & prep queue'
        },
        {
          path: `/tv/${storeId || 1}`,
          label: 'TV Display',
          icon: <Tv className="text-teal-500" size={20} />,
          description: 'Public kitchen order board'
        }
      );
    }
    if (userRole === 'ACCOUNTANT') {
      links.push({
        path: '/seller',
        label: 'Accounting Center',
        icon: <TerminalSquare className="text-emerald-500" size={20} />,
        description: 'Payment verification & invoices'
      });
    }
    if (userRole === 'DELIVERY') {
      links.push(
        {
          path: '/seller',
          label: 'Driver Dashboard',
          icon: <TerminalSquare className="text-blue-500" size={20} />,
          description: 'Dispatch feeds & order queue'
        },
        {
          path: '/delivery',
          label: 'Driver Dispatch',
          icon: <Navigation className="text-indigo-500" size={20} />,
          description: 'Fulfillment & active deliveries'
        }
      );
    }
  }

  const bottomNavPaths = getBottomNavPaths(userRole);
  return links.filter(link => !bottomNavPaths.includes(link.path));
};

function TopNavigation({ storeId, theme, toggleTheme }) {
  const { location: geoLoc, radius: geoRadius, hasLocation } = useGeoLocation();
  const { cart = [], token } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const isLight = theme === 'light';

  // Sync search input with URL query param 'q'
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q');
    if (q) {
      setSearchQuery(q);
    } else if (location.pathname === '/' && !params.get('q')) {
      setSearchQuery('');
    }
  }, [location.search, location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('scroll', handleScroll);
      return () => window.removeEventListener('scroll', handleScroll);
    }
  }, []);

  const isTvMode = location.pathname.startsWith('/tv');
  if (isTvMode && !scrolled) return null;

  const cartItemsCount = (cart || []).reduce((sum, item) => sum + (item.quantity || 1), 0);

  const handleSearchSubmit = (e) => {
    if (e.key === 'Enter') {
      if (searchQuery.trim()) {
        navigate(`/?q=${encodeURIComponent(searchQuery.trim())}`);
      } else {
        navigate('/');
      }
    }
  };

  return (
    <>
      <nav className={`sticky top-0 z-50 transition-all duration-200 border-b ${
        isLight 
          ? 'bg-white/95 border-neutral-200/80 text-neutral-900 shadow-xs' 
          : 'bg-neutral-950/95 border-neutral-800 text-white'
      } backdrop-blur-md h-16 sm:h-18 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 overflow-hidden`}>
        
        {/* 1. Left: Brand Logo & Dynamic Location Pill */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1 sm:flex-initial">
          <Link to="/" className="flex items-center gap-1.5 sm:gap-2.5 cursor-pointer group shrink-0">
            <img src="/logo.png" alt="Chapuu Logo" className="h-7 sm:h-8 md:h-9 object-contain group-hover:scale-105 transition-transform" />
            <span className="text-base sm:text-lg md:text-xl font-black tracking-wider uppercase text-neutral-900 dark:text-white">CHAPUU</span>
          </Link>

          {/* Dynamic Location Dropdown Pill */}
          <button 
            onClick={() => setIsLocationModalOpen(true)}
            className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer min-w-0 max-w-[170px] sm:max-w-none shrink ${
              hasLocation
                ? 'bg-neutral-100 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-neutral-900 dark:text-white'
                : isLight 
                  ? 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100' 
                  : 'bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800'
            }`}
            title="Choose delivery location & radius"
          >
            <MapPin size={12} className="text-[#EB4D2D] shrink-0" />
            <span className="truncate min-w-0">
              {hasLocation ? (geoLoc?.name?.split(',')[0] || geoLoc?.name || "Location") : "Find Nearby"}
            </span>
            <span className="text-neutral-500 dark:text-neutral-400 shrink-0 font-medium">
              {geoRadius != null ? (
                ` · ${geoRadius}km`
              ) : (
                <>
                  <span className="hidden sm:inline"> · Everywhere</span>
                  <span className="sm:hidden"> · All</span>
                </>
              )}
            </span>
            <ChevronDown size={12} className="text-neutral-400 shrink-0" />
          </button>
        </div>

        {/* 2. Center: Unified Rounded Pill Search Bar */}
        <div className="hidden md:flex flex-1 max-w-md mx-6">
          <div className={`w-full flex items-center gap-2.5 px-4 py-2 rounded-full border transition-all ${
            isLight 
              ? 'bg-neutral-50 border-neutral-200 text-neutral-800 focus-within:border-neutral-900 focus-within:bg-white' 
              : 'bg-neutral-900 border-neutral-800 text-white focus-within:border-neutral-700'
          }`}>
            <Search size={16} className="text-neutral-400 shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchSubmit}
              placeholder="Search meals, spots, categories..."
              className="w-full bg-transparent text-xs font-medium focus:outline-none placeholder:text-neutral-400"
            />
            {searchQuery && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  navigate('/');
                }}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 cursor-pointer shrink-0 ml-1 p-0.5"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* 3. Right: Cart, Theme Toggle, Profile Dropdown (Clean, uncluttered) */}
        <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
          {/* Global Cart Icon with Counter */}
          <Link 
            to="/cart"
            className={`relative p-1.5 sm:p-2 rounded-full border transition-all cursor-pointer shrink-0 ${
              isLight 
                ? 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100' 
                : 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:bg-neutral-800'
            }`}
            title="View Cart"
          >
            <ShoppingBag size={16} />
            {cartItemsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white text-[9px] font-extrabold flex items-center justify-center border-2 border-white dark:border-neutral-950">
                {cartItemsCount}
              </span>
            )}
          </Link>

          {/* Theme Mode Toggle */}
          <button
            onClick={toggleTheme}
            className={`p-1.5 sm:p-2 rounded-full border transition-all cursor-pointer shrink-0 ${
              isLight 
                ? 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:bg-neutral-100' 
                : 'bg-neutral-900 border-neutral-800 text-neutral-200 hover:bg-neutral-800'
            }`}
            title={isLight ? 'Switch to Dark mode' : 'Switch to Light mode'}
          >
            {isLight ? <Moon size={15} /> : <Sun size={15} className="text-neutral-100" />}
          </button>

          {/* Profile Dropdown (Housing Profile, Portal, Admin & Logout) */}
          {token ? (
            <ProfileDropdown isLight={isLight} />
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link 
                to="/login"
                className="px-3.5 py-1.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white"
              >
                Login
              </Link>
              <Link 
                to="/register"
                className="px-4 py-1.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold hover:opacity-90 transition-opacity shadow-xs"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </nav>

      {/* Location Selection Modal */}
      <LocationModal 
        isOpen={isLocationModalOpen} 
        onClose={() => setIsLocationModalOpen(false)} 
      />
    </>
  );
}

function BottomNav({ moreMenuOpen, onToggleMore, theme, toggleTheme }) {
  const { userRole, cart } = useAppStore();
  const location = useLocation();

  const isActive = (path) => {
    const [pathname, search] = path.split('?');
    if (search) return location.pathname === pathname && location.search.includes(search);
    return location.pathname === pathname;
  };

  const hasMore = userRole ? getDrawerLinks(userRole).length > 0 : false;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-dark-950/95 backdrop-blur-md border-t border-white/10 flex items-center justify-around px-2 py-2 safe-area-pb">
      {(!userRole || userRole === 'CUSTOMER') && (
        <>
          <Link to="/" className={`flex flex-col items-center p-2 ${isActive('/') ? 'text-primary-500 font-bold' : 'text-slate-400'}`}>
            <Compass size={20} />
            <span className="text-[10px] mt-1">Home</span>
          </Link>
          <Link to="/?q=" className={`flex flex-col items-center p-2 ${location.search.includes('q=') ? 'text-primary-500 font-bold' : 'text-slate-400'}`}>
            <Search size={20} />
            <span className="text-[10px] mt-1">Search</span>
          </Link>
          <Link to="/cart" className={`flex flex-col items-center p-2 relative ${isActive('/cart') ? 'text-primary-500 font-bold' : 'text-slate-400'}`}>
            <ShoppingCart size={20} />
            {cart && cart.length > 0 && (
              <span className="absolute top-1 right-1 bg-red-500 text-white text-[8px] font-bold px-1 rounded-full">
                {cart.reduce((s, i) => s + i.quantity, 0)}
              </span>
            )}
            <span className="text-[10px] mt-1">Cart</span>
          </Link>
          <Link to="/orders" className={`flex flex-col items-center p-2 ${isActive('/orders') ? 'text-primary-500 font-bold' : 'text-slate-400'}`}>
            <ShoppingBag size={20} />
            <span className="text-[10px] mt-1">Orders</span>
          </Link>
          <Link to={userRole ? '/profile' : '/login'} className={`flex flex-col items-center p-2 ${isActive('/profile') || isActive('/login') ? 'text-primary-500 font-bold' : 'text-slate-400'}`}>
            <User size={20} />
            <span className="text-[10px] mt-1">You</span>
          </Link>
        </>
      )}
      {['SELLER', 'ADMIN', 'SUPERUSER', 'CHEF'].includes(userRole) && (
        <>
          <Link to="/seller" className={`flex flex-col items-center p-2 ${isActive('/seller') ? 'text-primary-500' : 'text-slate-400'}`}><TerminalSquare size={20} /><span className="text-[10px] mt-1">Dashboard</span></Link>
          <Link to="/seller/menu" className={`flex flex-col items-center p-2 ${isActive('/seller/menu') ? 'text-primary-500' : 'text-slate-400'}`}><Utensils size={20} /><span className="text-[10px] mt-1">Menu</span></Link>
          <Link to="/seller/analytics" className={`flex flex-col items-center p-2 ${isActive('/seller/analytics') ? 'text-primary-500' : 'text-slate-400'}`}><BarChart3 size={20} /><span className="text-[10px] mt-1">Analytics</span></Link>
          <Link to="/seller/inventory" className={`flex flex-col items-center p-2 ${isActive('/seller/inventory') ? 'text-primary-500' : 'text-slate-400'}`}><Package size={20} /><span className="text-[10px] mt-1">Stock</span></Link>
          {hasMore && (
            <button onClick={onToggleMore} className={`flex flex-col items-center p-2 transition-colors ${moreMenuOpen ? 'text-primary-500' : 'text-slate-400 hover:text-white'}`}><LayoutGrid size={20} /><span className="text-[10px] mt-1">More</span></button>
          )}
        </>
      )}
      {userRole === 'ACCOUNTANT' && (
        <>
          <Link to="/seller" className={`flex flex-col items-center p-2 ${isActive('/seller') ? 'text-primary-500' : 'text-slate-400'}`}><TerminalSquare size={20} /><span className="text-[10px] mt-1">Dashboard</span></Link>
          {hasMore && (
            <button onClick={onToggleMore} className={`flex flex-col items-center p-2 transition-colors ${moreMenuOpen ? 'text-primary-500' : 'text-slate-400 hover:text-white'}`}><LayoutGrid size={20} /><span className="text-[10px] mt-1">More</span></button>
          )}
        </>
      )}
      {userRole === 'DELIVERY' && (
        <>
          <Link to="/seller" className={`flex flex-col items-center p-2 ${isActive('/seller') ? 'text-primary-500' : 'text-slate-400'}`}><TerminalSquare size={20} /><span className="text-[10px] mt-1">Dashboard</span></Link>
          <Link to="/delivery" className={`flex flex-col items-center p-2 ${isActive('/delivery') ? 'text-primary-500' : 'text-slate-400'}`}><Navigation size={20} /><span className="text-[10px] mt-1">Deliveries</span></Link>
          {hasMore && (
            <button onClick={onToggleMore} className={`flex flex-col items-center p-2 transition-colors ${moreMenuOpen ? 'text-primary-500' : 'text-slate-400 hover:text-white'}`}><LayoutGrid size={20} /><span className="text-[10px] mt-1">More</span></button>
          )}
        </>
      )}
      {userRole === 'CHAPUUSTAFF' && (
        <>
          <Link to="/" className={`flex flex-col items-center p-2 ${isActive('/') ? 'text-primary-500' : 'text-slate-400'}`}><Compass size={20} /><span className="text-[10px] mt-1">Discover</span></Link>
          <Link to="/staff-portal" className={`flex flex-col items-center p-2 ${isActive('/staff-portal') ? 'text-primary-500' : 'text-slate-400'}`}><ClipboardList size={20} /><span className="text-[10px] mt-1">Staff Portal</span></Link>
          <Link to="/profile" className={`flex flex-col items-center p-2 ${isActive('/profile') ? 'text-primary-500' : 'text-slate-400'}`}><User size={20} /><span className="text-[10px] mt-1">Profile</span></Link>
        </>
      )}
    </nav>
  );
}

function BottomDrawer({ isOpen, onClose, storeId, theme, toggleTheme }) {
  const { userRole, clearAuth } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();

  if (!userRole) return null;

  const handleLinkClick = (path) => {
    onClose();
    navigate(path);
  };

  const handleLogout = () => {
    onClose();
    clearAuth();
    navigate('/login');
  };

  const links = getDrawerLinks(userRole, storeId);
  if (links.length === 0) return null;

  return (
    <>
      {/* Backdrop Overlay */}
      <div 
        onClick={onClose}
        className={`fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
      />

      {/* Slide-Up Drawer */}
      <div 
        className={`fixed bottom-0 left-0 right-0 z-[101] max-h-[85vh] bg-dark-950/98 backdrop-blur-xl border-t border-white/10 rounded-t-[2.5rem] px-6 pt-4 pb-8 transition-transform duration-300 ease-out transform ${isOpen ? 'translate-y-0' : 'translate-y-full'} overflow-y-auto`}
      >
        {/* Handle bar */}
        <div className="flex justify-center mb-6">
          <div className="w-12 h-1 bg-white/20 rounded-full" />
        </div>

        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-lg font-black text-white uppercase tracking-wider">
              {['ADMIN', 'SUPERUSER'].includes(userRole) ? 'Control Directory' : 'More Options'}
            </h3>
            <p className="text-xs text-slate-400">
              {['ADMIN', 'SUPERUSER'].includes(userRole) ? 'All tools authorized for your role' : 'Manage all your tools in one place'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-all cursor-pointer"
              title={theme === 'legacy' ? 'Switch to Dark theme' : 'Switch to Legacy theme'}
            >
              {theme === 'legacy' ? <Sparkles size={16} className="text-amber-400" /> : <Moon size={16} className="text-amber-400" />}
            </button>
            <button 
              onClick={onClose} 
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 2-Column Grid Directory */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {links.map((link, idx) => {
            const active = location.pathname === link.path;
            return (
              <button
                key={idx}
                onClick={() => handleLinkClick(link.path)}
                className={`flex items-start gap-4 p-4 rounded-2xl text-left transition-all border ${active ? 'bg-primary-500/10 border-primary-500/30' : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/10'}`}
              >
                <div className={`p-3 rounded-xl ${active ? 'bg-primary-500/20 text-primary-400' : 'bg-dark-900 text-slate-400'}`}>
                  {link.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <span className={`block text-sm font-bold truncate ${active ? 'text-primary-400' : 'text-white'}`}>
                    {link.label}
                  </span>
                  <span className="block text-xs text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                    {link.description}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs text-slate-400 uppercase font-black tracking-widest">{userRole}</span>
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-all text-xs font-bold uppercase tracking-wider"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </div>
    </>
  );
}

function AppLayout() {
  const clearAuth = useAppStore(state => state.clearAuth);
  const token = useAppStore(state => state.token);
  const userRole = useAppStore(state => state.userRole);
  const refreshUserRole = useAppStore(state => state.refreshUserRole);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [storeId, setStoreId] = useState(null);
  const [theme, setTheme] = useState(() => {
    const cached = localStorage.getItem('theme');
    if (cached === 'default') return 'legacy';
    return cached || 'dark';
  });
  const location = useLocation();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.body.style.backgroundColor = theme === 'light' ? '#FAF8F5' : '#0A0A0A';
    document.body.style.color = theme === 'light' ? '#09090B' : '#FFFFFF';
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    refreshUserRole();
  }, [refreshUserRole]);

  useEffect(() => {
    setStoreResetFn(clearAuth);
  }, [clearAuth]);

  useEffect(() => {
    if (token && ['SELLER', 'CHEF', 'DELIVERY', 'ACCOUNTANT', 'ADMIN', 'SUPERUSER'].includes(userRole)) {
      apiClient.get('/stores/my_store/')
        .then(res => {
          if (res.data && res.data.id) {
            setStoreId(res.data.id);
          }
        })
        .catch(err => console.error("Failed to fetch my store", err));
    } else {
      setStoreId(null);
    }
  }, [token, userRole, clearAuth]);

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
        } catch (e) {}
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

  const prevStatesRef = useRef({});

  useEffect(() => {
    // BUG FIX: Removed redundant global polling of '/orders/'. 
    // This was fetching ALL orders without a store filter, which caused 
    // JUICE TAMU orders to leak into the Main Store dashboard for admins.
    if (!token || userRole !== 'CUSTOMER') {
      prevStatesRef.current = {};
      return;
    }
    
    // CUSTOMER only order poller (can be scoped to current orders)
    const pollCustomerOrders = () => {
        // Customers only see their own orders, so no store filter needed.
        apiClient.get('/orders/?no_pagination=true&exclude_inactive=true')
          .then(res => {
            if (res.data && Array.isArray(res.data)) {
                // ... notification logic for customers ...
            }
          }).catch(() => {});
    };
    // Keep it disabled for now to ensure absolute isolation during debugging.
    // pollCustomerOrders();
  }, [token, userRole]);

  const isPrintBrandingPage = location.pathname.startsWith('/admin/print-branding/');
  const isPOSPage = location.pathname.startsWith('/seller/pos');
  const hideNavigation = isPrintBrandingPage || isWebView || isPOSPage;

  return (
    <div className={`flex flex-col min-h-screen transition-colors duration-150 ${theme === 'light' ? 'bg-[#FAF8F5] text-neutral-900' : 'bg-[#0A0A0A] text-neutral-100'}`}>

      {!hideNavigation && <TopNavigation storeId={storeId} theme={theme} toggleTheme={toggleTheme} />}
      <Toaster position="bottom-right" toastOptions={{
        style: { background: '#1e293b', color: '#fff', border: '1px solid rgba(255,255,255,0.1)' },
        success: { iconTheme: { primary: '#22c55e', secondary: '#fff' } }
      }} />

      <main className={
        isPrintBrandingPage 
          ? "flex-1 w-full" 
          : isPOSPage
            ? "flex-1 w-full bg-dark-950 overflow-hidden" 
            : `flex-1 w-full max-w-[1600px] mx-auto p-4 sm:p-6 lg:p-8 ${isWebView ? '' : 'pb-20 lg:pb-8'}`
      }>
        <Suspense fallback={
          <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
            <div className="w-10 h-10 border-3 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
            <p className="text-sm text-slate-400 animate-pulse">Loading...</p>
          </div>
        }>
          <Routes>
            {/* Public App Routes */}
            <Route path="/" element={<DiscoverPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/faq" element={<FAQ />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Signup />} />
            <Route path="/terms" element={<TermsAndConditions />} />
            <Route path="/tv/:storeId?" element={<PublicDisplay />} />
            <Route path="/verify/order/:id" element={<OrderVerification />} />

            {/* Customer Routes (Accessible by any authenticated user) */}
            <Route path="/stores" element={<ProtectedRoute><StoreSelection /></ProtectedRoute>} />
            <Route path="/menu" element={<ProtectedRoute><CustomerDashboard /></ProtectedRoute>} />
            <Route path="/cart" element={<ProtectedRoute><GlobalCart /></ProtectedRoute>} />
            <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><CustomerOrders /></ProtectedRoute>} />
            <Route path="/order/confirmation/:id" element={<ProtectedRoute><OrderConfirmation /></ProtectedRoute>} />
            <Route path="/order/track/:id" element={<ProtectedRoute><OrderTracker /></ProtectedRoute>} />
            <Route path="/scan" element={<ProtectedRoute><ScanHandler /></ProtectedRoute>} />
            <Route path="/reserve" element={<ProtectedRoute><ReservationForm /></ProtectedRoute>} />
            <Route path="/profile" element={<ProtectedRoute><CustomerProfile /></ProtectedRoute>} />
            <Route path="/seller" element={<ProtectedRoute><SellerDashboard /></ProtectedRoute>} />
            <Route path="/seller/menu" element={<ProtectedRoute role="SELLER"><MenuBuilder /></ProtectedRoute>} />
            <Route path="/seller/reservations" element={<ProtectedRoute role="SELLER"><ReservationManager /></ProtectedRoute>} />
            <Route path="/seller/inventory" element={<ProtectedRoute role="SELLER"><InventoryDashboard /></ProtectedRoute>} />
            <Route path="/seller/pos" element={<ProtectedRoute role="SELLER"><PointOfSale /></ProtectedRoute>} />
            <Route path="/seller/analytics" element={<ProtectedRoute role="SELLER"><SellerAnalytics /></ProtectedRoute>} />
            <Route path="/seller/qrcodes" element={<ProtectedRoute role="SELLER"><TableQRCodes /></ProtectedRoute>} />
            <Route path="/seller/print-receipt/:orderId" element={<ProtectedRoute role="SELLER"><PrintReceipt /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute role="ADMIN"><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/print-branding/:id" element={<ProtectedRoute role="ADMIN"><StoreBrandingPrint /></ProtectedRoute>} />
            <Route path="/staff-portal" element={<ProtectedRoute role="CHAPUUSTAFF"><StaffPortal /></ProtectedRoute>} />

            {/* Delivery Routes */}
            <Route path="/delivery" element={<ProtectedRoute role="DELIVERY"><DeliveryDashboard /></ProtectedRoute>} />
          </Routes>
        </Suspense>
      </main>
      {!hideNavigation && <BottomNav moreMenuOpen={moreMenuOpen} onToggleMore={() => setMoreMenuOpen(!moreMenuOpen)} theme={theme} toggleTheme={toggleTheme} />}
      {!hideNavigation && <BottomDrawer isOpen={moreMenuOpen} onClose={() => setMoreMenuOpen(false)} storeId={storeId} theme={theme} toggleTheme={toggleTheme} />}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppLayout />
    </Router>
  );
}