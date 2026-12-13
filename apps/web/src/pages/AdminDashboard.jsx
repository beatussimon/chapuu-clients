import SellerBadge, { StoreName, storeOption } from '../components/SellerBadge';
import Appearance from './admin/Appearance';
import PrivateReceipt from '../components/PrivateReceipt';
import ProviderMark from '../components/ProviderMark';
import CommissionAccounts from '../components/CommissionAccounts';
import BillingPolicy from '../components/BillingPolicy';
import { ReviewStar } from '../components/ReviewStars';
import { compactAxis } from '../utils/compactAxis';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
    Shield, Store, Users, UserPlus, Home, Save, BarChart3, TrendingUp,
    DollarSign, Bell, Plus, Edit2, Trash2, Check, X, Ban, Power,
    Phone, Mail, MessageSquare, AlertTriangle, RefreshCw, Search,
    Award, Zap, Coins, MapPin, Navigation, Compass, Gift, Printer, Menu, PanelLeftClose, PanelLeftOpen,
    Lightbulb, ClipboardList, Landmark, Palette
} from 'lucide-react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, BarChart, Bar, Legend, PieChart, Pie, Cell
} from 'recharts';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import { useCurrency } from '../utils/useCurrency';
import { useAppStore } from '../store/useStore';
import PaginationControls from '../components/PaginationControls';
import RecordCell from '../components/RecordCell';
import './AdminDashboard.css';
const formatDateTimeLocal = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    const pad = (num) => String(num).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const ADMIN_SECTIONS = [
    { id: 'ANALYTICS', label: 'Analytics', icon: BarChart3 },
    { id: 'MANAGEMENT', label: 'Stores Hub', icon: Store },
    { id: 'PAYMENTS', label: 'Payments', icon: DollarSign },
    { id: 'PLATFORM_NUMBERS', label: 'Platform numbers', icon: Landmark },
    { id: 'COMMISSIONS', label: 'Commissions', icon: Coins },
    { id: 'USERS', label: 'Roles', icon: Users },
    { id: 'APPLICATIONS', label: 'Applications', icon: ClipboardList },
    { id: 'NOTICES', label: 'Notices', icon: Bell },
    { id: 'APPEARANCE', label: 'Appearance', icon: Palette },
    { id: 'SUPPORT_SETTINGS', label: 'Support & Safety', icon: Shield },
];

function AdminSectionList({ activeTab, onSelect, pendingCount, lockedCount, collapsed = false }) {
    return (
        <nav aria-label="Admin sections" className="admin-sections">
            {ADMIN_SECTIONS.map(({ id, label, icon }) => {
                const badgeCount = id === 'COMMISSIONS' ? pendingCount : id === 'SUPPORT_SETTINGS' ? lockedCount : 0;
                const badgeLabel = id === 'COMMISSIONS' ? 'pending reviews' : 'locked orders';

                return (
                    <button
                        key={id}
                        type="button"
                        aria-current={activeTab === id ? 'page' : undefined}
                        aria-label={badgeCount > 0 ? label + ', ' + badgeCount + ' ' + badgeLabel : label}
                        data-collapsed={collapsed}
                        className="admin-section-link"
                        onClick={() => onSelect(id)}
                    >
                        {React.createElement(icon, { size: 19, 'aria-hidden': true })}
                        <span className={collapsed ? 'sr-only' : 'flex-1'}>{label}</span>
                        {badgeCount > 0 && <span className="admin-nav-count" aria-hidden="true">{badgeCount > 99 ? '99+' : badgeCount}</span>}
                        {collapsed && <span className="admin-nav-tooltip" aria-hidden="true">{label}</span>}
                    </button>
                );
            })}
        </nav>
    );
}

function AdminNavigation({ activeTab, onSelect, onRefresh, pendingCount, lockedCount, children }) {
    const [collapsed, setCollapsed] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const drawerRef = useRef(null);
    const triggerRef = useRef(null);
    const current = ADMIN_SECTIONS.find(section => section.id === activeTab);
    const sectionProps = { activeTab, pendingCount, lockedCount };

    useEffect(() => {
        const desktop = window.matchMedia('(min-width: 64rem)');
        const resize = event => { if (event.matches) drawerRef.current?.close(); };
        const otherDrawer = event => { if (event.detail !== 'admin') drawerRef.current?.close(); };
        desktop.addEventListener('change', resize);
        window.addEventListener('app:drawer-open', otherDrawer);
        return () => {
            desktop.removeEventListener('change', resize);
            window.removeEventListener('app:drawer-open', otherDrawer);
        };
    }, []);

    function openDrawer() {
        const drawer = drawerRef.current;
        if (!drawer || drawer.open) return;
        window.dispatchEvent(new CustomEvent('app:drawer-open', { detail: 'admin' }));
        drawer.showModal();
        setDrawerOpen(true);
    }

    return (
        <div className="admin-dashboard admin-shell" data-collapsed={collapsed}>
            <aside className="admin-sidebar" aria-label="Platform administration">
                <div className="admin-sidebar-header">
                    {!collapsed && <span className="admin-brand">Platform admin</span>}
                    <button type="button" className="admin-icon-button" aria-controls="admin-desktop-sections" aria-expanded={!collapsed} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(value => !value)}>
                        {collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
                    </button>
                </div>
                <div id="admin-desktop-sections">
                    <AdminSectionList {...sectionProps} collapsed={collapsed} onSelect={onSelect} />
                </div>
            </aside>
            <div className="admin-content">
                <header className="admin-header">
                    <button type="button" ref={triggerRef} className="admin-icon-button admin-mobile-trigger" aria-haspopup="dialog" aria-controls="admin-mobile-sections" aria-expanded={drawerOpen} aria-label="Open admin navigation" onClick={openDrawer}>
                        <Menu size={22} aria-hidden="true" />
                    </button>
                    <h1>{current?.label ?? 'Platform Admin'}</h1>
                    <button type="button" className="admin-sync-button" onClick={onRefresh}>
                        <RefreshCw size={16} aria-hidden="true" /> Sync
                    </button>
                </header>
                {children}
            </div>
            <dialog
                id="admin-mobile-sections"
                ref={drawerRef}
                aria-labelledby="admin-drawer-title"
                className="admin-drawer"
                onClose={() => {
                    setDrawerOpen(false);
                    if (triggerRef.current?.getClientRects().length) triggerRef.current.focus();
                }}
                onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
            >
                <div className="admin-drawer-content">
                    <header className="admin-sidebar-header">
                        <h2 id="admin-drawer-title" className="admin-brand">Platform admin</h2>
                        <button type="button" className="admin-icon-button" aria-label="Close admin navigation" onClick={() => drawerRef.current?.close()}>
                            <X size={21} aria-hidden="true" />
                        </button>
                    </header>
                    <AdminSectionList {...sectionProps} onSelect={id => {
                        onSelect(id);
                        drawerRef.current?.close();
                    }} />
                </div>
            </dialog>
        </div>
    );
}

const chartTooltipStyle = {
    backgroundColor: 'var(--ui-panel)',
    borderColor: 'var(--ui-border)',
    borderRadius: 10,
    fontSize: '.8125rem',
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    color: 'var(--ui-text)',
};

const PIE_COLORS = ['var(--admin-chart-gold)', 'var(--admin-chart-violet)', 'var(--admin-chart-teal)', 'var(--admin-chart-blue)', 'var(--admin-chart-rose)', 'var(--admin-chart-orange)', 'var(--ui-muted)'];

function readPage(data, pageSize) {
    const rows = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
    const count = data?.count ?? rows.length;
    return { rows, count, totalPages: Math.max(1, Math.ceil(count / pageSize)) };
}

function useDashboardRequest(load, refreshMs) {
    useEffect(() => {
        // Cancel the scheduled load if the current query changes before the request starts.
        const initialLoad = setTimeout(load, 0);
        const refresh = refreshMs ? setInterval(load, refreshMs) : null;
        return () => {
            clearTimeout(initialLoad);
            if (refresh !== null) clearInterval(refresh);
        };
    }, [load, refreshMs]);
}

function AdminTargetPicker({ id, label, endpoint, roles, value, onChange, emptyLabel, required }) {
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [options, setOptions] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [retry, setRetry] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => {
            setLoading(true);
            setFailed(false);
            apiClient.get(endpoint, {
                params: { page, roles, search: search.trim(), page_size: 20 },
                signal: controller.signal,
            })
                .then(({ data }) => {
                    if (controller.signal.aborted) return;
                    const result = readPage(data, 20);
                    setOptions(result.rows);
                    setTotalPages(result.totalPages);
                })
                .catch(err => {
                    if (controller.signal.aborted) return;
                    if (err.response?.status === 404 && page > 1) {
                        setPage(1);
                    } else {
                        setOptions([]);
                        setTotalPages(1);
                        setFailed(true);
                    }
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        }, search ? 250 : 0);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [endpoint, roles, search, page, retry]);

    const displayName = item => item.username ? '@' + item.username + (roles ? ' (' + item.role + ')' : '') : item.name;

    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-medium text-ui-text">{label}</label>
            <input
                type="search"
                aria-label={'Search ' + label.toLowerCase()}
                placeholder={endpoint === '/stores/' ? 'Search by store name' : 'Search by username or name'}
                value={search}
                onChange={event => {
                    setSearch(event.target.value);
                    setPage(1);
                }}
                className="w-full bg-ui-inset rounded-full px-3 py-2 text-sm text-ui-text placeholder-ui-muted"
            />
            <select
                id={id}
                required={required}
                value={value?.id ?? ''}
                onChange={event => onChange(options.find(item => String(item.id) === event.target.value) ?? null)}
                className="w-full bg-ui-inset rounded-full px-3 py-2 text-sm text-ui-text"
            >
                <option value="" disabled={required}>{emptyLabel}</option>
                {value && (loading || !options.some(item => item.id === value.id)) && (
                    <option value={value.id}>{displayName(value)}</option>
                )}
                {!loading && options.map(item => (
                    <option key={item.id} value={item.id}>{displayName(item)}</option>
                ))}
            </select>
            {loading && <p className="text-xs text-ui-muted" role="status">Loading matches…</p>}
            {failed && (
                <p className="text-xs admin-error-text" role="alert">
                    Unable to load matches. <button type="button" className="font-semibold underline" onClick={() => setRetry(value => value + 1)}>Retry</button>
                </p>
            )}
            {!loading && !failed && options.length === 0 && <p className="text-xs text-ui-muted">No matches found.</p>}
            {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ui-muted">
                    <button type="button" disabled={loading || page <= 1} onClick={() => setPage(page - 1)} className="rounded-md bg-ui-inset px-3 py-2 disabled:opacity-50">Previous</button>
                    <span>Page {page} of {totalPages}</span>
                    <button type="button" disabled={loading || page >= totalPages} onClick={() => setPage(page + 1)} className="rounded-md bg-ui-inset px-3 py-2 disabled:opacity-50">Next</button>
                </div>
            )}
        </div>
    );
}

