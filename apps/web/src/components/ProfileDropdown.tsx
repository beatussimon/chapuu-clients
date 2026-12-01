import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useStore';
import { 
  User, 
  ShoppingBag, 
  TerminalSquare, 
  Shield, 
  LogOut, 
  ChevronDown, 
  Heart, 
  Award,
  Sparkles,
  ClipboardList
} from 'lucide-react';
import toast from 'react-hot-toast';

interface ProfileDropdownProps {
  isLight?: boolean;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({ isLight = false }) => {
  const { userRole, currentUser, clearAuth } = useAppStore();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = () => {
    setIsOpen(false);
    clearAuth();
    toast.success('Signed out successfully');
    navigate('/login');
  };

  const displayName = currentUser?.first_name || currentUser?.last_name
    ? `${currentUser.first_name || ''} ${currentUser.last_name || ''}`.trim()
    : (currentUser?.username || 'User');

  const username = currentUser?.username ? `@${currentUser.username}` : '@member';
  const roleLabel = userRole || 'CUSTOMER';
  const loyaltyPoints = currentUser?.loyalty_points ?? 0;
  const initial = displayName.charAt(0).toUpperCase();

  const isStaffOrSeller = ['SELLER', 'CHEF', 'DELIVERY', 'ACCOUNTANT', 'CHAPUUSTAFF', 'ADMIN', 'SUPERUSER'].includes(roleLabel);
  const isAdmin = ['ADMIN', 'SUPERUSER'].includes(roleLabel);

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger Button: Clean rounded-full pill with user initial/avatar */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border transition-all cursor-pointer ${
          isOpen
            ? 'ring-2 ring-emerald-500/30 border-emerald-500/50'
            : isLight
              ? 'bg-neutral-50 border-neutral-200 hover:bg-neutral-100 text-neutral-800'
              : 'bg-neutral-900 border-neutral-800 hover:bg-neutral-800 text-neutral-200'
        }`}
        title="Account & Settings"
        aria-expanded={isOpen}
      >
        <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center text-xs font-bold shadow-xs">
          {currentUser?.profile_picture ? (
            <img 
              src={currentUser.profile_picture} 
              alt={displayName} 
              className="w-full h-full rounded-full object-cover" 
            />
          ) : (
            initial
          )}
        </div>
        <div className="text-left hidden md:block">
          <p className="text-xs font-bold text-neutral-900 dark:text-white leading-none truncate max-w-[110px]">
            {displayName}
          </p>
          <p className="text-[10px] text-stone-400 leading-none mt-0.5 truncate max-w-[110px]">
            {username}
          </p>
        </div>
        <ChevronDown size={14} className={`text-neutral-400 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div 
          className={`absolute right-0 mt-2.5 w-72 rounded-3xl shadow-2xl border backdrop-blur-xl z-50 overflow-hidden animate-fadeIn ${
            isLight
              ? 'bg-white/95 border-neutral-200 text-neutral-800 shadow-neutral-300/50'
              : 'bg-[#141414]/95 border-white/10 text-white shadow-black/80'
          }`}
        >
          {/* User Profile Header */}
          <div className="p-4 border-b border-white/10 dark:border-white/5 bg-gradient-to-b from-white/5 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 text-white flex items-center justify-center text-base font-bold shadow-md">
                {currentUser?.profile_picture ? (
                  <img 
                    src={currentUser.profile_picture} 
                    alt={displayName} 
                    className="w-full h-full rounded-full object-cover" 
                  />
                ) : (
                  initial
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-white truncate">
                  {displayName}
                </h4>
                <p className="text-xs text-stone-400 truncate">
                  {username}
                </p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">
                    <Sparkles size={10} />
                    {roleLabel}
                  </span>
                  {loyaltyPoints > 0 && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-400">
                      <Award size={11} />
                      {loyaltyPoints} pts
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Links List */}
          <div className="p-2 space-y-1 text-xs font-medium">
            <Link
              to="/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-white/5 text-neutral-700 dark:text-neutral-300 hover:text-white transition-colors"
            >
              <div className="p-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                <User size={15} />
              </div>
              <div>
                <div className="font-semibold text-neutral-900 dark:text-white">Profile & Settings</div>
                <div className="text-[10px] text-stone-400">Personal info, delivery addresses & saved spots</div>
              </div>
            </Link>

            <Link
              to="/orders"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-white/5 text-neutral-700 dark:text-neutral-300 hover:text-white transition-colors"
            >
              <div className="p-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                <ShoppingBag size={15} />
              </div>
              <div>
                <div className="font-semibold text-neutral-900 dark:text-white">My Orders & Tracking</div>
                <div className="text-[10px] text-stone-400">Active deliveries & past orders history</div>
              </div>
            </Link>

            {/* Portal link for Staff & Merchants */}
            {isStaffOrSeller && (
              <Link
                to={roleLabel === 'CHAPUUSTAFF' ? '/staff-portal' : '/seller'}
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-amber-500/10 text-amber-500 transition-colors"
              >
                <div className="p-1.5 rounded-xl bg-amber-500/15 text-amber-400">
                  <TerminalSquare size={15} />
                </div>
                <div>
                  <div className="font-semibold text-neutral-900 dark:text-white">Merchant / Staff Portal</div>
                  <div className="text-[10px] text-stone-400">Manage orders, kitchen line & menu</div>
                </div>
              </Link>
            )}

            {/* Admin Dashboard for Admins */}
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-purple-500/10 text-purple-400 transition-colors"
              >
                <div className="p-1.5 rounded-xl bg-purple-500/15 text-purple-400">
                  <Shield size={15} />
                </div>
                <div>
                  <div className="font-semibold text-neutral-900 dark:text-white">Admin Dashboard</div>
                  <div className="text-[10px] text-stone-400">System oversight, users & store approval</div>
                </div>
              </Link>
            )}
          </div>

          {/* Sign Out Button */}
          <div className="p-2 border-t border-white/10 dark:border-white/5">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2 rounded-2xl text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer text-left"
            >
              <div className="p-1.5 rounded-xl bg-red-500/15 text-red-400">
                <LogOut size={15} />
              </div>
              <span className="font-semibold">Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
