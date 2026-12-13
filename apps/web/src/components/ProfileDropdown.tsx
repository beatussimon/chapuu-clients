import { StoreName } from './SellerBadge';
import { workspaceLinks } from './workspaceLinks';
import React, { useState, useRef, useEffect, useId } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useStore';
import {
  ShoppingBag, LogOut, ChevronDown, User,
  CircleHelp, FileSignature, FileText, MapPin, Store,
} from 'lucide-react';
import { resolveMediaUrl } from '../utils/imageUtils';

const BusinessAgreement = React.lazy(() => import('./BusinessAgreement'));

interface ProfileDropdownProps {
  themeControl?: React.ReactNode;
  storeName?: string;
  storeBusiness?: boolean;
  storeId?: number | null;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({ themeControl, storeName, storeBusiness, storeId }) => {
  const { userRole, currentUser, clearAuth, refreshUserRole } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const businessOwner = userRole === 'SELLER' && currentUser?.is_business;
  const [agreementOpen, setAgreementOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const picture = resolveMediaUrl(currentUser?.profile_picture);
  const [failedPicture, setFailedPicture] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const desktop = window.matchMedia('(min-width: 64rem)');
    const close = () => setIsOpen(false);
    const outside = (event: Event) => {
      if (!dropdownRef.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', close);
    desktop.addEventListener('change', close);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', close);
      desktop.removeEventListener('change', close);
    };
  }, [isOpen]);

  const closeAgreement = () => {
    setAgreementOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };

  const handleLogout = () => {
    setIsOpen(false);
    clearAuth(location.key);
    navigate('/signed-out', { replace: true });
  };

  const displayName = currentUser?.first_name || currentUser?.last_name
    ? `${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim()
    : (currentUser?.username || 'User');

  const username = currentUser?.username ? `@${currentUser.username}` : '@member';
  const roleLabel = userRole || 'CUSTOMER';
  const initial = displayName.charAt(0).toUpperCase();

  const workspace = workspaceLinks(roleLabel, storeId);
  const sections = [
    { title: 'Workspace', items: workspace },
    { title: 'Account', items: roleLabel === 'SELLER' ? [{ path: '/profile', label: 'Profile & settings', Icon: User }] : [
      { path: '/profile', label: 'Profile & settings', Icon: User },
      { path: '/orders', label: 'Orders & tracking', Icon: ShoppingBag },
    ] },
    ...(currentUser?.billing_paused ? [{ title: 'Seller account', items: [{ path: '/renew', label: 'Renew seller access', Icon: Store }] }] : []),
    { title: 'Help', items: [
      { path: '/faq', label: 'Help & support', Icon: CircleHelp },
      { path: '/terms', label: 'Terms & conditions', Icon: FileText },
    ] },
  ];

  const avatar = picture && picture !== failedPicture
    ? <img src={picture} alt="" onError={() => setFailedPicture(picture)} className="size-full rounded-full object-cover" />
    : initial;

  return (
    <div className="relative flex items-center" ref={dropdownRef}>
      <button
        ref={trigger}
        type="button"
        aria-label="Account options"
        aria-controls={isOpen ? panelId : undefined}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(open => !open)}
        className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 rounded-full px-2 py-1.5 text-ui-text hover:bg-ui-inset aria-expanded:bg-ui-inset"
      >
        <span className={`${businessOwner ? 'hidden lg:grid' : 'grid'} size-7 shrink-0 place-items-center rounded-full bg-ui-primary text-sm font-bold text-ui-on-primary`}>
          {avatar}
        </span>
        <span className="min-w-0 max-w-[42vw] truncate text-sm font-semibold lg:max-w-[clamp(7rem,14vw,16rem)]" title={storeName || displayName}>
          {storeName ? <StoreName truncate business={storeBusiness}>{storeName}</StoreName> : displayName}
        </span>
        <ChevronDown size={14} aria-hidden="true" className={isOpen ? 'shrink-0 rotate-180' : 'shrink-0'} />
      </button>

      {isOpen && (
        <div id={panelId} className={`z-50 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-2xl bg-ui-panel p-2 text-ui-text shadow-xl ${businessOwner
          ? 'fixed right-4 top-[var(--app-top-nav-height,4rem)] max-h-[calc(100dvh-var(--app-top-nav-height,4rem)-var(--app-bottom-nav-height,4rem)-1rem)] lg:absolute lg:right-0 lg:top-full lg:mt-2 lg:max-h-[calc(100dvh-5.5rem)]'
          : 'absolute right-0 top-full mt-2 max-h-[calc(100dvh-5.5rem)]'}`}>
          <div className="flex items-center gap-1">
            <Link to="/profile" aria-label={`View profile for ${displayName}`} onClick={() => setIsOpen(false)}
              className="flex min-w-0 flex-1 items-center gap-3 rounded-full p-2 hover:bg-ui-inset">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-ui-primary font-semibold text-ui-on-primary">
                {avatar}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{displayName}</span>
                <span className="block truncate text-sm text-ui-muted">{username}</span>
                {currentUser?.billing_paused && <span className="block text-sm text-ui-error-text">Seller account expired</span>}
              </span>
            </Link>
            {themeControl}
          </div>
          {businessOwner && (
            <section aria-label="Business" className="mt-3">
              <h3 className="px-3 text-sm font-semibold text-ui-muted">Business</h3>
              <Link to="/seller/locations" onClick={() => setIsOpen(false)}
                aria-current={location.pathname === '/seller/locations' ? 'page' : undefined}
                className="flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-medium hover:bg-ui-inset aria-[current=page]:bg-ui-inset">
                <MapPin size={18} className="text-ui-muted" aria-hidden="true" />
                All locations
              </Link>
              <button type="button" aria-haspopup="dialog" onClick={() => {
                setIsOpen(false);
                setAgreementOpen(true);
              }} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-full px-3 text-sm font-medium hover:bg-ui-inset">
                <FileSignature size={18} className="text-ui-muted" aria-hidden="true" />
                Business agreement
              </button>
            </section>
          )}
          {sections.filter(s => s.items.length).map(section => (
            <section key={section.title} aria-label={section.title} className="mt-3">
              <h3 className="text-sm px-3 font-semibold text-ui-muted">{section.title}</h3>
              {section.items.map(({ path, label, Icon }) => (
                <Link key={path} to={path} onClick={() => setIsOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-full px-3 text-sm font-medium hover:bg-ui-inset">
                  <Icon size={18} className="text-ui-muted" aria-hidden="true" />
                  {label}
                </Link>
              ))}
            </section>
          ))}
          <button onClick={handleLogout} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-full px-3 text-sm font-medium text-ui-error-text hover:bg-ui-error-bg">
            <LogOut size={18} /> Sign out
          </button>
        </div>
      )}
      {businessOwner && agreementOpen && (
        <React.Suspense fallback={<span role="status" className="sr-only">Loading agreement…</span>}>
          <BusinessAgreement user={undefined} close={closeAgreement} refresh={refreshUserRole} />
        </React.Suspense>
      )}
    </div>
  );
};