export default function AdminDashboard() {
    const [stores, setStores] = useState([]);
    const [storesPage, setStoresPage] = useState(1);
    const [storesPagination, setStoresPagination] = useState({ count: 0, totalPages: 1 });
    const [storesLoading, setStoresLoading] = useState(false);

    const [users, setUsers] = useState([]);
    const [usersPage, setUsersPage] = useState(1);
    const [usersPagination, setUsersPagination] = useState({ count: 0, totalPages: 1 });
    const [usersLoading, setUsersLoading] = useState(false);

    const [orders, setOrders] = useState([]);
    const [ordersPage, setOrdersPage] = useState(1);
    const [ordersPagination, setOrdersPagination] = useState({ count: 0, totalPages: 1 });
    const [ordersLoading, setOrdersLoading] = useState(true);
    const [supportFailed, setSupportFailed] = useState(false);
    const supportRequest = useRef(0);

    const [globalPaymentMethods, setGlobalPaymentMethods] = useState([]);
    const [selectedOwner, setSelectedOwner] = useState(null);
    const { formatPrice, defaultCurrency } = useCurrency('base');
    const { userRole, currentUser } = useAppStore();
    const [updatingUser, setUpdatingUser] = useState(null);
    const canManage = user => user.id !== currentUser?.id && (userRole === 'SUPERUSER' || !['ADMIN','SUPERUSER'].includes(user.role));

    const [platformAnalytics, setPlatformAnalytics] = useState(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(true);
    const [analyticsError, setAnalyticsError] = useState(false);

    // Dashboard View State (MANAGEMENT, ANALYTICS, PAYMENTS, USERS, NOTICES, SUPPORT_SETTINGS, COMMISSIONS, APPLICATIONS)
    const [activeTab, setActiveTab] = useState('ANALYTICS');

    // Applications State
    const [applications, setApplications] = useState([]);
    const [appsLoading, setAppsLoading] = useState(false);
    const [appsPage, setAppsPage] = useState(1);
    const [appsTotalPages, setAppsTotalPages] = useState(1);
    const [appsError, setAppsError] = useState(false);
    const [actionReason, setActionReason] = useState('');
    const [previewApp, setPreviewApp] = useState(null);

    // Platform Billing & Commissions State
    const [billingData, setBillingData] = useState([]);
    const [billingPagination, setBillingPagination] = useState({ count: 0, next: null, previous: null });
    const [billingPage, setBillingPage] = useState(1);
    const [billingSearch, setBillingSearch] = useState('');
    const [rankingsData, setRankingsData] = useState(null);
    const [rankingsFailed, setRankingsFailed] = useState(false);
    const [pendingPayments, setPendingPayments] = useState([]);
    const [pendingPage, setPendingPage] = useState(1);
    const [pendingCount, setPendingCount] = useState(0);
    const [pendingTotalPages, setPendingTotalPages] = useState(1);
    const [pendingLoading, setPendingLoading] = useState(true);
    const [pendingError, setPendingError] = useState(false);
    const [billingTotals, setBillingTotals] = useState(null);
    const [billingError, setBillingError] = useState(false);
    const [loadingBilling, setLoadingBilling] = useState(true);
    const usersRequest = useRef(0);
    const billingRequest = useRef(0);
    const pendingRequest = useRef(0);

    // Payment review interactive overlays
    const [reviewingPayment, setReviewingPayment] = useState(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [submittingReview, setSubmittingReview] = useState(false);
    const [receiptPayment, setReceiptPayment] = useState(null);
    const [chartTrigger, setChartTrigger] = useState(() => window.matchMedia('(hover: none)').matches ? 'click' : 'hover');




    // Search and filters
    const [searchUser, setSearchUser] = useState('');

    // New User/Seller Form State
    const [newUsername, setNewUsername] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newFirstName, setNewFirstName] = useState('');
    const [newLastName, setNewLastName] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [newPhone, setNewPhone] = useState('');
    const [newRole, setNewRole] = useState('SELLER');

    // New Store Form State
    const [newStoreName, setNewStoreName] = useState('');
    const [newStoreAddress, setNewStoreAddress] = useState('');
    const [newContactPhone, setNewContactPhone] = useState('');
    const [newContactEmail, setNewContactEmail] = useState('');
    const [newStoreImage, setNewStoreImage] = useState(null);
    const [newStoreType, setNewStoreType] = useState('RESTAURANT');
    const [newLatitude, setNewLatitude] = useState('');
    const [newLongitude, setNewLongitude] = useState('');

    // Edit Store State
    const [editingStore, setEditingStore] = useState(null);
    const [editStoreData, setEditStoreData] = useState({ name: '', location: '', contact_phone: '', contact_email: '', is_active: true, directions: '', requires_table_for_dine_in: true, free_trial_start: '', free_trial_end: '' });
    const [editStoreImage, setEditStoreImage] = useState(null);
    const [editLatitude, setEditLatitude] = useState('');
    const [editLongitude, setEditLongitude] = useState('');

    const handleGetNewStoreLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported by this browser.");
            return;
        }
        const tid = toast.loading("Getting current device coordinates...");
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                setNewLatitude(latitude.toFixed(6));
                setNewLongitude(longitude.toFixed(6));

                toast.loading("Reverse geocoding address...", { id: tid });
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`, {
                        headers: { 'User-Agent': 'Chapuu-Admin' }
                    });
                    const data = await res.json();
                    if (data && data.display_name) {
                        const shortName = data.display_name.split(',').slice(0, 2).join(',');
                        setNewStoreAddress(shortName);
                        toast.success(`Located at ${shortName}`, { id: tid });
                    } else {
                        toast.success(`Located: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, { id: tid });
                    }
                } catch {
                    toast.success(`Coordinates fetched successfully!`, { id: tid });
                }
            },
            () => {
                toast.error("Location lookup denied or unavailable.", { id: tid });
            }
        );
    };

    const handleGetEditStoreLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Geolocation is not supported.");
            return;
        }
        const tid = toast.loading("Getting coordinates...");
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                setEditLatitude(latitude.toFixed(6));
                setEditLongitude(longitude.toFixed(6));

                toast.loading("Reverse geocoding address...", { id: tid });
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`, {
                        headers: { 'User-Agent': 'Chapuu-Admin' }
                    });
                    const data = await res.json();
                    if (data && data.display_name) {
                        const shortName = data.display_name.split(',').slice(0, 2).join(',');
                        setEditStoreData(prev => ({ ...prev, location: shortName }));
                        toast.success(`Located at ${shortName}`, { id: tid });
                    } else {
                        toast.success(`Located: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, { id: tid });
                    }
                } catch {
                    toast.success(`Coordinates locked successfully!`, { id: tid });
                }
            },
            () => {
                toast.error("Location lookup denied.", { id: tid });
            }
        );
    };

    // Global Payment Method form state
    const [editingGlobalPayment, setEditingGlobalPayment] = useState(null); // null or { id, name, requires_account_details, is_active }
    const [globalPaymentName, setGlobalPaymentName] = useState('');
    const [globalPaymentLogo, setGlobalPaymentLogo] = useState(null);
    const [globalPaymentRequires, setGlobalPaymentRequires] = useState(true);
    const [globalPaymentActive, setGlobalPaymentActive] = useState(true);

    // Notices State
    const [noticeTitle, setNoticeTitle] = useState('');
    const [noticeMsg, setNoticeMsg] = useState('');
    const [noticeTargetUser, setNoticeTargetUser] = useState(null);
    const [noticeTargetStore, setNoticeTargetStore] = useState(null);

    // Support Settings State
    const [supportPhone, setSupportPhone] = useState('');
    const [supportEmail, setSupportEmail] = useState('');
    const [supportSms, setSupportSms] = useState('');
    const [supportWhatsapp, setSupportWhatsapp] = useState('');
    const [sellerSupportPhone, setSellerSupportPhone] = useState('');
    const [sellerSupportEmail, setSellerSupportEmail] = useState('');
    const [sellerSupportSms, setSellerSupportSms] = useState('');
    const [policyWarning, setPolicyWarning] = useState('');

    // Actions loaders
    const [storeLockLoading, setStoreLockLoading] = useState(null);

    const fetchStores = useCallback(() => {
        setStoresLoading(true);
        apiClient.get(`/stores/?page=${storesPage}`)
            .then(res => {
                const data = res.data;
                if (data && typeof data === 'object' && 'results' in data) {
                    setStores(Array.isArray(data.results) ? data.results : []);
                    setStoresPagination({
                        count: data.count || 0,
                        totalPages: Math.ceil((data.count || 0) / 50)
                    });
                } else {
                    setStores(Array.isArray(data) ? data : []);
                    setStoresPagination({ count: data.length || 0, totalPages: 1 });
                }
            })
            .catch(err => console.error("Failed to load stores", err))
            .finally(() => setStoresLoading(false));
    }, [storesPage]);

    const fetchApplications = useCallback(() => {
        setAppsLoading(true);
        setAppsError(false);
        apiClient.get('/seller-applications/', { params: { page: appsPage } })
            .then(({ data }) => {
                const { rows, totalPages } = readPage(data, 20);
                setApplications(rows);
                setAppsTotalPages(totalPages);
            })
            .catch(err => {
                if (err.response?.status === 404 && appsPage > 1) {
                    setAppsPage(1);
                } else {
                    setAppsError(true);
                }
            })
            .finally(() => setAppsLoading(false));
    }, [appsPage]);

    const fetchUsers = useCallback(() => {
        const request = ++usersRequest.current;
        setUsersLoading(true);
        apiClient.get('/users/', { params: { page: usersPage, search: searchUser } })
            .then(({ data }) => {
                if (request !== usersRequest.current) return;
                const { rows, count, totalPages } = readPage(data, 50);
                setUsers(rows);
                setUsersPagination({ count, totalPages });
            })
            .catch(err => console.error("Failed to load users", err))
            .finally(() => {
                if (request === usersRequest.current) setUsersLoading(false);
            });
    }, [usersPage, searchUser]);

    const fetchOrders = useCallback(() => {
        const request = ++supportRequest.current;
        setOrdersLoading(true);
        setSupportFailed(false);
        apiClient.get('/orders/', { params: { page: ordersPage, is_locked: true } })
            .then(({ data }) => {
                if (request !== supportRequest.current) return;
                const { rows, count, totalPages } = readPage(data, 20);
                setOrders(rows);
                setOrdersPagination({ count, totalPages });
            })
            .catch(error => {
                if (request !== supportRequest.current) return;
                if (error.response?.status === 404 && ordersPage > 1) setOrdersPage(1);
                else setSupportFailed(true);
            })
            .finally(() => {
                if (request === supportRequest.current) setOrdersLoading(false);
            });
    }, [ordersPage]);

    const fetchGlobalAndAnalytics = useCallback(() => {
        apiClient.get('/global-payment-methods/')
            .then(res => setGlobalPaymentMethods(Array.isArray(res.data) ? res.data : []))
            .catch(err => console.error("Failed to load global payment methods", err));

        apiClient.get('/analytics/platform/')
            .then(res => {
                setPlatformAnalytics(res.data);
                setAnalyticsError(false);
                setAnalyticsLoading(false);
            })
            .catch(err => {
                console.error("Failed to load platform analytics", err);
                setAnalyticsError(true);
                setAnalyticsLoading(false);
            });
    }, []);

    const fetchData = useCallback(() => {
        fetchStores();
        fetchUsers();
        fetchOrders();
        fetchGlobalAndAnalytics();
    }, [fetchStores, fetchUsers, fetchOrders, fetchGlobalAndAnalytics]);

    const fetchBillingData = useCallback(() => {
        const request = ++billingRequest.current;
        setLoadingBilling(true);
        setBillingError(false);
        apiClient.get('/billing/platform-billing/', { params: { page: billingPage, search: billingSearch } })
            .then(({ data }) => {
                if (request !== billingRequest.current) return;
                const { rows, count } = readPage(data, 10);
                setBillingData(rows);
                setBillingTotals(data?.totals ?? null);
                setBillingPagination({ count, next: data?.next, previous: data?.previous });
            })
            .catch(err => {
                if (request !== billingRequest.current) return;
                if (err.response?.status === 404 && billingPage > 1) {
                    setBillingPage(1);
                } else {
                    setBillingError(true);
                }
            })
            .finally(() => {
                if (request === billingRequest.current) setLoadingBilling(false);
            });
    }, [billingPage, billingSearch]);

    const fetchRankings = useCallback(() => {
        apiClient.get('/billing/platform-billing/rankings/')
            .then(res => {
                const fields = ['most_sales', 'loved', 'lazy', 'most_orders'];
                const complete = fields.every(key => Array.isArray(res.data?.[key]));
                setRankingsFailed(!complete);
                setRankingsData(Object.fromEntries(fields.map(key => [
                    key, Array.isArray(res.data?.[key]) ? res.data[key] : [],
                ])));
            })
            .catch(() => setRankingsFailed(true));
    }, []);

    const fetchPendingPayments = useCallback(() => {
        const request = ++pendingRequest.current;
        setPendingLoading(true);
        setPendingError(false);
        apiClient.get('/billing/payments/', { params: { status: 'PENDING', page: pendingPage } })
            .then(({ data }) => {
                if (request !== pendingRequest.current) return;
                const { rows, count, totalPages } = readPage(data, 10);
                const pending = rows.filter(payment => payment.status === 'PENDING');
                setPendingPayments(pending);
                const keepOpen = selected => selected && pending.some(item => item.id === selected.id) ? selected : null;
                setReceiptPayment(keepOpen);
                setReviewingPayment(keepOpen);
                setPendingCount(count);
                setPendingTotalPages(totalPages);
            })
            .catch(err => {
                if (request !== pendingRequest.current) return;
                if (err.response?.status === 404 && pendingPage > 1) {
                    setPendingPage(1);
                } else {
                    setPendingError(true);
                }
            })
            .finally(() => { if (request === pendingRequest.current) setPendingLoading(false); });
    }, [pendingPage]);

    useEffect(() => {
        function refreshBilling() {
            fetchPendingPayments();
            fetchBillingData();
            if (activeTab === 'USERS') fetchUsers();
            if (activeTab === 'MANAGEMENT') fetchStores();
        }
        window.addEventListener('chapuu:billing', refreshBilling);
        return () => window.removeEventListener('chapuu:billing', refreshBilling);
    }, [activeTab, fetchPendingPayments, fetchBillingData, fetchUsers, fetchStores]);

    useEffect(() => {
        const loadTemplates=()=>apiClient.get('/global-payment-methods/').then(({data})=>setGlobalPaymentMethods(data)).catch(()=>{});
        window.addEventListener('chapuu:payment-numbers',loadTemplates);
        return () => window.removeEventListener('chapuu:payment-numbers',loadTemplates);
    },[]);

    const syncDashboard = () => {
        window.dispatchEvent(new Event('chapuu:payment-numbers'));
        fetchData();
        fetchApplications();
        fetchBillingData();
        fetchPendingPayments();
        fetchRankings();
    };

    useDashboardRequest(fetchStores);
    useDashboardRequest(fetchUsers);
    useDashboardRequest(fetchApplications);
    useDashboardRequest(fetchOrders);
    useDashboardRequest(fetchGlobalAndAnalytics, 45000);
    useDashboardRequest(fetchBillingData, 45000);
    useDashboardRequest(fetchRankings, 45000);
    useDashboardRequest(fetchPendingPayments, 45000);

    useEffect(() => {
        const touch = window.matchMedia('(hover: none)');
        const updateChartTrigger = () => setChartTrigger(touch.matches ? 'click' : 'hover');
        touch.addEventListener('change', updateChartTrigger);
        return () => touch.removeEventListener('change', updateChartTrigger);
    }, []);

    useEffect(() => {
        apiClient.get('/system-support/')
            .then(res => {
                if (res.data) {
                    setSupportPhone(res.data.support_phone || '');
                    setSupportEmail(res.data.support_email || '');
                    setSupportSms(res.data.support_sms || '');
                    setSupportWhatsapp(res.data.support_whatsapp || '');
                    setSellerSupportPhone(res.data.seller_support_phone || '');
                    setSellerSupportEmail(res.data.seller_support_email || '');
                    setSellerSupportSms(res.data.seller_support_sms || '');
                    setPolicyWarning(res.data.policy_warning || '');
                }
            })
            .catch(err => console.error("Failed to load support settings", err));
    }, []);

    // Platform metrics offloaded to backend analytics endpoint
    const gpv = platformAnalytics?.kpi?.gpv;
    const platformCut = platformAnalytics?.kpi?.platform_commission;
    const activeStoresCount = platformAnalytics?.kpi?.active_merchants_count ?? '—';
    const totalUsersCount = platformAnalytics?.kpi?.total_users_count ?? '—';

    // Timeline Area Chart Data
    const getTrendData = () => {
        if (!platformAnalytics?.daily_trends || platformAnalytics.daily_trends.length === 0) {
            return [{ name: 'Today', Volume: 0, Commission: 0 }];
        }
        return platformAnalytics.daily_trends.map(d => ({
            name: new Date(d.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            Volume: d.gpv,
            Commission: d.commission
        }));
    };

    // Store comparison bar chart
    const getStorePerformanceData = () => {
        if (!platformAnalytics?.store_leaderboard || platformAnalytics.store_leaderboard.length === 0) {
            return [{ name: 'No Stores', Sales: 0 }];
        }
        return platformAnalytics.store_leaderboard.map(s => ({
            name: s.store_name,
            business: s.store_is_business,
            Sales: s.total_sales
        }));
    };

    // Order status ratios
    const getOrderStatesData = () => {
        if (!platformAnalytics?.state_funnel || Object.keys(platformAnalytics.state_funnel).length === 0) {
            return [];
        }
        return Object.entries(platformAnalytics.state_funnel).map(([key, val]) => ({
            name: key.replace('_', ' '),
            value: val
        }));
    };

    const handleCreateSeller = (e) => {
        e.preventDefault();
        apiClient.post('/users/', {
            username: newUsername,
            password: newPassword,
            role: newRole,
            first_name: newFirstName,
            last_name: newLastName,
            email: newEmail,
            phone_number: newPhone,
            accepted_liability_policy: true
        })
            .then(() => {
                toast.success(`User ${newUsername} created successfully!`);
                setNewUsername('');
                setNewPassword('');
                setNewFirstName('');
                setNewLastName('');
                setNewEmail('');
                setNewPhone('');
                setNewRole('SELLER');
                fetchData();
            })
            .catch(err => {
                const errorMessage = err.response?.data ? JSON.stringify(err.response.data) : err.message;
                toast.error(`Failed to create user: ${errorMessage}`);
            });
    };

    const handleCreateStore = (e) => {
        e.preventDefault();
        if (!newStoreName?.trim() || !newStoreAddress?.trim() || !selectedOwner) {
            toast.error("Please fill in all required fields.");
            return;
        }

        const formData = new FormData();
        formData.append('name', newStoreName);
        formData.append('location', newStoreAddress);
        formData.append('owner', selectedOwner.id);
        formData.append('store_type', newStoreType);
        formData.append('is_active', true);
        if (newLatitude) formData.append('latitude', newLatitude);
        if (newLongitude) formData.append('longitude', newLongitude);
        if (newContactPhone) formData.append('contact_phone', newContactPhone);
        if (newContactEmail) formData.append('contact_email', newContactEmail);
        if (newStoreImage) formData.append('image', newStoreImage);

        const toastId = toast.loading('Creating store...');
        apiClient.post('/stores/', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        }).then(() => {
            toast.success(<span>Store <StoreName business={selectedOwner.is_business}>{newStoreName}</StoreName> created!</span>, { id: toastId });
            setNewStoreName(''); setNewStoreAddress(''); setNewContactPhone(''); setNewContactEmail(''); setNewStoreImage(null); setSelectedOwner(null);
            setNewLatitude(''); setNewLongitude('');
            fetchData();
        }).catch(() => toast.error(`Failed to create store`, { id: toastId }));
    };

    const handleUpdateStore = (e) => {
        e.preventDefault();
        const formData = new FormData();
        formData.append('name', editStoreData.name);
        formData.append('location', editStoreData.location);
        formData.append('contact_phone', editStoreData.contact_phone);
        formData.append('contact_email', editStoreData.contact_email);
        formData.append('is_active', editStoreData.is_active);
        formData.append('latitude', editLatitude || '');
        formData.append('longitude', editLongitude || '');
        formData.append('directions', editStoreData.directions || '');
        formData.append('requires_table_for_dine_in', editStoreData.requires_table_for_dine_in ? 'true' : 'false');
        formData.append('free_trial_start', editStoreData.free_trial_start ? new Date(editStoreData.free_trial_start).toISOString() : '');
        formData.append('free_trial_end', editStoreData.free_trial_end ? new Date(editStoreData.free_trial_end).toISOString() : '');
        if (editStoreImage) formData.append('image', editStoreImage);

        apiClient.patch(`/stores/${editingStore.id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
            .then(() => {
                toast.success(`Store updated!`);
                setEditingStore(null);
                setEditStoreImage(null);
                setEditLatitude('');
                setEditLongitude('');
                fetchData();
            })
            .catch(() => toast.error("Failed to update store."));
    };

    // Store administrative suspension locking toggle
    const handleToggleStoreActive = (storeId, currentStatus) => {
        setStoreLockLoading(storeId);
        apiClient.patch(`/stores/${storeId}/`, { is_active: !currentStatus })
            .then(() => {
                toast.success(`Store status updated successfully!`);
                fetchData();
            })
            .catch(() => toast.error('Failed to change store active status.'))
            .finally(() => setStoreLockLoading(null));
    };

    useEffect(() => {
        window.addEventListener('chapuu:directory', fetchUsers);
        return () => window.removeEventListener('chapuu:directory', fetchUsers);
    }, [fetchUsers]);

    const updateAccess = async (user, changes) => {
        if (changes.is_business && !window.confirm('Upgrade @' + user.username + ' to Business? They can add locations and appoint branch admins.')) return;
        if (!canManage(user) || updatingUser !== null) return;
        if (changes.is_active === false && !window.confirm('Suspend @' + user.username + '? They will be signed out.')) return;
        setUpdatingUser(user.id);
        try {
            const { data } = changes.is_business
                ? await apiClient.post('/users/' + user.id + '/upgrade-business/')
                : await apiClient.patch('/users/' + user.id + '/', changes);
            setUsers(rows => rows.map(row => row.id === user.id ? data : row));
            toast.success('Account access updated');
        } catch (error) {
            const reason = Object.values(error.response?.data || {}).flat()[0];
            toast.error(typeof reason === 'string' ? reason : 'Could not update access.');
        } finally {
            setUpdatingUser(null);
        }
    };

    const handleSaveGlobalPayment = (e) => {
        e.preventDefault();
        if (!globalPaymentName?.trim()) {
            toast.error("Please insert a payment method name");
            return;
        }

        const formData = new FormData();
        formData.append('name', globalPaymentName);
        formData.append('requires_account_details', globalPaymentRequires);
        formData.append('is_active', globalPaymentActive);
        if (globalPaymentLogo) {
            formData.append('logo', globalPaymentLogo);
        }

        const tid = toast.loading(editingGlobalPayment ? "Saving global method..." : "Creating global method...");
        const req = editingGlobalPayment
            ? apiClient.patch(`/global-payment-methods/${editingGlobalPayment.id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
            : apiClient.post('/global-payment-methods/', formData, { headers: { 'Content-Type': 'multipart/form-data' } });

        req.then(() => {
            toast.success(editingGlobalPayment ? "Payment method updated!" : "New global payment method registered!", { id: tid });
            setEditingGlobalPayment(null);
            setGlobalPaymentName('');
            setGlobalPaymentLogo(null);
            setGlobalPaymentRequires(true);
            setGlobalPaymentActive(true);
            fetchData();
        }).catch(err => toast.error(err.response?.data?.name ? "Payment option name already exists." : "Failed to save global payment method", { id: tid }));
    };

    const handleDeleteGlobalPayment = (id) => {
        if (!window.confirm("Remove this template? Templates in use must be disabled instead.")) return;
        const tid = toast.loading("Deleting global method...");
        apiClient.delete(`/global-payment-methods/${id}/`)
            .then(() => {
                toast.success("Removed successfully", { id: tid });
                fetchData();
            })
            .catch(() => toast.error("Could not delete. Check if active links are present.", { id: tid }));
    };

    const handlePostNotice = (e) => {
        e.preventDefault();
        const payload = {
            title: noticeTitle,
            message: noticeMsg,
        };
        if (noticeTargetUser) payload.target_user = noticeTargetUser.id;
        if (noticeTargetStore) payload.store = noticeTargetStore.id;

        const tid = toast.loading("Posting notice...");
        apiClient.post('/notices/', payload)
            .then(() => {
                toast.success("Notice broadcasted!", {id: tid});
                setNoticeTitle(''); setNoticeMsg(''); setNoticeTargetStore(null); setNoticeTargetUser(null);
            }).catch(() => toast.error("Failed to post notice", {id: tid}));
    };

    const handleUpdateSupportConfig = (e) => {
        e.preventDefault();
        const payload = {
            support_phone: supportPhone,
            support_email: supportEmail,
            support_sms: supportSms,
            support_whatsapp: supportWhatsapp,
            seller_support_phone: sellerSupportPhone,
            seller_support_email: sellerSupportEmail,
            seller_support_sms: sellerSupportSms,
            policy_warning: policyWarning
        };
        const tid = toast.loading("Updating support configuration...");
        apiClient.post('/system-support/update_config/', payload)
            .then(() => {
                toast.success("Support configuration updated successfully!", { id: tid });
            })
            .catch(() => {
                toast.error("Failed to update support configuration.", { id: tid });
            });
    };

    const getStoreOwnerName = (storeId) => {
        const store = stores.find(s => s.id === storeId);
        if (!store) return 'Unknown Store';
        const owner = users.find(u => u.id === store.owner);
        return owner ? `@${owner.username}` : 'Unknown Owner';
    };

    const handleAdminResetLock = (orderId) => {
        const tid = toast.loading("Resetting security lock...");
        apiClient.post(`/orders/${orderId}/admin_reset_lock/`)
            .then(() => {
                toast.success("Security attempts reset successfully! Order unlocked.", { id: tid });
                fetchData();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to reset security lock.";
                toast.error(msg, { id: tid });
            });
    };

    const handleAdminForceComplete = (orderId) => {
        if (!confirm("Are you sure you want to force manual override for this order? This will bypass verification security codes.")) return;
        const tid = toast.loading("Performing administrative force override...");
        apiClient.post(`/orders/${orderId}/staff_manual_verify/`)
            .then(() => {
                toast.success("Administrative override completed successfully!", { id: tid });
                fetchData();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to force complete order.";
                toast.error(msg, { id: tid });
            });
    };

    const handleReviewPayment = (paymentId, approved) => {
        if (!approved && !rejectionReason.trim()) {
            toast.error("Please provide a rejection reason.");
            return;
        }
        setSubmittingReview(true);
        const tid = toast.loading(approved ? "Approving payment…" : "Rejecting payment…");
        apiClient.post(`/billing/payments/${paymentId}/review/`, {
            approved,
            rejection_reason: approved ? '' : rejectionReason
        })
            .then(() => {
                toast.success(approved ? "Commission payment approved successfully!" : "Commission payment rejected.", { id: tid });
                setReviewingPayment(null);
                setRejectionReason('');
                setPendingPage(1);
                if (pendingPage === 1) fetchPendingPayments();
                fetchBillingData();
                fetchData();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to submit review.";
                toast.error(msg, { id: tid });
            })
            .finally(() => setSubmittingReview(false));
    };


    // Search and filter users list
    const filteredUsers = users;

    return (
        <AdminNavigation
            activeTab={activeTab}
            onSelect={setActiveTab}
            onRefresh={syncDashboard}
            pendingCount={pendingCount}
            lockedCount={platformAnalytics?.safety_disputes?.locked_orders_count ?? 0}
        >
            {activeTab === 'APPEARANCE' && <Appearance />}
            {/* TAB CONTENT: ANALYTICS OVERVIEW */}
            {activeTab === 'ANALYTICS' && (
                <div className="space-y-8 animate-fadeIn">
                    {analyticsError && <p role="alert" className="admin-error-text text-sm">Unable to load platform analytics. Use Sync to retry.</p>}
                    {analyticsLoading && <p role="status" className="text-sm text-ui-muted">Loading platform analytics…</p>}
                    {/* Key metrics */}
                    <div className="admin-summary">
                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Gross sales</span>
                                <TrendingUp size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value">{gpv == null ? '—' : formatPrice(gpv)}</span>
                                <p className="admin-kpi-caption">Completed orders</p>
                            </div>
                        </Motion.div>

                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Commission</span>
                                <DollarSign size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value admin-accent-text">{platformCut == null ? '—' : formatPrice(platformCut)}</span>
                                <p className="admin-kpi-caption">Accrued billing commission</p>
                            </div>
                        </Motion.div>

                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Active stores</span>
                                <Store size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value">{activeStoresCount}</span>
                            </div>
                        </Motion.div>

                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Registered users</span>
                                <Users size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value">{totalUsersCount}</span>
                            </div>
                        </Motion.div>
                    </div>

                    {/* Recharts Graphical Dashboards Grid */}
                    <div className="admin-charts">
                        {/* Area Chart: Revenue Trend */}
                        <div className="admin-panel rounded-2xl p-4 md:p-6 min-w-0 flex flex-col">
                            <div className="mb-4">
                                <h3 className="text-base font-bold text-ui-text">Sales and commission</h3>
                                <p className="text-xs text-ui-muted mt-1">Daily totals ({defaultCurrency.code})</p>
                            </div>
                            <div className="h-[300px] w-full mt-2">
                                <ResponsiveContainer width="99%" height={300} initialDimension={{ width: 300, height: 300 }}>
                                    <AreaChart accessibilityLayer data={getTrendData()} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="var(--admin-chart-gold)" stopOpacity={0.24}/>
                                                <stop offset="95%" stopColor="var(--admin-chart-gold)" stopOpacity={0.0}/>
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-border)" />
                                        <XAxis dataKey="name" stroke="var(--ui-muted)" fontSize=".8125rem" tickLine={false} minTickGap={20} />
                                        <YAxis width="auto" tickFormatter={v => compactAxis(v, defaultCurrency)} stroke="var(--ui-muted)" fontSize=".8125rem" tickLine={false} tickCount={4} minTickGap={18} />
                                        <Tooltip trigger={chartTrigger} formatter={v => formatPrice(v)} contentStyle={chartTooltipStyle} />
                                        <Area isAnimationActive={false} type="monotone" dataKey="Volume" stroke="var(--admin-chart-gold)" strokeWidth={3} fillOpacity={1} fill="url(#colorVolume)" name="Sales" />
                                        <Area isAnimationActive={false} type="monotone" dataKey="Commission" stroke="var(--admin-chart-teal)" strokeWidth={2} fillOpacity={0} name="Commission" />
                                        <Legend wrapperStyle={{ fontSize: '.8125rem', paddingTop: '10px' }} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Bar Chart: Store comparison */}
                        <div className="admin-panel rounded-2xl p-4 md:p-6 min-w-0 flex flex-col">
                            <div className="mb-4">
                                <h3 className="text-base font-bold text-ui-text">Top stores</h3>
                                <p className="text-xs text-ui-muted mt-1">Completed sales ({defaultCurrency.code})</p>
                            </div>
                            <div className="h-[300px] w-full mt-2">
                                <ResponsiveContainer width="99%" height={300} initialDimension={{ width: 300, height: 300 }}>
                                    <BarChart accessibilityLayer data={getStorePerformanceData()} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-border)" />
                                        <XAxis dataKey="name" stroke="var(--ui-muted)" tickLine={false} interval={0}
                                            tick={({ x, y, index, width }) => {
                                                const rows = getStorePerformanceData();
                                                const cell = width / rows.length;
                                                const row = rows[index];
                                                return <foreignObject x={x - cell / 2} y={y} width={cell} height={24}>
                                                    <div className="px-1 text-center text-xs text-ui-muted">
                                                        <StoreName truncate business={row?.business}>{row?.name}</StoreName>
                                                    </div>
                                                </foreignObject>;
                                            }} />
                                        <YAxis width="auto" tickFormatter={v => compactAxis(v, defaultCurrency)} stroke="var(--ui-muted)" fontSize=".8125rem" tickLine={false} tickCount={4} minTickGap={18} />
                                        <Tooltip trigger={chartTrigger} formatter={v => formatPrice(v)} contentStyle={chartTooltipStyle}
                                            labelFormatter={(name, rows) => <StoreName business={rows[0]?.payload?.business}>{name}</StoreName>} />
                                        <Bar isAnimationActive={false} dataKey="Sales" fill="var(--admin-chart-teal)" radius={[8, 8, 0, 0]} name="Completed Sales">
                                            {getStorePerformanceData().map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={index === 0 ? 'var(--admin-chart-gold)' : 'var(--admin-chart-teal)'} />
                                            ))}
                                        </Bar>
                                        <Legend wrapperStyle={{ fontSize: '.8125rem', paddingTop: '10px' }} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Pie Chart: Order status ratio */}
                        <div className="admin-panel rounded-2xl p-4 md:p-6 min-w-0 flex flex-col admin-chart-wide">
                            <div className="mb-4 flex flex-wrap justify-between items-center gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-ui-text">Orders by stage</h3>
                                    <p className="text-xs text-ui-muted mt-1">{platformAnalytics?.date_range && [platformAnalytics.date_range.from, platformAnalytics.date_range.to].join(' – ')}</p>
                                </div>
                                <span className="text-xs bg-ui-panel text-ui-muted px-3 py-1.5 rounded-full font-semibold">
                                    Total: {platformAnalytics?.state_funnel ? Object.values(platformAnalytics.state_funnel).reduce((sum, count) => sum + Number(count), 0) : '—'} orders
                                </span>
                            </div>
                            <div className="grid grid-cols-1 admin-chart-pie-grid items-center gap-6">
                                <div className="h-[250px] w-full min-w-0">
                                    <ResponsiveContainer width="99%" height={250} initialDimension={{ width: 250, height: 250 }}>
                                        <PieChart accessibilityLayer>
                                            <Pie isAnimationActive={false}
                                                data={getOrderStatesData()}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={90}
                                                paddingAngle={4}
                                                dataKey="value"
                                            >
                                                {getOrderStatesData().map((entry, index) => (
                                                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip trigger={chartTrigger} contentStyle={chartTooltipStyle} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-2 custom-scrollbar">
                                    {getOrderStatesData().map((entry, idx) => (
                                        <div key={idx} className="flex items-center justify-between p-2.5 bg-ui-panel rounded-xl">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}></div>
                                                <span className="text-sm text-ui-muted font-semibold">{entry.name}</span>
                                            </div>
                                            <span className="text-sm font-bold tabular-nums text-ui-text bg-ui-panel px-2 py-1 rounded-md">{entry.value}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Spatial & Logistics Analytics Section */}
                    {platformAnalytics?.spatial_analytics && (
                        <div className="admin-panel rounded-2xl p-4 md:p-6 space-y-6 mt-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-ui-border pb-4">
                                <div>
                                    <h3 className="text-lg font-bold text-ui-text flex items-center gap-2">
                                        <MapPin className="admin-accent-text" size={20} /> Geolocation & Delivery Logistics
                                    </h3>
                                    <p className="text-xs text-ui-muted mt-1">Spatial density modeling and dispatch distance metrics</p>
                                </div>
                                <div className="text-xs bg-ui-panel text-ui-muted px-3 py-1.5 rounded-full font-mono flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full admin-fill-success animate-pulse"></span>
                                    {platformAnalytics.spatial_analytics.total_deliveries_analyzed} Deliveries Tracked
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Proximity KPIs */}
                                <div className="space-y-4">
                                    <div className="p-5 bg-ui-inset rounded-2xl flex items-center gap-4 relative overflow-hidden group hover:border-[var(--ui-success-border)] transition-colors">
                                        <div className="absolute -right-4 -bottom-4 w-16 h-16 admin-success-bg rounded-full blur-xl pointer-events-none group-hover:bg-[var(--ui-success-bg)] transition-all"></div>
                                        <div className="p-3 admin-success-bg border admin-success-border rounded-xl admin-success-text">
                                            <Navigation size={20} className="rotate-45" />
                                        </div>
                                        <div>
                                            <span className="text-xs text-ui-muted uppercase font-semibold tracking-wider">Avg Proximity</span>
                                            <div className="text-2xl font-bold text-ui-text font-mono mt-0.5">
                                                {platformAnalytics.spatial_analytics.average_distance_km} <span className="text-xs font-sans text-ui-muted font-normal">km</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-5 bg-ui-inset rounded-2xl flex items-center gap-4 relative overflow-hidden group hover:border-[var(--ui-info-border)] transition-colors">
                                        <div className="absolute -right-4 -bottom-4 w-16 h-16 admin-info-bg rounded-full blur-xl pointer-events-none group-hover:bg-[var(--ui-info-bg)] transition-all"></div>
                                        <div className="p-3 admin-info-bg border admin-info-border rounded-xl admin-info-text">
                                            <Compass size={20} />
                                        </div>
                                        <div>
                                            <span className="text-xs text-ui-muted uppercase font-semibold tracking-wider">Max Dispatch Reach</span>
                                            <div className="text-2xl font-bold text-ui-text font-mono mt-0.5">
                                                {platformAnalytics.spatial_analytics.max_distance_km} <span className="text-xs font-sans text-ui-muted font-normal">km</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Logistics Range Zone Distributions */}
                                <div className="p-5 bg-ui-inset rounded-2xl flex flex-col justify-between">
                                    <div>
                                        <h4 className="text-xs font-semibold uppercase text-ui-muted tracking-wider mb-4">Logistics Zone Demographics</h4>
                                        <div className="space-y-4">
                                            {/* Hyper-local */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="admin-success-text">Hyper-Local (≤ 0.5km)</span>
                                                    <span className="text-ui-text font-mono">{platformAnalytics.spatial_analytics.zones.hyperlocal} ({platformAnalytics.spatial_analytics.total_deliveries_analyzed ? Math.round((platformAnalytics.spatial_analytics.zones.hyperlocal / platformAnalytics.spatial_analytics.total_deliveries_analyzed) * 100) : 0}%)</span>
                                                </div>
                                                <div className="w-full bg-ui-inset h-2.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="admin-fill-success h-full rounded-full transition-all duration-1000"
                                                        style={{ width: `${platformAnalytics.spatial_analytics.total_deliveries_analyzed ? (platformAnalytics.spatial_analytics.zones.hyperlocal / platformAnalytics.spatial_analytics.total_deliveries_analyzed) * 100 : 0}%` }}
                                                    ></div>
                                                </div>
                                            </div>

                                            {/* Medium-range */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="admin-info-text">Medium-Range (0.5 - 2km)</span>
                                                    <span className="text-ui-text font-mono">{platformAnalytics.spatial_analytics.zones.medium} ({platformAnalytics.spatial_analytics.total_deliveries_analyzed ? Math.round((platformAnalytics.spatial_analytics.zones.medium / platformAnalytics.spatial_analytics.total_deliveries_analyzed) * 100) : 0}%)</span>
                                                </div>
                                                <div className="w-full bg-ui-inset h-2.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="admin-fill-info h-full rounded-full transition-all duration-1000"
                                                        style={{ width: `${platformAnalytics.spatial_analytics.total_deliveries_analyzed ? (platformAnalytics.spatial_analytics.zones.medium / platformAnalytics.spatial_analytics.total_deliveries_analyzed) * 100 : 0}%` }}
                                                    ></div>
                                                </div>
                                            </div>

                                            {/* Long-range */}
                                            <div>
                                                <div className="flex justify-between text-xs font-bold mb-1">
                                                    <span className="text-indigo-400">Long-Range (&gt; 2km)</span>
                                                    <span className="text-ui-text font-mono">{platformAnalytics.spatial_analytics.zones.long} ({platformAnalytics.spatial_analytics.total_deliveries_analyzed ? Math.round((platformAnalytics.spatial_analytics.zones.long / platformAnalytics.spatial_analytics.total_deliveries_analyzed) * 100) : 0}%)</span>
                                                </div>
                                                <div className="w-full bg-ui-inset h-2.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="admin-fill-violet h-full rounded-full transition-all duration-1000"
                                                        style={{ width: `${platformAnalytics.spatial_analytics.total_deliveries_analyzed ? (platformAnalytics.spatial_analytics.zones.long / platformAnalytics.spatial_analytics.total_deliveries_analyzed) * 100 : 0}%` }}
                                                    ></div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Platform Automated Insights Feed */}
                                <div className="p-5 bg-ui-inset rounded-2xl flex flex-col justify-between">
                                    <div>
                                        <h4 className="text-xs font-semibold uppercase text-ui-muted tracking-wider mb-3">AI Logistics & Platform Insights</h4>
                                        <div className="space-y-2.5 max-h-[180px] overflow-y-auto pr-1 custom-scrollbar">
                                            {platformAnalytics.insights && platformAnalytics.insights.map((insight, idx) => (
                                                <div key={idx} className="flex gap-2 text-xs text-ui-muted bg-ui-panel p-2.5 rounded-xl leading-relaxed">
                                                    <Lightbulb size={12} className="admin-accent-text shrink-0 mt-0.5" />
                                                    <span>{insight}</span>
                                                </div>
                                            ))}
                                            {(!platformAnalytics.insights || platformAnalytics.insights.length === 0) && (
                                                <div className="text-xs text-ui-muted text-center py-8">
                                                    Generating platform insights...
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Safety & Dispute Alert Banner */}
                    {platformAnalytics?.safety_disputes?.locked_orders_count > 0 && (
                        <div className="p-5 admin-error-bg border admin-error-border rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 animate-pulse">
                            <div className="flex items-center gap-3">
                                <AlertTriangle className="admin-error-text" size={24} />
                                <div className="text-left">
                                    <h4 className="text-sm font-semibold text-ui-text uppercase tracking-tight">Active Platform Lockouts Detected</h4>
                                    <p className="text-xs admin-error-text font-medium">There are currently {platformAnalytics.safety_disputes.locked_orders_count} locked suspicious orders requiring dispute resolution.</p>
                                </div>
                            </div>
                            <button onClick={() => setActiveTab('SUPPORT_SETTINGS')} className="px-4 py-2 admin-fill-error hover:bg-[var(--ui-error-text)] text-ui-text rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer">
                                View Disputes
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* TAB CONTENT: STORES HUB & SUSPENSION KEYS */}
            {activeTab === 'MANAGEMENT' && (
                <div className="space-y-8 animate-fadeIn">
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8">
                        {/* Quick Register Account Form */}
                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="admin-panel rounded-2xl p-6">
                            <h2 className="text-xl md:text-2xl font-bold mb-6 text-ui-text flex items-center gap-2.5"><UserPlus className="admin-accent-text" size={20} /> Create an account</h2>
                            <form onSubmit={handleCreateSeller} className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">First Name</label>
                                        <input type="text" required placeholder="First name" value={newFirstName} onChange={e => setNewFirstName(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Last Name</label>
                                        <input type="text" required placeholder="Last name" value={newLastName} onChange={e => setNewLastName(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Email Address</label>
                                        <input type="email" required placeholder="Email address" value={newEmail} onChange={e => setNewEmail(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Phone Number</label>
                                        <input type="text" required placeholder="Phone number" value={newPhone} onChange={e => setNewPhone(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Username</label>
                                        <input type="text" required placeholder="Username" value={newUsername} onChange={e => setNewUsername(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Password</label>
                                        <input type="password" required placeholder="Password" value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Assigned Role</label>
                                        <select required value={newRole} onChange={e => setNewRole(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus transition-all text-ui-text">
                                            <option value="CUSTOMER">Customer</option>
                                            <option value="SELLER">Seller</option>
                                            {userRole === 'SUPERUSER' && <option value="ADMIN">Admin</option>}
                                            {userRole === 'SUPERUSER' && <option value="SUPERUSER">Superuser</option>}
                                            <option value="CHEF">Chef</option>
                                            <option value="DELIVERY">Driver</option>
                                            <option value="ACCOUNTANT">Accountant</option>
                                            <option value="CHAPUUSTAFF">Chapuu Staff</option>
                                        </select>
                                    </div>
                                </div>
                                <button type="submit" className="w-full admin-fill-accent hover:bg-[var(--admin-accent-solid)] admin-on-solid font-bold py-2.5 px-4 rounded-lg text-sm transition-all cursor-pointer mt-4">Create User</button>
                            </form>
                        </Motion.div>

                        {/* New Store Instance Form */}
                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="admin-panel rounded-2xl p-6">
                            <h2 className="text-xl md:text-2xl font-bold mb-6 text-ui-text flex items-center gap-2.5"><Store className="admin-accent-text" size={20} /> Register New Store</h2>
                            <form onSubmit={handleCreateStore} className="space-y-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Store Name</label>
                                        <input type="text" required placeholder="Store name" value={newStoreName} onChange={e => setNewStoreName(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Store Type</label>
                                        <select required value={newStoreType} onChange={e => setNewStoreType(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus transition-all text-ui-text">
                                            <option value="RESTAURANT">Restaurant</option>
                                            <option value="SHOP">Shop</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs text-ui-muted mb-1">Address / Location</label>
                                    <div className="flex gap-2">
                                        <input type="text" required placeholder="Address / location" value={newStoreAddress} onChange={e => setNewStoreAddress(e.target.value)} className="flex-1 bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                        <button type="button" onClick={handleGetNewStoreLocation} className="px-3 bg-ui-inset hover:bg-ui-inset rounded-lg text-xs font-bold text-ui-muted hover:text-ui-text transition-colors cursor-pointer flex items-center gap-1.5">
                                            <MapPin size={12} className="admin-accent-text shrink-0" />
                                            <span>Locate</span>
                                        </button>
                                    </div>
                                    {(newLatitude || newLongitude) && (
                                        <div className="text-xs admin-accent-text mt-1 font-mono">
                                            Coordinates: {newLatitude || '0.000000'}, {newLongitude || '0.000000'}
                                        </div>
                                    )}
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Contact Phone</label>
                                        <input type="text" placeholder="Contact phone" value={newContactPhone} onChange={e => setNewContactPhone(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Contact Email</label>
                                        <input type="email" placeholder="Contact email" value={newContactEmail} onChange={e => setNewContactEmail(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus placeholder-ui-muted transition-all text-ui-text" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <AdminTargetPicker
                                        id="store-owner"
                                        label="Assign Store Owner"
                                        endpoint="/users/"
                                        roles="SELLER,ADMIN"
                                        value={selectedOwner}
                                        onChange={setSelectedOwner}
                                        emptyLabel="Select User Profile"
                                        required
                                    />
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Store Logo / Banner Image</label>
                                        <input type="file" accept="image/*" onChange={e => setNewStoreImage(e.target.files[0])} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus text-ui-muted file:mr-3 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-[var(--admin-accent-bg)] file:text-[var(--admin-accent-text)] transition-all" />
                                    </div>
                                </div>
                                <button type="submit" className="w-full admin-fill-accent hover:bg-[var(--admin-accent-solid)] admin-on-solid font-bold py-2.5 px-4 rounded-lg text-sm transition-all cursor-pointer mt-4">Create store</button>
                            </form>
                        </Motion.div>
                    </div>

                    {/* Stores List view with Suspension controllers */}
                    <div className="admin-panel rounded-2xl p-4 md:p-6">
                        <h2 className="text-xl md:text-2xl font-bold mb-6 text-ui-text flex items-center gap-2.5"><Home className="admin-accent-text" size={20} /> Stores</h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                            {stores.map(s => {
                                const storeOwnerName = users.find(u => u.id === s.owner)?.username || `Owner #${s.owner}`;
                                return (
                                    <div key={s.id} className={`p-3 sm:p-4 rounded-xl transition-colors flex flex-col group ${s.is_active ? 'bg-ui-inset' : 'admin-error-bg'}`}>
                                        <div className="flex flex-wrap justify-between items-start gap-2 mb-2">
                                            <h3 className="font-bold text-base text-ui-text group-hover:text-[var(--admin-accent-text)] transition-colors leading-snug break-words"><StoreName business={s.is_business}>{s.name}</StoreName></h3>
                                            <span className={`text-xs font-semibold px-2 py-0.5 rounded max-w-full ${s.store_type === 'SHOP' ? 'admin-accent-bg admin-accent-text' : 'admin-warning-bg admin-warning-text'}`}>
                                                {s.store_type}
                                            </span>
                                        </div>
                                        {(() => {
                                            if (!s.free_trial_start || !s.free_trial_end) return null;
                                            const now = new Date();
                                            const start = new Date(s.free_trial_start);
                                            const end = new Date(s.free_trial_end);

                                            if (now >= start && now <= end) {
                                                return (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase admin-success-bg admin-success-text border admin-success-border px-2 py-0.5 rounded mb-2 self-start animate-pulse">
                                                        Trial (Active)
                                                    </span>
                                                );
                                            } else if (now < start) {
                                                return (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase admin-info-bg admin-info-text border admin-info-border px-2 py-0.5 rounded mb-2 self-start">
                                                        Trial (Scheduled)
                                                    </span>
                                                );
                                            } else {
                                                return (
                                                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase bg-ui-inset text-ui-muted px-2 py-0.5 rounded mb-2 self-start">
                                                        Trial (Expired)
                                                    </span>
                                                );
                                            }
                                        })()}
                                        <p className="text-xs text-ui-muted mb-3 line-clamp-1 flex items-center gap-1">Location: {s.location}</p>

                                        {/* Store information indicators */}
                                        <div className="space-y-1 mt-auto pt-3 border-t border-ui-border text-xs text-ui-muted">
                                            <div className="flex flex-wrap gap-x-2 justify-between"><span className="uppercase tracking-tight font-semibold">Vendor:</span> <span className="font-bold text-ui-muted">@{storeOwnerName}</span></div>
                                            <div className="flex flex-wrap gap-x-2 justify-between"><span className="uppercase tracking-tight font-semibold">Phone:</span> <span className="text-ui-muted">{s.contact_phone || 'None'}</span></div>
                                        </div>

                                        <div className="flex flex-wrap justify-between items-center mt-5 pt-3 border-t border-ui-border gap-2">
                                            {/* SUSPENSION TOGGLE SWITCH (Live lock/unlock) */}
                                            <button
                                                onClick={() => handleToggleStoreActive(s.id, s.is_active)}
                                                disabled={storeLockLoading === s.id}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                                                    s.is_active
                                                        ? 'admin-error-bg admin-error-text border admin-error-border hover:bg-[var(--ui-error-text)] hover:text-[var(--admin-solid-text)]'
                                                        : 'admin-accent-bg admin-accent-text border admin-accent-border hover:bg-[var(--admin-accent-solid)] hover:text-ui-on-primary shadow-md'
                                                }`}
                                            >
                                                {storeLockLoading === s.id ? (
                                                    <RefreshCw size={10} className="animate-spin" />
                                                ) : s.is_active ? (
                                                    <Ban size={10} />
                                                ) : (
                                                    <Power size={10} />
                                                )}
                                                {s.is_active ? 'Suspend' : 'Activate'}
                                            </button>

                                            <button
                                                onClick={() => {
                                                    setEditingStore(s);
                                                    setEditStoreData({ name: s.name, location: s.location, contact_phone: s.contact_phone || '', contact_email: s.contact_email || '', is_active: s.is_active, directions: s.directions || '', requires_table_for_dine_in: s.requires_table_for_dine_in !== false, free_trial_start: formatDateTimeLocal(s.free_trial_start), free_trial_end: formatDateTimeLocal(s.free_trial_end) });
                                                    setEditLatitude(s.latitude || '');
                                                    setEditLongitude(s.longitude || '');
                                                }}
                                                className="px-3 py-1.5 bg-ui-inset text-ui-text rounded-lg hover:bg-ui-border transition-all text-xs font-bold cursor-pointer"
                                            >
                                                Edit
                                            </button>

                                            <Link
                                                to={`/admin/print-branding/${s.id}`}
                                                className="px-2.5 py-1.5 bg-ui-inset text-ui-text rounded-lg hover:bg-ui-border transition-all text-xs font-bold flex items-center gap-1.5"
                                                title="Print Branded Packaging Templates"
                                            >
                                                <Printer size={12} /> Packaging
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <PaginationControls
                            page={storesPage}
                            totalPages={storesPagination.totalPages}
                            onPageChange={setStoresPage}
                            isLoading={storesLoading}
                        />
                    </div>
                </div>
            )}

            {activeTab === 'PLATFORM_NUMBERS' && <CommissionAccounts templates={globalPaymentMethods}/>}
            {activeTab === 'PAYMENTS' && (
                <div className="admin-payments space-y-5">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <p className="text-sm text-ui-muted">Shared provider names and logos for stores and Chapuu commissions.</p>
                        <button type="button" className="inline-flex items-center gap-2 rounded-full bg-ui-inset min-h-11 px-4 text-sm font-semibold" onClick={()=>setActiveTab('PLATFORM_NUMBERS')}>
                            <Landmark size={17}/> Platform payment numbers
                        </button>
                    </div>
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 md:gap-8 items-start">
                        {/* Global payment method creator/editor form */}
                        {userRole === 'SUPERUSER' ? (
                            <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="admin-panel rounded-2xl p-6 xl:col-span-1">
                                <h2 className="text-lg font-semibold mb-4">

                                    {editingGlobalPayment ? 'Edit template' : 'New template'}
                                </h2>
                                <form onSubmit={handleSaveGlobalPayment} className="space-y-5">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Provider name</label>
                                        <input type="text" required placeholder="Payment provider name" value={globalPaymentName} onChange={e => setGlobalPaymentName(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all placeholder-ui-muted" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Provider logo</label>
                                        <input key={editingGlobalPayment?.id ?? 'new'} type="file" accept="image/*" onChange={e => setGlobalPaymentLogo(e.target.files[0])} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text file:mr-3 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-[var(--admin-accent-bg)] file:text-[var(--admin-accent-text)] transition-all" />
                                        <p className="text-xs text-ui-muted mt-1">Leave blank to keep the current logo.</p>
                                    </div>

                                    <div className="space-y-3 pt-2">
                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <span className="text-xs font-bold text-ui-text block">Require account details</span>
                                                <p className="text-xs text-ui-muted">For mobile money and bank transfers</p>
                                            </div>
                                            <input type="checkbox" aria-label="Require account details" checked={globalPaymentRequires} onChange={e => setGlobalPaymentRequires(e.target.checked)} className="accent-primary-500 w-5 h-5 rounded cursor-pointer" />
                                        </div>

                                        <div className="flex items-center justify-between gap-3">
                                            <div>
                                                <span className="text-xs font-bold text-ui-text block">Active template</span>
                                                <p className="text-xs text-ui-muted">Use for store and platform payments</p>
                                            </div>
                                            <input type="checkbox" aria-label="Active template" checked={globalPaymentActive} onChange={e => setGlobalPaymentActive(e.target.checked)} className="accent-primary-500 w-5 h-5 rounded cursor-pointer" />
                                        </div>
                                    </div>

                                    <div className="flex gap-2 pt-4">
                                        {editingGlobalPayment && (
                                            <button type="button" onClick={() => {
                                                setEditingGlobalPayment(null);
                                                setGlobalPaymentName('');
                                                setGlobalPaymentLogo(null);
                                                setGlobalPaymentRequires(true);
                                                setGlobalPaymentActive(true);
                                            }} className="w-1/3 py-2 px-4 hover:bg-ui-inset text-ui-muted rounded-lg font-bold text-sm cursor-pointer transition-all">Cancel</button>
                                        )}
                                        <button type="submit" className={`py-2.5 px-4 admin-fill-accent hover:bg-[var(--admin-accent-solid)] text-ui-on-primary rounded-lg font-bold text-sm transition-all    cursor-pointer ${editingGlobalPayment ? 'w-2/3' : 'w-full'}`}>
                                            {editingGlobalPayment ? 'Save Changes' : 'Add template'}
                                        </button>
                                    </div>
                                </form>
                            </Motion.div>
                        ) : null}

                        {/* List of global payment methods configured */}
                        <div className={`admin-panel rounded-2xl p-4 md:p-6 space-y-5 ${userRole==='SUPERUSER'?'xl:col-span-2':'xl:col-span-3'}`}>
                            <div>
                                <h3 className="text-base font-bold text-ui-text">Payment templates</h3>
                                <p className="text-xs text-ui-muted mt-1">{userRole==='SUPERUSER'?'Choose which providers are available.':'Only the platform owner can edit these templates.'}</p>
                            </div>

                            <div className="grid grid-cols-1 gap-5">
                                {globalPaymentMethods.map(pm => (
                                    <div key={pm.id} className="flex flex-wrap gap-2 items-center justify-between">
                                        <div className="flex items-center gap-3 overflow-hidden">
                                            <ProviderMark name={pm.name} logo={pm.logo_url || pm.logo}/>
                                            <div className="overflow-hidden">
                                                <h4 className="font-bold text-sm text-ui-text line-clamp-1">{pm.name}</h4>
                                                <div className="flex flex-wrap gap-2 mt-1">
                                                    <span className={`text-sm text-ui-muted `}>
                                                        {pm.requires_account_details ? 'Account required' : 'Cash'}
                                                    </span>
                                                    <span className={`text-sm font-medium before:content-['·'] before:mr-2 ${pm.is_active ? 'admin-success-text' : 'text-ui-muted'}`}>
                                                        {pm.is_active ? 'Active' : 'Inactive'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {userRole === 'SUPERUSER' && (
                                            <div className="flex gap-1">
                                                <button onClick={() => {
                                                    setGlobalPaymentLogo(null);
                                                    setEditingGlobalPayment(pm);
                                                    setGlobalPaymentName(pm.name);
                                                    setGlobalPaymentRequires(pm.requires_account_details);
                                                    setGlobalPaymentActive(pm.is_active);
                                                }} className="p-2 bg-ui-inset hover:bg-[var(--admin-accent-solid)] hover:text-ui-on-primary rounded-lg text-ui-muted transition-colors cursor-pointer" title="Edit method">
                                                    <Edit2 size={13} />
                                                </button>
                                                <button onClick={() => handleDeleteGlobalPayment(pm.id)} className="p-2 bg-ui-inset hover:bg-[var(--ui-error-text)] hover:text-[var(--admin-solid-text)] rounded-lg text-ui-muted transition-colors cursor-pointer" title="Remove method">
                                                    <Trash2 size={13} />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                {globalPaymentMethods.length === 0 && (
                                    <div className="col-span-full py-8 text-center text-xs text-ui-muted border-dashed rounded-2xl">
                                        No provider templates yet.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: ROLE & ACCESS HUB */}
            {activeTab === 'USERS' && (
                <div className="admin-panel rounded-2xl p-4 sm:p-6 animate-fadeIn">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4 flex-wrap">
                        <div>
                            <h2 className="text-xl md:text-2xl font-bold text-ui-text flex items-center gap-2.5"><Users className="text-ui-muted shrink-0" size={20} aria-hidden="true" /> User roles</h2>
                            <p className="text-xs text-ui-muted mt-1">Control roles and employment scopes</p>
                        </div>

                        {/* Search field */}
                        <div className="relative w-full sm:w-64 max-w-full">
                            <Search className="absolute left-3 top-3 text-ui-muted" size={16} />
                            <input
                                type="text"
                                aria-label="Search users by username"
                                placeholder="Search by username"
                                value={searchUser}
                                onChange={e => { setSearchUser(e.target.value); setUsersPage(1); }}
                                className="w-full bg-ui-inset rounded-full pl-9 pr-4 py-2 text-sm text-ui-text placeholder-ui-muted focus:border-ui-focus outline-none transition-all"
                            />
                        </div>
                    </div>

                    <div className="record-table-container record-table-container-roles">
                        <table role="table" aria-label="User roles" className="record-table text-left text-ui-muted">
                            <thead role="rowgroup" className="bg-ui-panel text-ui-muted border-b border-ui-border">
                                <tr role="row" className="font-semibold">
                                    <th role="columnheader" className="p-4">Username</th>
                                    <th role="columnheader" className="p-4">Assigned Role</th>
                                    <th role="columnheader" className="p-4">Store branch</th>
                                    <th role="columnheader" className="p-4 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody role="rowgroup">
                                {filteredUsers.map(u => (
                                    <tr role="row" key={u.id} className="hover:bg-ui-inset transition-colors">
                                        <RecordCell label="Username" className="p-4 font-semibold text-ui-text">
                                            @{u.username}
                                            {u.role === 'SELLER' && <div className="mt-1 flex flex-wrap items-center gap-2">
                                                <SellerBadge business={u.is_business} />
                                                {!u.is_business && u.is_active && canManage(u) && <button type="button"
                                                    disabled={updatingUser !== null}
                                                    onClick={() => updateAccess(u, { is_business: true })}
                                                    className="rounded-full bg-ui-inset px-3 py-2 text-xs font-bold disabled:opacity-50">
                                                    Upgrade to Business
                                                </button>}
                                            </div>}
                                        </RecordCell>
                                        <RecordCell label="Role" className="p-4">
                                            {!canManage(u) ? (
                                                <div className="flex items-center gap-1.5 text-ui-muted bg-ui-inset px-3 py-2 rounded-lg text-sm w-full max-w-[150px] cursor-not-allowed" title="Editing Admin/Superuser requires Platform Owner role">
                                                    <span className="w-2 h-2 rounded-full bg-ui-muted shrink-0" aria-hidden="true"></span>
                                                    <span>{u.role}</span>
                                                </div>
                                            ) : (
                                                <select
                                                    className="bg-ui-inset rounded-lg px-3 py-2 text-sm text-ui-text focus:outline-none focus:border-ui-focus transition-all w-full max-w-[150px]"
                                                    aria-label={`Role for @${u.username}`}
                                                    value={u.role}
                                                    disabled={updatingUser !== null}
                                                    onChange={e => updateAccess(u, { role: e.target.value })}
                                                >
                                                    <option value="CUSTOMER">Customer</option>
                                                    <option value="SELLER">Seller</option>
                                                    {userRole === 'SUPERUSER' && <option value="ADMIN">Admin</option>}
                                                    {userRole === 'SUPERUSER' && <option value="SUPERUSER">Superuser</option>}
                                                    <option value="CHEF">Chef</option>
                                                    <option value="DELIVERY">Driver</option>
                                                    <option value="ACCOUNTANT">Accountant</option>
                                                    <option value="CHAPUUSTAFF">Chapuu Staff</option>
                                                </select>
                                            )}
                                        </RecordCell>
                                        <RecordCell label="Store branch" className="p-4">
                                             {['CHEF', 'ACCOUNTANT', 'DELIVERY'].includes(u.role) ?
                                                <select className="w-full min-h-11 rounded-xl bg-ui-inset px-3 text-sm text-ui-text"
                                                    disabled={!canManage(u) || updatingUser !== null}
                                                    aria-label={`Store branch for @${u.username}`}
                                                    value={u.employed_store || ''}
                                                    onChange={e => updateAccess(u, { employed_store: e.target.value || null })}>
                                                    <option value="">Unassigned</option>
                                                    {u.employed_store && !stores.some(s => s.id === u.employed_store) &&
                                                        <option value={u.employed_store}>Store #{u.employed_store}</option>}
                                                    {stores.map(s => <option key={s.id} value={s.id}>{storeOption(s)}</option>)}
                                                </select> : <span className="text-ui-muted">—</span>}
                                        </RecordCell>
                                        <RecordCell label="Status" className="p-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                                <span className={u.is_active ? 'admin-success-text' : 'admin-error-text'}>{u.is_active ? 'Active' : 'Suspended'}</span>
                                                {canManage(u) && <button type="button" disabled={updatingUser !== null}
                                                    aria-label={(u.is_active ? 'Suspend @' : 'Restore @') + u.username}
                                                    onClick={() => updateAccess(u, { is_active: !u.is_active })}
                                                    className="min-h-11 rounded-full bg-ui-inset px-3 font-medium text-ui-text">
                                                    {u.is_active ? 'Suspend' : 'Restore'}
                                                </button>}
                                            </div>
                                        </RecordCell>
                                    </tr>
                                ))}
                                {filteredUsers.length === 0 && (
                                    <tr role="row">
                                        <td role="cell" colSpan="4" className="record-table-empty py-8 text-center text-xs text-ui-muted">
                                            No users found matching query.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginationControls
                        page={usersPage}
                        totalPages={usersPagination.totalPages}
                        onPageChange={setUsersPage}
                        isLoading={usersLoading}
                    />
                </div>
            )}

            {/* TAB CONTENT: NOTICES CENTER */}
            {activeTab === 'NOTICES' && (
                <div className="admin-panel rounded-2xl p-6 max-w-2xl mx-auto animate-fadeIn">
                    <h2 className="text-xl md:text-2xl font-bold mb-6 text-ui-text flex items-center gap-2.5"><Bell className="admin-accent-text" /> Broadcast System Alert</h2>
                    <form onSubmit={handlePostNotice} className="space-y-4">
                        <div>
                            <label className="block text-xs text-ui-muted mb-1">Alert Title</label>
                            <input type="text" required placeholder="Notice title" value={noticeTitle} onChange={e => setNoticeTitle(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all placeholder-ui-muted" />
                        </div>
                        <div>
                            <label className="block text-xs text-ui-muted mb-1">Notice Message Details</label>
                            <textarea required placeholder="Notice message details" rows="4" value={noticeMsg} onChange={e => setNoticeMsg(e.target.value)} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text placeholder-ui-muted resize-none transition-all" />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <AdminTargetPicker
                                id="notice-store"
                                label="Target Store"
                                endpoint="/stores/"
                                value={noticeTargetStore}
                                onChange={setNoticeTargetStore}
                                emptyLabel="Global Broadcast (All Stores)"
                            />
                            <AdminTargetPicker
                                id="notice-user"
                                label="Target User"
                                endpoint="/users/"
                                value={noticeTargetUser}
                                onChange={setNoticeTargetUser}
                                emptyLabel="All Registered Staff"
                            />
                        </div>

                        <button type="submit" className="w-full admin-fill-accent hover:bg-[var(--admin-accent-solid)] admin-on-solid font-bold py-2.5 px-4 rounded-lg text-sm transition-all cursor-pointer mt-4">Send System Broadcast</button>
                    </form>
                </div>
            )}

            {/* TAB CONTENT: APPLICATIONS */}
            {activeTab === 'APPLICATIONS' && (
                <div className="space-y-6 animate-fadeIn">
                    <div className="bg-ui-panel rounded-2xl p-4 sm:p-6">
                        <div>
                            <h2 className="text-xl md:text-2xl font-bold text-ui-text flex items-center gap-2.5">
                                <ClipboardList className="text-ui-muted shrink-0" aria-hidden="true" /> Seller applications
                            </h2>
                            <p className="text-sm text-ui-muted mt-1">Review and manage pending seller applications.</p>
                        </div>
                    </div>

                    <div className="bg-ui-panel rounded-2xl overflow-hidden">
                        {appsLoading ? (
                            <div className="p-8 text-center text-ui-muted flex flex-col items-center gap-4">
                                <div className="w-8 h-8 border-2 admin-accent-border border-t-primary-500 rounded-full animate-spin" />
                                Loading applications...
                            </div>
                        ) : appsError ? (
                            <p role="alert" className="p-8 text-center admin-error-text">Unable to load seller applications. Use Sync to retry.</p>
                        ) : applications.length === 0 ? (
                            <div className="p-12 text-center text-ui-muted">
                                <ClipboardList size={48} className="mx-auto mb-4 opacity-50" />
                                <p>No applications found.</p>
                            </div>
                        ) : (
                            <div className="record-table-container record-table-container-applications">
                                <table role="table" aria-label="Seller applications" className="record-table text-left">
                                    <thead role="rowgroup">
                                        <tr role="row" className="bg-ui-inset text-ui-muted border-b border-ui-border">
                                            <th role="columnheader" className="p-4 font-semibold">Store Name</th>
                                            <th role="columnheader" className="p-4 font-semibold">Applicant</th>
                                            <th role="columnheader" className="p-4 font-semibold">Type</th>
                                            <th role="columnheader" className="p-4 font-semibold">Status</th>
                                            <th role="columnheader" className="p-4 font-semibold">Date</th>
                                            <th role="columnheader" className="p-4 font-semibold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody role="rowgroup">
                                        {applications.map(app => (
                                            <tr role="row" key={app.id} className="hover:bg-ui-inset transition-colors group">
                                                <RecordCell label="Store" className="p-4">
                                                    <div className="font-bold text-sm text-ui-text">{app.store_name}</div>
                                                    <div className="record-table-desktop text-xs text-ui-muted">{app.location}</div>
                                                </RecordCell>
                                                <RecordCell label="Applicant" className="p-4">
                                                    <div className="text-sm text-ui-text font-medium">{app.applicant_name}</div>
                                                    <div className="record-table-desktop text-xs text-ui-muted">{app.contact_phone}</div>
                                                </RecordCell>
                                                <RecordCell label="Type" className="record-table-desktop p-4 font-medium">
                                                    {app.store_type || '—'}
                                                </RecordCell>
                                                <RecordCell label="Status" className="p-4">
                                                    <span className={`record-table-badge px-2.5 py-1 text-xs font-semibold rounded-full border ${
                                                        app.status === 'APPROVED' ? 'admin-success-bg admin-success-text admin-success-border' :
                                                        app.status === 'REJECTED' ? 'admin-error-bg admin-error-text admin-error-border' :
                                                        app.status === 'AWAITING_SIGNATURE' ? 'admin-violet-bg admin-violet-text admin-violet-border' :
                                                        'admin-warning-bg admin-warning-text admin-warning-border'
                                                    }`}>
                                                        {app.status?.replaceAll('_', ' ')}
                                                    </span>
                                                </RecordCell>
                                                <RecordCell label="Date" className="record-table-desktop p-4 text-ui-muted tabular-nums">
                                                    {new Date(app.created_at).toLocaleDateString()}
                                                </RecordCell>
                                                <td role="cell" className="p-4 record-table-action">
                                                    <button
                                                        type="button"
                                                        aria-label={`Review application for ${app.store_name}`}
                                                        onClick={() => setPreviewApp(app)}
                                                        className="px-3 py-2 bg-ui-primary text-ui-on-primary text-sm font-semibold rounded-lg transition-colors hover:opacity-90"
                                                    >
                                                        Review
                                                    </button>
                                                </td>
                                                <td role="cell" className="record-table-mobile">
                                                    <details>
                                                        <summary>Application details</summary>
                                                        <dl>
                                                            <div><dt>Location</dt><dd>{app.location || '—'}</dd></div>
                                                            <div><dt>Phone</dt><dd>{app.contact_phone || '—'}</dd></div>
                                                            <div><dt>Type</dt><dd>{app.store_type || '—'}</dd></div>
                                                            <div><dt>Applied</dt><dd>{new Date(app.created_at).toLocaleDateString()}</dd></div>
                                                        </dl>
                                                    </details>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        <PaginationControls page={appsPage} totalPages={appsTotalPages} onPageChange={setAppsPage} isLoading={appsLoading} />
                    </div>
                </div>
            )}

            {/* TAB CONTENT: SUPPORT_SETTINGS */}
            {activeTab === 'SUPPORT_SETTINGS' && (
                <div className="space-y-6 max-w-4xl mx-auto animate-fadeIn text-left">

                    <section aria-labelledby="handoff-heading">
                        <h2 id="handoff-heading" className="text-lg font-semibold">Handoff support</h2>
                        <p className="mb-4 mt-1 text-sm text-ui-muted">Orders with failed PIN attempts</p>
                        {ordersLoading ? <p role="status">Loading cases…</p> :
                            supportFailed ? <p role="alert">Could not load cases. <button onClick={fetchOrders} className="font-semibold underline">Retry</button></p> :
                            orders.length === 0 ? <p className="py-4 text-ui-muted">No handoffs need attention.</p> :
                            <div className="space-y-3">
                                {orders.map(o => (
                                    <article key={o.id} className="admin-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
                                        <div className="min-w-0 space-y-1 text-sm text-ui-muted wrap-anywhere">
                                            <h3 className="flex flex-wrap items-center gap-2 text-base font-semibold text-ui-text">
                                                Order #{o.id}
                                                <span className={o.is_locked ? 'admin-error-text text-sm' : 'admin-warning-text text-sm'}>
                                                    {o.is_locked ? 'Locked' : 'Review'} · {o.delivery_code_attempts || 0}/5 attempts
                                                </span>
                                            </h3>
                                            <p><StoreName business={o.store_is_business}>{o.store_name || 'Store #' + o.store}</StoreName> · {getStoreOwnerName(o.store)}</p>
                                            <p>{o.customer_name || 'Walk-in'} · {o.fulfillment_mode?.replaceAll('_', ' ').toLowerCase()}</p>
                                        </div>
                                        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                                            <button onClick={() => handleAdminResetLock(o.id)} className="min-h-11 grow whitespace-nowrap rounded-full bg-ui-inset px-4 text-sm font-semibold">
                                                {o.is_locked ? 'Unlock' : 'Reset attempts'}
                                            </button>
                                            {['READY', 'OUT_FOR_DELIVERY'].includes(o.state) &&
                                                <button onClick={() => handleAdminForceComplete(o.id)} className="admin-error-text admin-error-bg min-h-11 grow whitespace-nowrap rounded-full px-4 text-sm font-semibold">
                                                    Force complete
                                                </button>}
                                        </div>
                                    </article>
                                ))}
                                <PaginationControls page={ordersPage} totalPages={ordersPagination.totalPages} onPageChange={setOrdersPage} isLoading={ordersLoading} />
                            </div>}
                    </section>
                    {/* Platform Configuration Card */}
                    <div className="admin-panel rounded-2xl p-6 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 admin-accent-bg rounded-full blur-3xl pointer-events-none"></div>

                        {userRole !== 'SUPERUSER' && (
                            <p className="mb-5 text-sm text-ui-muted">Only the platform owner can edit support contacts and safety settings.</p>
                                            )}

                        <div className="flex items-center gap-2.5 mb-6 pb-3 border-b border-ui-border">
                            <Shield className="admin-accent-text" size={20} />
                            <div>
                                <h2 className="text-lg font-semibold text-ui-text uppercase tracking-tight">System Configuration Settings</h2>
                                <p className="text-xs text-ui-muted font-medium">Configure global support channels, priority seller support, and compliance guidelines.</p>
                            </div>
                        </div>

                        <form onSubmit={handleUpdateSupportConfig} className="space-y-6">

                            {/* General Customer Support Section */}
                            <div className="space-y-4">
                                <h3 className="text-xs font-semibold uppercase admin-accent-text tracking-wider font-mono">Customer Support Channels (FAQ View)</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Support Phone (tel:)</label>
                                        <input type="text" required readOnly={userRole !== 'SUPERUSER'} value={supportPhone} onChange={e => setSupportPhone(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. +255 700 000 000" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Support Email (mailto:)</label>
                                        <input type="email" required readOnly={userRole !== 'SUPERUSER'} value={supportEmail} onChange={e => setSupportEmail(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. support@chapuu.co.tz" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Support SMS (sms:)</label>
                                        <input type="text" required readOnly={userRole !== 'SUPERUSER'} value={supportSms} onChange={e => setSupportSms(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. +255 700 000 000" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">WhatsApp Contact Number</label>
                                        <input type="text" required readOnly={userRole !== 'SUPERUSER'} value={supportWhatsapp} onChange={e => setSupportWhatsapp(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. 255700000000" />
                                    </div>
                                </div>
                            </div>

                            <hr className="border-ui-border my-6" />

                            {/* Priority Seller Support Section */}
                            <div className="space-y-4">
                                <h3 className="text-xs font-semibold uppercase admin-error-text tracking-wider font-mono">Dedicated Seller Support Channels (Merchant View)</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Seller Support Phone</label>
                                        <input type="text" required readOnly={userRole !== 'SUPERUSER'} value={sellerSupportPhone} onChange={e => setSellerSupportPhone(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. +255 700 000 111" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Seller Support Email</label>
                                        <input type="email" required readOnly={userRole !== 'SUPERUSER'} value={sellerSupportEmail} onChange={e => setSellerSupportEmail(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. vendor-support@chapuu.co.tz" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Seller Support SMS</label>
                                        <input type="text" required readOnly={userRole !== 'SUPERUSER'} value={sellerSupportSms} onChange={e => setSellerSupportSms(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text transition-all font-mono ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="e.g. +255 700 000 111" />
                                    </div>
                                </div>
                            </div>

                            <hr className="border-ui-border my-6" />

                            {/* Warnings Configuration */}
                            <div className="space-y-4">
                                <h3 className="text-xs font-semibold uppercase text-ui-muted tracking-wider font-mono">Compliance & Policies</h3>
                                <div>
                                    <label className="block text-xs text-ui-muted mb-1">Platform Safety Warning Text</label>
                                    <textarea required readOnly={userRole !== 'SUPERUSER'} rows="3" value={policyWarning} onChange={e => setPolicyWarning(e.target.value)} className={`w-full bg-ui-inset  rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-ui-focus outline-none text-ui-text resize-none transition-all leading-relaxed font-medium ${userRole !== 'SUPERUSER' ? 'opacity-60 cursor-not-allowed' : ''}`} placeholder="Warning shown to store owners on pin locks or policy infractions" />
                                </div>
                            </div>

                            {userRole === 'SUPERUSER' && (
                                <button type="submit" className="w-full admin-fill-accent hover:bg-[var(--admin-accent-solid)] admin-on-solid font-semibold py-3 px-4 rounded-xl text-sm transition-all active:scale-95 cursor-pointer uppercase tracking-wider">
                                    Save Configuration
                                </button>
                            )}
                        </form>
                    </div>
                </div>
            )}

            {/* TAB CONTENT: COMMISSIONS & BILLING CENTER (NEW) */}
            {activeTab === 'COMMISSIONS' && (
                <div className="space-y-5 text-left">
                    {/* Commission summary */}
                    <div className="admin-summary">
                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Gross sales</span>
                                <TrendingUp size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value">
                                    {formatPrice(platformAnalytics?.kpi?.gpv ?? 0)}
                                </span>
                                <p className="admin-kpi-caption">Completed orders</p>
                            </div>
                        </Motion.div>

                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Commission</span>
                                <Coins size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value">
                                    {formatPrice(platformAnalytics?.kpi?.platform_commission ?? 0)}
                                </span>
                                <p className="admin-kpi-caption">Accrued billing commission</p>
                            </div>
                        </Motion.div>

                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Outstanding</span>
                                <DollarSign size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value admin-error-text">
                                    {billingTotals?.amount_owed == null ? '—' : formatPrice(billingTotals.amount_owed)}
                                </span>
                                <p className="admin-kpi-caption">Unpaid store balances</p>
                            </div>
                        </Motion.div>

                        <Motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="admin-kpi">
                            <div className="admin-kpi-heading">
                                <span className="admin-kpi-label">Settled</span>
                                <Check size={18} aria-hidden="true" />
                            </div>
                            <div>
                                <span className="admin-kpi-value admin-success-text">
                                    {billingTotals?.total_paid == null ? '—' : formatPrice(billingTotals.total_paid)}
                                </span>
                                <p className="admin-kpi-caption">Paid commissions</p>
                            </div>
                        </Motion.div>
                    </div>

                    <div className="grid items-start gap-3 xl:grid-cols-2">
                        <BillingPolicy />
                        <button type="button" className="flex items-center gap-3 rounded-2xl bg-ui-panel p-4 text-left text-sm" onClick={()=>setActiveTab('PLATFORM_NUMBERS')}>
                            <Landmark className="shrink-0 text-ui-muted" size={20}/>
                            <span><strong>Platform payment numbers</strong><span className="block text-ui-muted">Manage where sellers pay commissions</span></span>
                        </button>
                    </div>
                    {/* Pending review payout alerts queue */}
                    {pendingError && <p role="alert" className="text-sm admin-error-text">Unable to load pending commission reviews. Use Sync to retry.</p>}
                    {!pendingLoading && !pendingError && pendingCount === 0 && <p className="flex items-center gap-2 text-sm text-ui-muted"><Check size={16} className="admin-success-text"/> All payments reviewed</p>}
                    {pendingCount > 0 && (
                        <div className="space-y-4">
                            <div className="flex justify-between items-center pb-1">
                                <div className="flex items-center gap-2">
                                    <DollarSign className="admin-warning-text" size={20} />
                                    <div>
                                        <h3 className="text-base font-bold text-ui-text uppercase tracking-tight leading-tight">Payment reviews</h3>
                                        <p className="text-sm text-ui-muted">Verify the amount and reference before confirming payment.</p>
                                    </div>
                                </div>
                                <span className="admin-warning-bg admin-warning-text text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full shrink-0">
                                    {pendingCount} pending
                                </span>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {pendingPayments.map(p => (
                                    <div key={p.id} className="min-w-0 p-4 bg-ui-panel rounded-2xl flex flex-col justify-between gap-4">
                                        <div className="space-y-2">
                                            <div className="flex justify-between items-start">
                                                <h4 className="font-bold text-sm text-ui-text line-clamp-1"><StoreName truncate business={p.store_is_business}>{p.store_name}</StoreName></h4>
                                                <span className="text-xs font-mono font-semibold text-ui-muted bg-ui-inset px-2 py-0.5 rounded">
                                                    Due {p.due_date}
                                                </span>
                                            </div>
                                            <div className="space-y-1 text-sm text-ui-muted [overflow-wrap:anywhere]">
                                                <strong className="text-xl tabular-nums text-ui-text">{formatPrice(p.amount)}</strong>
                                                {p.billing_paused && <p className="admin-error-text">Seller access paused</p>}
                                                {Number(p.invoice_amount) !== Number(p.amount) && <p className="admin-error-text">Expected {formatPrice(p.invoice_amount)}</p>}
                                            </div>
                                            <div className="text-sm text-ui-muted [overflow-wrap:anywhere]">
                                                <div>From <span className="font-bold text-ui-text font-mono">@{p.submitted_by_username}</span></div>
                                                <div>Reference <span className="font-bold text-ui-text font-mono truncate">{p.transaction_id}</span></div>
                                            </div>

                                            <Recipient payment={p} />
                                            {p.receipt_screenshot && (
                                                <button type="button"
                                                    onClick={() => setReceiptPayment(p)}
                                                    className="mt-3 relative h-32 w-full rounded-xl overflow-hidden cursor-pointer group flex items-center justify-center bg-ui-panel hover:border-[var(--admin-accent-border)] transition-colors"
                                                    title="View payment receipt"
                                                >
                                                    <PrivateReceipt path={`/billing/payments/${p.id}/proof/`} alt="Payment receipt" className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300" />
                                                    <div className="absolute inset-0 bg-ui-inset opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-xs gap-1.5">
                                                        <Search size={14} className="text-ui-text" />
                                                        <span className="text-xs font-bold text-ui-text uppercase tracking-wider">View receipt</span>
                                                    </div>
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => {
                                                    setReviewingPayment(p);
                                                    setRejectionReason('');
                                                }}
                                                className="w-1/2 admin-error-bg hover:bg-[var(--ui-error-text)] hover:text-[var(--admin-solid-text)] admin-error-text min-h-11 rounded-full text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
                                            >
                                                <X size={12} /> Reject
                                            </button>
                                            <button
                                                disabled={submittingReview || Number(p.invoice_amount) !== Number(p.amount)} onClick={() => handleReviewPayment(p.id, true)}
                                                className="w-1/2 admin-fill-success hover:bg-[var(--ui-success-text)] text-ui-on-primary min-h-11 rounded-full text-sm font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                                            >
                                                <Check size={12} /> Confirm
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <PaginationControls page={pendingPage} totalPages={pendingTotalPages} onPageChange={setPendingPage} isLoading={pendingLoading} />

                    <details>
                        <summary className="cursor-pointer py-2 text-sm font-semibold">View performance rankings</summary>
                    {/* Rankings Columns Grid */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2">
                            <Award className="admin-accent-text" size={20} />
                            <h3 className="text-base font-bold text-ui-text uppercase tracking-wider font-mono">Store rankings</h3>
                        </div>

                        {rankingsFailed && (
                            <p role="alert" className="text-sm text-ui-muted">Some rankings could not load. <button type="button" onClick={fetchRankings} className="font-semibold underline">Retry</button></p>
                        )}
                        {rankingsData ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                {/* Top Sales GPV */}
                                <div className="admin-panel rounded-2xl p-5 flex flex-col hover:border-[var(--ui-warning-border)] transition-all">
                                    <div className="flex items-center justify-between mb-4 pb-2 border-b border-ui-border">
                                        <h4 className="text-xs font-bold admin-warning-text uppercase tracking-tight flex items-center gap-1.5"><Award size={14} /> Revenue Leaders</h4>
                                        <span className="text-xs text-ui-muted uppercase tracking-wider font-bold">Top GPV</span>
                                    </div>
                                    <div className="space-y-2 flex-1">
                                        {rankingsData.most_sales.map((item, idx) => (
                                            <Motion.div key={item.store_id} hover={{ y: -2, scale: 1.01 }} className="flex items-center justify-between p-2 bg-ui-inset rounded-xl">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-xs font-semibold w-4 admin-warning-text">#{idx+1}</span>
                                                    <span className="text-xs font-bold text-ui-muted truncate"><StoreName truncate business={item.store_is_business}>{item.store_name}</StoreName></span>
                                                </div>
                                                <span className="text-xs font-bold font-mono text-ui-text shrink-0">{formatPrice(item.value)}</span>
                                            </Motion.div>
                                        ))}
                                        {rankingsData.most_sales.length === 0 && (
                                            <div className="py-8 text-center text-xs text-ui-muted">No stores ranked yet.</div>
                                        )}
                                    </div>
                                </div>

                                {/* Loved by Users */}
                                <div className="admin-panel rounded-2xl p-5 flex flex-col hover:border-[var(--ui-warning-border)] transition-all">
                                    <div className="flex items-center justify-between mb-4 pb-2 border-b border-ui-border">
                                        <h4 className="text-xs font-bold admin-warning-text uppercase tracking-tight flex items-center gap-1.5"><ReviewStar size={14} /> Customer Favorites</h4>
                                        <span className="text-xs text-ui-muted uppercase tracking-wider font-bold">Loved</span>
                                    </div>
                                    <div className="space-y-2 flex-1">
                                        {rankingsData.loved.map((item, idx) => (
                                            <Motion.div key={item.store_id} hover={{ y: -2, scale: 1.01 }} className="flex items-center justify-between p-2 bg-ui-inset rounded-xl">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-xs font-semibold w-4 admin-warning-text">#{idx+1}</span>
                                                    <span className="text-xs font-bold text-ui-muted truncate"><StoreName truncate business={item.store_is_business}>{item.store_name}</StoreName></span>
                                                </div>
                                                <span className="text-xs font-bold admin-warning-text shrink-0 font-mono flex items-center gap-0.5">
                                                    {item.rating.toFixed(1)} <ReviewStar size={12} />
                                                    <span className="text-xs text-ui-muted font-normal">({item.rating_count})</span>
                                                </span>
                                            </Motion.div>
                                        ))}
                                        {rankingsData.loved.length === 0 && (
                                            <div className="py-8 text-center text-xs text-ui-muted">No user ratings yet.</div>
                                        )}
                                    </div>
                                </div>

                                {/* Lazy Stores */}
                                <div className="admin-panel rounded-2xl p-5 flex flex-col hover:border-[var(--ui-error-border)] transition-all">
                                    <div className="flex items-center justify-between mb-4 pb-2 border-b border-ui-border">
                                        <h4 className="text-xs font-bold admin-error-text uppercase tracking-tight flex items-center gap-1.5"><AlertTriangle size={14} /> Low Activity Tenants</h4>
                                        <span className="text-xs text-ui-muted uppercase tracking-wider font-bold">Inactive</span>
                                    </div>
                                    <div className="space-y-2 flex-1">
                                        {rankingsData.lazy.map((item, idx) => (
                                            <Motion.div key={item.store_id} hover={{ y: -2, scale: 1.01 }} className="flex items-center justify-between p-2 bg-ui-inset rounded-xl">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-xs font-semibold w-4 admin-error-text">#{idx+1}</span>
                                                    <div className="truncate">
                                                        <p className="text-xs font-bold text-ui-muted truncate"><StoreName truncate business={item.store_is_business}>{item.store_name}</StoreName></p>
                                                        <p className="text-xs text-ui-muted">Since {item.created_at}</p>
                                                    </div>
                                                </div>
                                                <span className="text-xs font-semibold font-mono text-ui-muted shrink-0 bg-ui-panel px-1.5 py-0.5 rounded">
                                                    {item.value} {item.value === 1 ? 'order' : 'orders'}
                                                </span>
                                            </Motion.div>
                                        ))}
                                        {rankingsData.lazy.length === 0 && (
                                            <div className="py-8 text-center text-xs text-ui-muted">No inactive stores.</div>
                                        )}
                                    </div>
                                </div>

                                {/* Transaction Volume */}
                                <div className="admin-panel rounded-2xl p-5 flex flex-col hover:border-[var(--ui-info-border)] transition-all">
                                    <div className="flex items-center justify-between mb-4 pb-2 border-b border-ui-border">
                                        <h4 className="text-xs font-bold admin-info-text uppercase tracking-tight flex items-center gap-1.5"><Zap size={14} /> Highest Velocity</h4>
                                        <span className="text-xs text-ui-muted uppercase tracking-wider font-bold">Orders</span>
                                    </div>
                                    <div className="space-y-2 flex-1">
                                        {rankingsData.most_orders.map((item, idx) => (
                                            <Motion.div key={item.store_id} hover={{ y: -2, scale: 1.01 }} className="flex items-center justify-between p-2 bg-ui-inset rounded-xl">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-xs font-semibold w-4 admin-info-text">#{idx+1}</span>
                                                    <span className="text-xs font-bold text-ui-muted truncate"><StoreName truncate business={item.store_is_business}>{item.store_name}</StoreName></span>
                                                </div>
                                                <span className="text-xs font-bold font-mono text-ui-text shrink-0 admin-info-bg admin-info-text px-2 py-0.5 rounded border admin-info-border">
                                                    {item.value} orders
                                                </span>
                                            </Motion.div>
                                        ))}
                                        {rankingsData.most_orders.length === 0 && (
                                            <div className="py-8 text-center text-xs text-ui-muted">No transactions recorded.</div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : !rankingsFailed && (
                            <div className="py-12 admin-panel rounded-2xl text-center text-ui-muted text-xs flex flex-col items-center justify-center gap-3">
                                <RefreshCw className="animate-spin admin-accent-text" size={24} />
                                Analyzing stores metrics & platform leaderboards...
                            </div>
                        )}
                    </div>

                    </details>
                    {/* Master paginated store commissions table */}
                    <div className="admin-panel rounded-2xl p-4 md:p-6 space-y-6">
                        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                            <div>
                                <h3 className="text-base font-bold text-ui-text">Store commissions</h3>
                                <p className="text-xs text-ui-muted mt-1">Balances and invoice status by store.</p>
                            </div>

                            {/* Search bar */}
                            <div className="relative w-full md:w-80">
                                <Search className="absolute left-3.5 top-3.5 text-ui-muted" size={16} />
                                <input
                                    type="text"
                                    aria-label="Search commissions by store or vendor"
                                    placeholder="Search by store or vendor"
                                    value={billingSearch}
                                    onChange={e => {
                                        setBillingSearch(e.target.value);
                                        setBillingPage(1); // reset to first page on search
                                    }}
                                    className="w-full bg-ui-inset rounded-full pl-10 pr-4 py-3 text-xs text-ui-text placeholder-ui-muted focus:border-ui-focus outline-none transition-all shadow-inner"
                                />
                            </div>
                        </div>

                        {loadingBilling ? (
                            <div className="py-16 text-center text-ui-muted text-xs flex flex-col items-center justify-center gap-2.5">
                                <RefreshCw className="animate-spin admin-accent-text" size={24} />
                                Synchronizing platform invoices ledger records...
                            </div>
                        ) : billingError ? (
                            <p role="alert" className="py-8 text-center text-sm admin-error-text">Unable to load billing records. Use Sync to retry.</p>
                        ) : (
                            <div className="space-y-4">
                                <div className="record-table-container record-table-container-commissions">
                                    <table role="table" aria-label="Store commissions" className="record-table text-left text-ui-muted">
                                        <thead role="rowgroup" className="bg-ui-panel text-ui-muted border-b border-ui-border font-bold">
                                            <tr role="row" className="font-semibold">
                                                <th role="columnheader" className="p-4">Store Name</th>
                                                <th role="columnheader" className="p-4">Vendor Profile</th>
                                                <th role="columnheader" className="p-4">Gross sales</th>
                                                <th role="columnheader" className="p-4">Accrued commission</th>
                                                <th role="columnheader" className="p-4">Settled</th>
                                                <th role="columnheader" className="p-4">Outstanding</th>
                                                <th role="columnheader" className="p-4 text-center">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody role="rowgroup">
                                            {billingData.map(s => {
                                                const hasOutstanding = s.amount_owed > 0;
                                                const isPending = s.pending_payout > 0;
                                                return (
                                                    <tr role="row" key={s.store_id} className="hover:bg-ui-inset transition-colors border-ui-border">
                                                        <RecordCell label="Store" className="p-4 font-semibold text-ui-text">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <Store size={14} className="text-ui-muted shrink-0" aria-hidden="true" />
                                                                <span><StoreName business={s.store_is_business}>{s.store_name}</StoreName></span>
                                                                <span className="text-xs font-semibold bg-ui-inset px-1.5 py-0.5 rounded text-ui-muted">
                                                                    {s.store_type}
                                                                </span>
                                                            </div>
                                                        </RecordCell>
                                                        <RecordCell label="Vendor" className="p-4 text-ui-muted">
                                                            @{s.owner_username}
                                                        </RecordCell>
                                                        <RecordCell label="Gross sales" className="p-4 tabular-nums font-semibold text-ui-text">
                                                            {formatPrice(s.total_sales)}
                                                        </RecordCell>
                                                        <RecordCell label="Accrued commission" className="p-4 tabular-nums font-semibold text-ui-text">
                                                            {formatPrice(s.total_commission)}
                                                        </RecordCell>
                                                        <RecordCell label="Settled" className="p-4 tabular-nums font-semibold admin-success-text">
                                                            {formatPrice(s.total_paid)}
                                                        </RecordCell>
                                                        <RecordCell label="Outstanding" className="p-4 tabular-nums font-semibold">
                                                            {hasOutstanding ? (
                                                                <span className="admin-error-text font-semibold">{formatPrice(s.amount_owed)}</span>
                                                            ) : (
                                                                <span className="text-ui-muted font-semibold">{formatPrice(0)}</span>
                                                            )}
                                                        </RecordCell>
                                                        <RecordCell label="Status" className="p-4">
                                                            <div className="flex justify-center">
                                                                {s.billing_paused ? <span className="admin-error-text font-semibold">Paused</span> : isPending ? (
                                                                    <span className="px-2.5 py-1 rounded-full record-table-badge text-xs font-semibold admin-info-bg admin-info-text border admin-info-border inline-flex items-center gap-1">
                                                                        <RefreshCw size={10} className="animate-spin-slow" /> {s.pending_invoice_count} Review
                                                                    </span>
                                                                ) : hasOutstanding ? (
                                                                    <span className="px-2.5 py-1 rounded-full record-table-badge text-xs font-semibold admin-warning-bg admin-warning-text border admin-warning-border inline-flex items-center gap-1">
                                                                        <AlertTriangle size={10} /> {s.unpaid_invoice_count} unpaid
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-2.5 py-1 rounded-full record-table-badge text-xs font-semibold admin-success-bg admin-success-text border admin-success-border inline-flex items-center gap-1">
                                                                        <Check size={10} /> Clear
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </RecordCell>
                                                    </tr>
                                                );
                                            })}
                                            {billingData.length === 0 && (
                                                <tr role="row">
                                                    <td role="cell" colSpan="7" className="record-table-empty py-12 text-center text-xs text-ui-muted">
                                                        No store commission records matched search parameters.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Pagination controls */}
                                {billingPagination.count > 10 && (
                                    <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-ui-border text-xs text-ui-muted">
                                        <div>
                                            Showing page <span className="font-bold text-ui-text">{billingPage}</span> of <span className="font-bold text-ui-text">{Math.ceil(billingPagination.count / 10)}</span> ({billingPagination.count} total records)
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => setBillingPage(prev => Math.max(prev - 1, 1))}
                                                disabled={!billingPagination.previous}
                                                className={`px-3 py-1.5 bg-ui-panel  rounded-xl font-bold uppercase text-xs tracking-wide transition-all ${
                                                    billingPagination.previous ? 'hover:bg-ui-inset hover:text-ui-text cursor-pointer' : 'opacity-40 cursor-not-allowed'
                                                }`}
                                            >
                                                Previous
                                            </button>
                                            <button
                                                onClick={() => setBillingPage(prev => prev + 1)}
                                                disabled={!billingPagination.next}
                                                className={`px-3 py-1.5 bg-ui-panel  rounded-xl font-bold uppercase text-xs tracking-wide transition-all ${
                                                    billingPagination.next ? 'hover:bg-ui-inset hover:text-ui-text cursor-pointer' : 'opacity-40 cursor-not-allowed'
                                                }`}
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MODAL: PAYMENT REJECTION REASON PROMPT OVERLAY */}
            <AnimatePresence>
                {reviewingPayment && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setReviewingPayment(null)} className="absolute inset-0 admin-backdrop backdrop-blur-sm" />
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative admin-panel border admin-error-border rounded-2xl p-6 w-full max-w-md z-10 text-ui-text text-left">
                            <button onClick={() => setReviewingPayment(null)} className="absolute top-4 right-4 text-ui-muted hover:text-ui-text bg-ui-inset hover:bg-ui-inset p-2 rounded-lg transition-all cursor-pointer">
                                <X size={16} />
                            </button>
                            <h3 className="text-lg font-bold mb-2 flex items-center gap-2 admin-error-text"><AlertTriangle size={18} /> Reject Payout Verification</h3>
                            <p className="text-xs text-ui-muted mb-4 leading-relaxed">
                                Why are you rejecting the payment from <span className="font-bold text-ui-text"><StoreName business={reviewingPayment.store_is_business}>{reviewingPayment.store_name}</StoreName></span>? This message will be displayed directly to the store operator.
                            </p>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs uppercase font-bold text-ui-muted mb-1">Rejection Reason</label>
                                    <textarea
                                        required
                                        rows="3"
                                        placeholder="e.g. Unreadable receipt screenshot image, invalid transaction confirmation ID, or mismatching payout amount."
                                        value={rejectionReason}
                                        onChange={e => setRejectionReason(e.target.value)}
                                        className="w-full bg-ui-inset rounded-xl px-3 py-2 text-xs focus:border-ui-focus outline-none text-ui-text resize-none transition-all placeholder-ui-muted leading-relaxed font-semibold"
                                    />
                                </div>

                                <div className="flex justify-end gap-2 pt-2 border-t border-ui-border">
                                    <button
                                        type="button"
                                        onClick={() => setReviewingPayment(null)}
                                        className="px-4 py-2 hover:bg-ui-inset rounded-xl text-xs font-bold text-ui-muted hover:text-ui-text cursor-pointer transition-all"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleReviewPayment(reviewingPayment.id, false)}
                                        disabled={submittingReview || !rejectionReason.trim()}
                                        className="px-6 py-2 admin-fill-error hover:bg-[var(--ui-error-text)] disabled:bg-ui-error-bg disabled:text-ui-error-text disabled:cursor-not-allowed text-ui-text rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-1.5"
                                    >
                                        {submittingReview ? <RefreshCw className="animate-spin" size={12} /> : <Ban size={12} />} Reject Confirmation
                                    </button>
                                </div>
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* MODAL: IMAGE SCREENSHOT SLIP PREVIEW OVERLAY */}
            <AnimatePresence>
                {receiptPayment && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setReceiptPayment(null)} className="absolute inset-0 admin-backdrop backdrop-blur-md" />
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative bg-ui-panel rounded-2xl p-3 max-w-2xl w-full max-h-[85vh] z-10 text-ui-text overflow-y-auto flex flex-col justify-between">
                            <button aria-label="Close receipt" onClick={() => setReceiptPayment(null)} className="absolute top-4 right-4 text-ui-muted hover:text-ui-text bg-ui-inset hover:bg-ui-panel p-2 rounded-xl transition-all cursor-pointer z-20 shadow-md">
                                <X size={16} />
                            </button>
                            <div className="px-2 pb-3 pr-12"><Recipient payment={receiptPayment} />
                                <p className="text-sm wrap-anywhere">{formatPrice(receiptPayment.amount)} · {receiptPayment.transaction_id}</p>
                            </div>
                            <div className="w-full flex-1 overflow-y-auto rounded-2xl flex items-center justify-center bg-ui-inset p-1 min-h-0">
                                <PrivateReceipt path={`/billing/payments/${receiptPayment.id}/proof/`} alt="Commission receipt" className="max-w-full max-h-[70vh] object-contain rounded-xl" />
                            </div>
                            </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* MODAL: EDITING STORE DETAILS */}

            <AnimatePresence>
                {editingStore && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingStore(null)} className="absolute inset-0 admin-backdrop backdrop-blur-sm" />
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="relative admin-panel rounded-2xl p-6 w-full max-w-lg z-10 text-ui-text max-h-[90vh] overflow-y-auto custom-scrollbar">
                            <button onClick={() => setEditingStore(null)} className="absolute top-4 right-4 text-ui-muted hover:text-ui-text bg-ui-inset hover:bg-ui-inset p-2 rounded-lg transition-all cursor-pointer">
                                <X size={16} />
                            </button>
                            <h3 className="text-xl font-bold mb-4 flex items-center gap-2"><Store className="admin-accent-text" /> Edit Store Profile</h3>

                            <form onSubmit={handleUpdateStore} className="space-y-4">
                                <div>
                                    <label className="block text-xs text-ui-muted mb-1">Store Name</label>
                                    <input type="text" required value={editStoreData.name} onChange={e => setEditStoreData({ ...editStoreData, name: e.target.value })} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all" />
                                </div>
                                <div>
                                    <label className="block text-xs text-ui-muted mb-1">Location</label>
                                    <div className="flex gap-2">
                                        <input type="text" required value={editStoreData.location} onChange={e => setEditStoreData({ ...editStoreData, location: e.target.value })} className="flex-1 bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all" />
                                        <button type="button" onClick={handleGetEditStoreLocation} className="px-3 bg-ui-inset hover:bg-ui-inset rounded-lg text-xs font-bold text-ui-muted hover:text-ui-text transition-colors cursor-pointer flex items-center gap-1.5">
                                            <MapPin size={12} className="admin-accent-text shrink-0" />
                                            <span>Locate</span>
                                        </button>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Latitude</label>
                                        <input
                                            type="number"
                                            step="0.000001"
                                            value={editLatitude}
                                            onChange={e => setEditLatitude(e.target.value)}
                                            className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-mono transition-all"
                                            placeholder="e.g. -6.7634"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Longitude</label>
                                        <input
                                            type="number"
                                            step="0.000001"
                                            value={editLongitude}
                                            onChange={e => setEditLongitude(e.target.value)}
                                            className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-mono transition-all"
                                            placeholder="e.g. 39.2827"
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs text-ui-muted mb-1">Delivery Directions / Landmarks</label>
                                    <textarea
                                        value={editStoreData.directions || ''}
                                        onChange={e => setEditStoreData({ ...editStoreData, directions: e.target.value })}
                                        className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all h-20"
                                        placeholder="e.g. Opposite the main market, Green door..."
                                    />
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Phone</label>
                                        <input type="text" value={editStoreData.contact_phone} onChange={e => setEditStoreData({ ...editStoreData, contact_phone: e.target.value })} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all" />
                                    </div>
                                    <div>
                                        <label className="block text-xs text-ui-muted mb-1">Email</label>
                                        <input type="email" value={editStoreData.contact_email} onChange={e => setEditStoreData({ ...editStoreData, contact_email: e.target.value })} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs text-ui-muted mb-1">Update Store Image</label>
                                    <input type="file" accept="image/*" onChange={e => setEditStoreImage(e.target.files[0])} className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-muted file:mr-3 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-[var(--admin-accent-bg)] file:text-[var(--admin-accent-text)] transition-all focus:outline-none" />
                                </div>
                                <div className="flex items-center gap-2 py-2">
                                    <input
                                        type="checkbox"
                                        id="requires_table_for_dine_in_edit"
                                        checked={editStoreData.requires_table_for_dine_in !== false}
                                        onChange={e => setEditStoreData({ ...editStoreData, requires_table_for_dine_in: e.target.checked })}
                                        className="w-4 h-4 rounded border-ui-border admin-accent-text focus:ring-ui-focus bg-ui-panel cursor-pointer"
                                    />
                                    <label htmlFor="requires_table_for_dine_in_edit" className="text-sm text-ui-muted font-medium cursor-pointer select-none">
                                        Require Table Selection for Dine-In
                                    </label>
                                </div>

                                {userRole === 'SUPERUSER' && (
                                    <div className="border-t border-ui-border pt-4 space-y-4">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-sm font-bold text-ui-text flex items-center gap-1.5">
                                                🎁 Promotional Free Trial Program
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div>
                                                <label className="block text-xs text-ui-muted mb-1">Quick Grant Preset</label>
                                                <select
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        if (val === 'none') {
                                                            setEditStoreData(prev => ({ ...prev, free_trial_start: '', free_trial_end: '' }));
                                                        } else if (val !== 'custom') {
                                                            const days = parseInt(val);
                                                            const start = new Date();
                                                            const end = new Date();
                                                            end.setDate(end.getDate() + days);
                                                            setEditStoreData(prev => ({
                                                                ...prev,
                                                                free_trial_start: formatDateTimeLocal(start.toISOString()),
                                                                free_trial_end: formatDateTimeLocal(end.toISOString())
                                                            }));
                                                        }
                                                    }}
                                                    defaultValue="custom"
                                                    className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text transition-all cursor-pointer"
                                                >
                                                    <option value="custom">Custom Date Range</option>
                                                    <option value="none">None (Clear Promotion)</option>
                                                    <option value="7">7 Days Trial</option>
                                                    <option value="14">14 Days Trial</option>
                                                    <option value="30">30 Days Trial</option>
                                                    <option value="60">60 Days Trial</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-xs text-ui-muted mb-1">Start Date & Time</label>
                                                <input
                                                    type="datetime-local"
                                                    value={editStoreData.free_trial_start}
                                                    onChange={e => setEditStoreData({ ...editStoreData, free_trial_start: e.target.value })}
                                                    className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-sans transition-all"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs text-ui-muted mb-1">End Date & Time</label>
                                                <input
                                                    type="datetime-local"
                                                    value={editStoreData.free_trial_end}
                                                    onChange={e => setEditStoreData({ ...editStoreData, free_trial_end: e.target.value })}
                                                    className="w-full bg-ui-inset rounded-lg px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-sans transition-all"
                                                />
                                            </div>
                                        </div>
                                        <p className="text-xs text-ui-muted leading-normal">
                                            Stores under an active free trial are 100% exempt from platform billing commissions. The completion ledger will record 0.00 platform shares, acting as a clear promotion waiver.
                                        </p>
                                    </div>
                                )}

                                <div className="flex justify-end gap-2 pt-4">
                                    <button type="button" onClick={() => setEditingStore(null)} className="px-4 py-2 hover:bg-ui-inset rounded-lg text-sm font-bold text-ui-muted hover:text-ui-text cursor-pointer transition-all">Cancel</button>
                                    <button type="submit" className="px-6 py-2 admin-fill-accent hover:bg-[var(--admin-accent-solid)] admin-on-solid rounded-lg text-sm font-bold cursor-pointer transition-all">Save Changes</button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Application Preview Modal */}
            <AnimatePresence>
                {previewApp && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 admin-backdrop backdrop-blur-sm">
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="bg-ui-panel rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
                        >
                            <div className="flex items-center justify-between p-6 border-b border-ui-border bg-ui-inset">
                                <div>
                                    <h2 className="text-xl font-semibold uppercase tracking-wider text-ui-text">Review Application</h2>
                                    <p className="text-xs text-ui-muted mt-1">Store: {previewApp.store_name}</p>
                                </div>
                                <button onClick={() => setPreviewApp(null)} className="text-ui-muted hover:text-ui-text p-2 bg-ui-inset hover:bg-ui-inset rounded-xl transition-colors">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-6 overflow-y-auto flex-1 space-y-6 custom-scrollbar">
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="bg-ui-inset p-4 rounded-2xl">
                                        <p className="text-xs uppercase text-ui-muted font-bold mb-1">Applicant</p>
                                        <p className="text-sm text-ui-text font-medium">{previewApp.applicant_name}</p>
                                        <p className="text-xs text-ui-muted">{previewApp.contact_phone}</p>
                                        <p className="text-xs text-ui-muted">{previewApp.contact_email}</p>
                                    </div>
                                    <div className="bg-ui-inset p-4 rounded-2xl">
                                        <p className="text-xs uppercase text-ui-muted font-bold mb-1">Store Details</p>
                                        <p className="text-sm text-ui-text font-medium">{previewApp.store_name} ({previewApp.store_type})</p>
                                        <p className="text-xs text-ui-muted">{previewApp.location}</p>
                                    </div>
                                </div>

                                <div className="bg-ui-inset p-4 rounded-2xl">
                                    <p className="text-xs uppercase admin-accent-text font-bold mb-2 border-b border-ui-border pb-2">Staff Evaluation Checklist</p>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-xs text-ui-muted uppercase tracking-wider mb-1">Est. Customer Base</p>
                                            <p className="text-sm text-ui-text font-medium">{previewApp.estimated_customer_base || 'N/A'}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-ui-muted uppercase tracking-wider mb-1">Service Quality</p>
                                            <p className="text-sm text-ui-text font-medium">{previewApp.service_quality_rating || 'N/A'}</p>
                                        </div>
                                        <div className="col-span-2">
                                            <p className="text-xs text-ui-muted uppercase tracking-wider mb-1">Staff Notes</p>
                                            <p className="text-sm text-ui-muted bg-ui-panel p-3 rounded-xl">{previewApp.staff_notes || 'No notes provided.'}</p>
                                        </div>
                                    </div>
                                </div>

                                {previewApp.digital_signature && (
                                    <div className="bg-ui-inset p-4 rounded-2xl">
                                        <p className="text-xs uppercase text-ui-muted font-bold mb-2">Digital Signature</p>
                                        <div className="bg-ui-panel rounded-xl overflow-hidden p-2">
                                            <img src={previewApp.digital_signature} alt="Signature" className="h-24 object-contain mx-auto mix-blend-multiply" />
                                        </div>
                                    </div>
                                )}

                                {previewApp.venue_photos?.length > 0 && (
                                    <div className="bg-ui-inset p-4 rounded-2xl">
                                        <p className="text-xs uppercase text-ui-muted font-bold mb-2">Venue Photos</p>
                                        <div className="grid grid-cols-2 gap-2">
                                            {previewApp.venue_photos.map(p => (
                                                <img key={p.id} src={p.image} alt="Venue" className="w-full h-32 object-cover rounded-xl" />
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {previewApp.status === 'PENDING_REVIEW' && (
                                    <div className="bg-ui-inset p-4 rounded-2xl border admin-warning-border">
                                        <label className="text-xs uppercase admin-warning-text font-bold mb-2 block">Rejection Reason (If rejecting)</label>
                                        <textarea
                                            value={actionReason}
                                            onChange={e => setActionReason(e.target.value)}
                                            placeholder="Explain why the application needs to be rejected..."
                                            className="w-full bg-ui-panel rounded-xl p-3 text-sm text-ui-text focus:border-ui-focus transition-colors resize-none h-24"
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="p-6 border-t border-ui-border bg-ui-inset flex gap-4">
                                {previewApp.status === 'PENDING_REVIEW' && (
                                    <>
                                        <button
                                            onClick={() => {
                                                if (!actionReason.trim()) { toast.error('Reason required'); return; }
                                                apiClient.post(`/seller-applications/${previewApp.id}/reject/`, { rejection_reason: actionReason })
                                                    .then(() => { toast.success('Rejected'); setPreviewApp(null); fetchApplications(); })
                                                    .catch(() => toast.error('Failed to reject'));
                                            }}
                                            className="flex-1 px-4 py-3 admin-error-bg admin-error-text hover:bg-[var(--ui-error-text)] hover:text-[var(--admin-solid-text)] font-bold rounded-xl transition-colors border admin-error-border"
                                        >
                                            Reject
                                        </button>
                                        <button
                                            onClick={() => {
                                                apiClient.post(`/seller-applications/${previewApp.id}/approve/`)
                                                    .then(() => { toast.success('Approved'); setPreviewApp(null); fetchApplications(); })
                                                    .catch(err => toast.error(err.response?.data?.error || 'Failed to approve'));
                                            }}
                                            className="flex-1 px-4 py-3 admin-fill-success text-ui-on-primary font-bold rounded-xl hover:bg-[var(--ui-success-text)] transition-colors"
                                        >
                                            Approve
                                        </button>
                                    </>
                                )}
                                {previewApp.status !== 'PENDING_REVIEW' && (
                                    <button
                                        onClick={() => setPreviewApp(null)}
                                        className="flex-1 px-4 py-3 bg-ui-inset hover:bg-ui-inset text-ui-text font-bold rounded-xl transition-colors"
                                    >
                                        Close
                                    </button>
                                )}
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

        </AdminNavigation>
    );
}

function Recipient({ payment }) {
    const account = payment.destination;
    return account ? <div className="text-sm wrap-anywhere">
        <p className="text-ui-muted">Paid to · {account.provider}</p>
        <strong className="text-base tabular-nums">{account.account_number}</strong>
        <p>{account.account_name}</p>
    </div> : <p className="text-sm text-ui-muted">Recipient unavailable for this earlier payment</p>;
}
