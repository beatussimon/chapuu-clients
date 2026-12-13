import { StoreName } from './SellerBadge';
import { workspaceLinks } from './workspaceLinks';
import { useLocation as useSignOutLocation } from 'react-router-dom';
import React, { useState, useRef, useEffect, useId } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useStore';
import {
  ShoppingBag, LogOut, ChevronDown, User,
  CircleHelp, FileText, Store,
} from 'lucide-react';
import { resolveMediaUrl } from '../utils/imageUtils';

interface ProfileDropdownProps {
  themeControl?: React.ReactNode;
  storeName?: string;
  storeBusiness?: boolean;
  storeId?: number | null;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({ themeControl, storeName, storeBusiness, storeId }) => {
  const { userRole, currentUser, clearAuth } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const signOutLocation = useSignOutLocation();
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

  const handleLogout = () => {
    setIsOpen(false);
    clearAuth(signOutLocation.key);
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
        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-2 py-1.5 text-ui-text hover:bg-ui-inset aria-expanded:bg-ui-inset"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ui-primary text-sm font-bold text-ui-on-primary">
          {avatar}
        </span>
        <span className="max-w-[clamp(7rem,14vw,16rem)] truncate text-sm font-semibold" title={storeName || displayName}>
          {storeName ? <StoreName truncate business={storeBusiness}>{storeName}</StoreName> : displayName}
        </span>
        <ChevronDown size={14} aria-hidden="true" className={isOpen ? 'rotate-180' : undefined} />
      </button>

      {isOpen && (
        <div id={panelId} className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[94vw] max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-2xl bg-ui-panel text-ui-text shadow-xl p-2">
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
    </div>
  );
};
