import { disposeSocket } from '../utils/liveSocket';
import { StoreName } from '../components/SellerBadge';
import PrivateReceipt from '../components/PrivateReceipt';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ProviderMark from '../components/ProviderMark';
import SellerBilling, { BillingReminder, PaymentProof } from '../components/SellerBilling';
import CurrencySetting from '../components/CurrencySetting';
import loadDashboardList from '../api/loadDashboardList';
import { lazy, Suspense, useState, useEffect, useCallback, useRef } from 'react';
import apiClient, { getWebSocketURL } from '../api/client';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { 
    CheckCircle2, Clock, ListOrdered, Utensils, CreditCard, Play,
    SquareTerminal, Star, MessageSquare, Truck, Bell, QrCode, Calendar, 
    Store, Plus, Edit2, Trash2, X, ShoppingBag, ShoppingCart, Users, 
    UserPlus, Key, Search, BarChart3, Settings, Save, Phone, Mail, 
    TerminalSquare, Shield, RefreshCw, AlertTriangle, Image, Upload, Printer,
    MapPin, Package, ZoomIn, ZoomOut
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppStore } from '../store/useStore';
import { useCurrency, formatPriceStatic } from '../utils/useCurrency';

import { QRCodeSVG } from 'qrcode.react';
import OptimizedImage from '../components/OptimizedImage';
import PaginationControls from '../components/PaginationControls';
import RecordCell from '../components/RecordCell';
import PrintOrderSlip from '../components/PackagingSlip';
import OrderOptions from '../components/OrderOptions';
import { orderItemName, orderItemPrice } from '../utils/orderItems';
import SellerKitchen, { CountdownTimer, KitchenOrderCard, OrderPrintCustomer } from './SellerKitchen';
import BusinessAgreement from '../components/BusinessAgreement';
import SellerNavigation from '../components/SellerNavigation';
import { ReportPageSkeleton, RowsSkeleton, TicketSkeleton } from '../components/LoadingSkeleton';
import './SellerDashboard.css';

const loadLocations = () => import('./BusinessDashboard');
const BusinessDashboard = lazy(loadLocations);

const calculateExactDueDate = (storeCreatedAt, invYear, invMonth) => {
    if (!storeCreatedAt) return null;
    const creation = new Date(storeCreatedAt);
    const targetMonthDate = new Date(invYear, invMonth, 1);
    const targetYear = targetMonthDate.getFullYear();
    const targetMonth = targetMonthDate.getMonth();
    const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const creationDay = creation.getDate();
    const dueDay = Math.min(creationDay, lastDayOfTargetMonth);
    const exactDueDate = new Date(
        targetYear,
        targetMonth,
        dueDay,
        creation.getHours(),
        creation.getMinutes(),
        creation.getSeconds()
    );
    return exactDueDate;
};

const formatTime12h = (timeStr) => {
    if (!timeStr) return '';
    const [hoursStr, minutesStr] = timeStr.split(':');
    const hours = parseInt(hoursStr, 10);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 || 12;
    const formattedHours = hours12 < 10 ? `0${hours12}` : hours12;
    return `${formattedHours}:${minutesStr} ${ampm}`;
};

const parseTime12h = (time12hStr) => {
    if (!time12hStr) return '';
    const [time, ampm] = time12hStr.trim().split(' ');
    if (!time || !ampm) return '';
    let [hoursStr, minutesStr] = time.split(':');
    let hours = parseInt(hoursStr, 10);
    if (ampm.toUpperCase() === 'PM' && hours < 12) hours += 12;
    if (ampm.toUpperCase() === 'AM' && hours === 12) hours = 0;
    const formattedHours = hours < 10 ? `0${hours}` : hours;
    return `${formattedHours}:${minutesStr}`;
};

export default function SellerDashboard({ businessInHeader = false }) {
    const [orders, setOrders] = useState([]);
    const [orderSyncFailed, setOrderSyncFailed] = useState(false);
    const [printingOrder, setPrintingOrder] = useState(null);

    const handlePrintOrder = (order) => setPrintingOrder({ ...order });
    const clearPrintingOrder = useCallback(() => setPrintingOrder(null), []);

    const [loading, setLoading] = useState(true);
    const [storeLookupAttempt, setStoreLookupAttempt] = useState(0);
    const [storeLookupFailure, setStoreLookupFailure] = useState(null);
    const { userRole, currentUser } = useAppStore();
    const [reportPreview, setReportPreview] = useState(null);
    const [agreementOpen, setAgreementOpen] = useState(false);
    const [agreementStatus, setAgreementStatus] = useState(null);
    const refreshAgreement = useCallback(() => {
        if (userRole !== 'SELLER') return;
        apiClient.get('/business/upgrade/').then(({ data }) => setAgreementStatus(data.request?.status)).catch(() => {});
    }, [userRole]);
    useEffect(() => {
        if (userRole !== 'SELLER' || businessInHeader) return;
        refreshAgreement();
        window.addEventListener('focus', refreshAgreement);
        window.addEventListener('chapuu:agreement', refreshAgreement);
        return () => {
            window.removeEventListener('focus', refreshAgreement);
            window.removeEventListener('chapuu:agreement', refreshAgreement);
        };
    }, [refreshAgreement, userRole, businessInHeader]);
    const { formatPrice } = useCurrency('base');

    const restrictedView = {
        CHEF: 'KITCHEN',
        DELIVERY: 'DELIVERY',
        ACCOUNTANT: 'ACCOUNTING',
    }[userRole];
    const location = useLocation();
    const section = new URLSearchParams(location.search).get('section');
    const navigate = useNavigate();
    const locationsActive = userRole === 'SELLER' && location.pathname === '/seller/locations';
    const initialView = userRole === 'SELLER' && ['ACCOUNTING', 'KITCHEN', 'DELIVERY', 'TEAM', 'BILLING', 'NOTICES', 'SETTINGS'].includes(section) ? section : 'KITCHEN';
    const [activeView, setActiveView] = useState(restrictedView ?? initialView);
    const [viewKey, setViewKey] = useState(location.key);
    if (location.key !== viewKey) {
        setViewKey(location.key);
        setActiveView(restrictedView ?? initialView);
    }
    if (restrictedView && activeView !== restrictedView) {
        setActiveView(restrictedView);
    }
    const [notices, setNotices] = useState([]);
    const [noticeState, setNoticeState] = useState('loading');
    const [noticeRefresh, setNoticeRefresh] = useState(0);
    const [wsConnected, setWsConnected] = useState(false);
    const [selectedOrders, setSelectedOrders] = useState([]);
    
    // Billing States
    const [invoices, setInvoices] = useState([]);
    const [invoicesPage, setInvoicesPage] = useState(1);
    const [invoicesPagination, setInvoicesPagination] = useState({ count: 0, totalPages: 1 });
    const [invoicesLoading, setInvoicesLoading] = useState(false);

    const [ledgerEntries, setLedgerEntries] = useState([]);
    const [ledgerPage, setLedgerPage] = useState(1);
    const [ledgerPagination, setLedgerPagination] = useState({ count: 0, totalPages: 1 });
    const [ledgerLoading, setLedgerLoading] = useState(false);
    const [globalPaymentMethods, setGlobalPaymentMethods] = useState([]);
    const [showPaymentModal, setShowPaymentModal] = useState({ open: false, invoice: null });

    // Handoff Verification PIN State
    const [handoffPinModal, setHandoffPinModal] = useState({ open: false, orderId: null, pin: '', loading: false });
    
    // Team Management State
    const [settingsTab, setSettingsTab] = useState('Profile');
    const [staffState, setStaffState] = useState('loading');
    const [teamAction, setTeamAction] = useState(null);
    const [teamBusy, setTeamBusy] = useState(false);
    const [staffList, setStaffList] = useState([]);
    const [showHireModal, setShowHireModal] = useState(false);
    const [hireForm, setHireForm] = useState({ username: '', password: '', role: 'CHEF', first_name: '', last_name: '', email: '', phone_number: '' });

    // Support Settings State
    const [supportConfig, setSupportConfig] = useState({
        policy_warning: "Violation of the system's policy (such as consecutive delivery locking or fraud) can get your store taken down permanently."
    });

    useEffect(() => {
        apiClient.get('/system-support/')
            .then(res => {
                if (res.data && res.data.policy_warning) {
                    setSupportConfig(res.data);
                }
            })
            .catch(err => console.error("Failed to fetch support config in SellerDashboard", err));
    }, []);

    const [storeDetails, setStoreDetails] = useState(null);
    const storeId = storeDetails?.id;
    const staffRequest = useRef(0);
    const fetchStaff = useCallback(() => {
        if (userRole === 'SELLER' || userRole === 'ADMIN' || userRole === 'SUPERUSER') {
            const request = ++staffRequest.current;
            loadDashboardList('/staff/', { page_size: 100, store: storeId })
                .then(rows => { if (request === staffRequest.current) { setStaffList(rows); setStaffState('ready'); } })
                .catch(() => { if (request === staffRequest.current) setStaffState('error'); });
        }
    }, [userRole, storeId]);

    const handleHire = (e) => {
        e.preventDefault();
        if (teamBusy || !storeId) return;
        setTeamBusy(true);
        const toastId = toast.loading("Adding team member...");
        apiClient.post('/staff/', { ...hireForm, employed_store: storeId })
            .then(() => {
                toast.success("Staff added successfully!", { id: toastId });
                setShowHireModal(false);
                setHireForm({ username: '', password: '', role: 'CHEF', first_name: '', last_name: '', email: '', phone_number: '' });
                fetchStaff();
            })
            .catch(err => {
                const reason = Object.values(err.response?.data || {}).flat()[0];
                toast.error(typeof reason === 'string' ? reason : 'Could not add team member.', { id: toastId });
            }).finally(() => setTeamBusy(false));
    };

    const handleTeamAction = async event => {
        event.preventDefault();
        if (teamBusy) return;
        const { staff, action } = teamAction;
        const data = action === 'reset_password' ? { password: event.currentTarget.elements.password.value } : {};
        setTeamBusy(true);
        try {
            await apiClient.post('/staff/' + staff.id + '/' + action + '/', data);
            toast.success(action === 'reset_password' ? 'Password reset' : action === 'deactivate' ? 'Access disabled' : 'Access restored');
            setTeamAction(null);
            fetchStaff();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Could not update team member.');
        } finally {
            setTeamBusy(false);
        }
    };

    // Notification Badge Calculations
    const accountingCount = orders.filter(o => o.state === 'AWAITING_PAYMENT' || o.state === 'CREATED').length;
    const deliveryCount = orders.filter(o => o.fulfillment_mode === 'DELIVERY' && ['READY', 'OUT_FOR_DELIVERY'].includes(o.state)).length;
    const unreadNoticesCount = notices.filter(n => !n.is_read).length;

    const handleMarkAsRead = (noticeId) => {
        apiClient.post(`/notices/${noticeId}/mark_as_read/`)
            .then(() => {
                window.dispatchEvent(new Event('chapuu:inbox'));
                setNotices(prev => prev.map(n => n.id === noticeId ? { ...n, is_read: true } : n));
            })
            .catch(e => console.error("Failed to mark notice as read", e));
    };

    const handleDeleteNotice = (noticeId) => {
        if (!window.confirm("Are you sure you want to delete this notice?")) return;
        const toastId = toast.loading("Deleting notice...");
        apiClient.delete(`/notices/${noticeId}/`)
            .then(() => {
                window.dispatchEvent(new Event('chapuu:inbox'));
                setNotices(prev => prev.filter(n => n.id !== noticeId));
                toast.success("Notice deleted", { id: toastId });
            })
            .catch(e => {
                console.error("Failed to delete notice", e);
                toast.error("Failed to delete notice", { id: toastId });
            });
    };

    const toggleOrderSelection = (orderId) => {
        setSelectedOrders(prev => 
            prev.includes(orderId) ? prev.filter(id => id !== orderId) : [...prev, orderId]
        );
    };

    const [updateFeeModal, setUpdateFeeModal] = useState({ open: false, order: null, fee: '' });

    const handleUpdateDeliveryFee = (orderId, fee) => {
        const toastId = toast.loading("Updating delivery fee...");
        apiClient.post(`/orders/${orderId}/update_delivery_fee/`, { delivery_fee: fee })
            .then(() => {
                toast.success("Delivery fee updated!", { id: toastId });
                setUpdateFeeModal({ open: false, order: null, fee: '' });
                fetchDashboard(true);
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to update delivery fee.";
                toast.error(msg, { id: toastId });
            });
    };

    const handleBulkAdvance = (newState) => {
        if (selectedOrders.length === 0) return;
        const toastId = toast.loading(`Updating ${selectedOrders.length} orders...`);
        
        apiClient.post('/orders/bulk_advance_state/', {
            order_ids: selectedOrders,
            state: newState
        })
        .then(() => {
            toast.success('Bulk update complete!', { id: toastId });
            setSelectedOrders([]);
            fetchDashboard(true);
        })
        .catch(err => {
            toast.error('Bulk update failed: ' + (err.response?.data?.error || err.message), { id: toastId });
        });
    };

    // Profile State
    const [userProfile, setUserProfile] = useState(null);
    const [requiresTableForDineIn, setRequiresTableForDineIn] = useState(true);
    
    // Geolocation / Location states
    const [editLocation, setEditLocation] = useState('');
    const [editLatitude, setEditLatitude] = useState('');
    const [editLongitude, setEditLongitude] = useState('');
    const [storeLocationError, setStoreLocationError] = useState('');
    const [storeSaveError, setStoreSaveError] = useState(false);

    const handleGetEditStoreLocation = () => {
        setStoreLocationError('');
        if (!navigator.geolocation) {
            setStoreLocationError("This browser does not support location lookup.");
            return;
        }
        const tid = toast.loading("Getting current device coordinates...");
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                setEditLatitude(latitude.toFixed(6));
                setEditLongitude(longitude.toFixed(6));
                
                toast.loading("Reverse geocoding address...", { id: tid });
                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`, {
                        headers: { 'User-Agent': 'Chapuu-Seller' }
                    });
                    const data = await res.json();
                    if (data && data.display_name) {
                        const shortName = data.display_name.split(',').slice(0, 2).join(',');
                        setEditLocation(shortName);
                        toast.success(`Located at ${shortName}`, { id: tid });
                    } else {
                        toast.success(`Located: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, { id: tid });
                    }
                } catch {
                    toast.success(`Coordinates fetched successfully!`, { id: tid });
                }
            },
            () => {
                toast.dismiss(tid);
                setStoreLocationError("Location lookup failed. Check your location permissions and try again.");
            }
        );
    };

    // Modals
    const [showPOSModal, setShowPOSModal] = useState(false);
    const [posActiveTab, setPosActiveTab] = useState('products'); // 'products', 'cart'
    const [posProducts, setPosProducts] = useState([]);
    const [posCart, setPosCart] = useState([]);
    const [posCustomerName, setPosCustomerName] = useState('');
    const [posSkipKitchen, setPosSkipKitchen] = useState(false);

    const [editingPaymentMethod, setEditingPaymentMethod] = useState(null);

    const addToPosCart = (product) => {
        setPosCart(prev => {
            const existing = prev.find(i => i.id === product.id);
            if (existing) {
                return prev.map(i => i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i);
            }
            return [...prev, { ...product, quantity: 1 }];
        });
        toast.success(`Added ${product.name} to POS cart`, { duration: 1000, id: `pos-add-${product.id}` });
    };

    const updatePosQty = (productId, delta) => {
        setPosCart(prev => prev.map(i => {
            if (i.id === productId) {
                const newQty = Math.max(1, i.quantity + delta);
                return { ...i, quantity: newQty };
            }
            return i;
        }));
    };

    const removeFromPosCart = (productId) => {
        setPosCart(prev => prev.filter(i => i.id !== productId));
    };

    const handlePOSCheckout = () => {
        if (posCart.length === 0) {
            toast.error("POS cart is empty!");
            return;
        }
        
        const toastId = toast.loading('Processing walk-in order...');
        const payload = {
            store: storeDetails.id,
            fulfillment_mode: 'TAKEAWAY',
            is_instant_payment: true,
            payment_message: `POS Order: ${posCustomerName || 'Walk-in Customer'}`,
            items: posCart.map(i => ({ product: i.id, quantity: i.quantity, unit_price: i.price }))
        };

        apiClient.post('/orders/', payload)
            .then(res => {
                const orderId = res.data.id;
                const currentState = res.data.state;
                
                // Only advance if not already READY/COMPLETED and staff requested skip kitchen
                if (posSkipKitchen && currentState !== 'READY' && currentState !== 'COMPLETED') {
                    return apiClient.post(`/orders/${orderId}/advance_state/`, { state: 'PREPARING' })
                        .then(() => apiClient.post(`/orders/${orderId}/advance_state/`, { state: 'READY' }));
                }
                return res;
            })
            .then(() => {
                toast.success('POS Order created successfully!', { id: toastId });
                setShowPOSModal(false);
                setPosCart([]);
                setPosCustomerName('');
                setPosSkipKitchen(false);
                fetchDashboard(true);
            })
            .catch(err => {
                console.error(err);
                toast.error("POS Failed: " + (err.response?.data?.detail || "Check console"), { id: toastId });
            });
    };

    const orderRequest = useRef(null);
    const orderScope = useRef(null);

    const fetchDashboard = useCallback(async (force = false) => {
        if (!storeId || orderScope.current !== storeId || (orderRequest.current && !force)) return;

        orderRequest.current?.abort();
        const controller = new AbortController();
        orderRequest.current = controller;
        const { signal } = controller;

        try {
            const nextOrders = await loadDashboardList('/orders/', {
                store: storeId,
                no_pagination: true,
                exclude_inactive: true,
            }, signal);
            if (signal.aborted) return;
            setOrders(nextOrders);
            setOrderSyncFailed(false);
        } catch (error) {
            if (signal.aborted) return;
            setOrderSyncFailed(true);
            console.error('Dashboard order sync failed', error);
        } finally {
            if (!signal.aborted) {
                setLoading(false);
                orderRequest.current = null;
            }
        }
    }, [storeId]);

    const refreshDashboard = () => {
        setNoticeRefresh(refresh => refresh + 1);
        return retryDashboard();
    };

    const retryDashboard = () => {
        if (storeId) {
            return fetchDashboard();
        } else {
            setLoading(true);
            setStoreLookupAttempt(attempt => attempt + 1);
        }
    };

    const [verifyModal, setVerifyModal] = useState({ open: false, order: null, fee: '' });

    const advanceOrderState = useCallback((orderId, newState, payload = {}) => {
        const toastId = toast.loading(`Updating order to ${newState}...`);
        apiClient.post(`/orders/${orderId}/advance_state/`, { state: newState, ...payload })
            .then(() => {
                toast.success(`Order is now ${newState}`, { id: toastId });
                fetchDashboard(true);
                if (newState === 'PAID') setVerifyModal({ open: false, order: null, fee: '' });
            })
            .catch(err => {
                toast.error(`Update failed: ${err.response?.data?.error || err.message}`, { id: toastId });
            });
    }, [fetchDashboard]);

    const markItemReady = useCallback((orderId, itemId) => {
        const toastId = toast.loading("Marking item as ready...");
        apiClient.post(`/orders/${orderId}/items/${itemId}/ready/`)
            .then(() => {
                toast.success("Item ready!", { id: toastId });
                fetchDashboard(true);
            })
            .catch(err => {
                toast.error("Failed to update item: " + (err.response?.data?.error || err.message), { id: toastId });
            });
    }, [fetchDashboard]);

    const handleConfirmHandoffPin = () => {
        if (handoffPinModal.pin.length !== 6) {
            toast.error("Please enter a 6-digit PIN.");
            return;
        }
        setHandoffPinModal(prev => ({ ...prev, loading: true }));
        apiClient.post(`/orders/${handoffPinModal.orderId}/confirm_delivery/`, { code: handoffPinModal.pin })
            .then(() => {
                toast.success("Order handoff completed successfully!");
                setHandoffPinModal({ open: false, orderId: null, pin: '', loading: false });
                fetchDashboard(true);
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to verify handoff code.";
                setHandoffPinModal(prev => prev.orderId === handoffPinModal.orderId ? { ...prev, error: msg, loading: false } : prev);
            });
    };

    const handleStaffManualVerify = () => {
        const { orderId } = handoffPinModal;
        const toastId = toast.loading("Performing manual handoff override...");
        setHandoffPinModal(prev => ({ ...prev, loading: true }));
        apiClient.post(`/orders/${orderId}/staff_manual_verify/`)
            .then(() => {
                toast.success("Manual override completed! Commission collected.", { id: toastId });
                setHandoffPinModal({ open: false, orderId: null, pin: '', loading: false });
                fetchDashboard(true);
            })
            .catch(err => {
                console.error("Manual override failed", err);
                const msg = err.response?.data?.error || "Failed to perform manual override.";
                toast.error(msg, { id: toastId });
                setHandoffPinModal(prev => ({ ...prev, loading: false }));
            });
    };

    const handleRespondReschedule = (orderId, approve) => {
        let payload = { approve };
        if (!approve) {
            const reason = prompt("Please enter a reason for rejecting this reschedule request:");
            if (reason === null) return; // User cancelled prompt
            if (!reason.trim()) {
                toast.error("Rejection reason is required.");
                return;
            }
            payload.rejection_reason = reason.trim();
        }

        const toastId = toast.loading(`${approve ? 'Approving' : 'Rejecting'} reschedule request...`);
        apiClient.post(`/orders/${orderId}/respond_reschedule/`, payload)
            .then(() => {
                toast.success(`Reschedule request ${approve ? 'approved' : 'rejected'}!`, { id: toastId });
                fetchDashboard(true);
            })
            .catch(err => {
                toast.error(`Action failed: ${err.response?.data?.error || err.message}`, { id: toastId });
            });
    };

    const [currentMonthPreview, setCurrentMonthPreview] = useState(null);

    const fetchBillingData = useCallback(() => {
        if (userRole !== 'SELLER' && userRole !== 'ADMIN' && userRole !== 'SUPERUSER') return;
        
        if (userRole !== 'SELLER') {
        setInvoicesLoading(true);
        apiClient.get(`/billing/invoices/?page=${invoicesPage}`)
            .then(res => {
                const data = res.data;
                if (data && typeof data === 'object' && 'results' in data) {
                    setInvoices(Array.isArray(data.results) ? data.results : []);
                    setInvoicesPagination({
                        count: data.count || 0,
                        totalPages: Math.ceil((data.count || 0) / 10)
                    });
                } else {
                    setInvoices(Array.isArray(data) ? data : []);
                    setInvoicesPagination({ count: data.length || 0, totalPages: 1 });
                }
            })
            .catch(e => console.error("Failed to fetch invoices", e))
            .finally(() => setInvoicesLoading(false));
        }

        setLedgerLoading(true);
        apiClient.get(`/billing/ledger/?page=${ledgerPage}`)
            .then(res => {
                const data = res.data;
                if (data && typeof data === 'object' && 'results' in data) {
                    setLedgerEntries(Array.isArray(data.results) ? data.results : []);
                    setLedgerPagination({
                        count: data.count || 0,
                        totalPages: Math.ceil((data.count || 0) / 10)
                    });
                } else {
                    setLedgerEntries(Array.isArray(data) ? data : []);
                    setLedgerPagination({ count: data.length || 0, totalPages: 1 });
                }
            })
            .catch(e => console.error("Failed to fetch ledger", e))
            .finally(() => setLedgerLoading(false));

        if (userRole === 'SELLER') return;
        apiClient.get('/billing/invoices/current_month_preview/')
            .then(res => setCurrentMonthPreview(res.data))
            .catch(e => console.error("Failed to fetch current month billing preview", e));
    }, [userRole, invoicesPage, ledgerPage]);

    useEffect(() => {
        if (activeView !== 'BILLING') return;
        const request = setTimeout(fetchBillingData, 0);
        return () => clearTimeout(request);
    }, [activeView, fetchBillingData]);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const lookup = setTimeout(() => {
            setLoading(true);
            setOrderSyncFailed(false);
            setStoreDetails(null);
            setOrders([]);
            setSelectedOrders([]);

            apiClient.get('/auth/users/me/', { signal })
                .then(({ data }) => { if (!signal.aborted) setUserProfile(data); })
                .catch(error => { if (!signal.aborted) console.error('Profile sync failed', error); });

            apiClient.get('/stores/my_store/', { signal })
                .then(({ data: store }) => {
                    if (signal.aborted) return;
                    if (!store?.id) throw new Error('Missing dashboard store');
                    setStoreLookupFailure(null);
                    setStoreDetails(store);
                    setEditLocation(store.location || '');
                    setEditLatitude(store.latitude || '');
                    setEditLongitude(store.longitude || '');
                    setRequiresTableForDineIn(store.requires_table_for_dine_in !== false);

                    if (['SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole)) {
                        loadDashboardList('/products/', { store: store.id }, signal)
                            .then(products => { if (!signal.aborted) setPosProducts(products); })
                            .catch(error => { if (!signal.aborted) console.error('POS product sync failed', error); });
                    }
                })
                .catch(error => {
                    if (signal.aborted) return;
                    const unassigned = error.response?.status === 404;
                    setStoreLookupFailure(unassigned ? 'unassigned' : 'unavailable');
                    setLoading(false);
                    if (!unassigned) console.error('Store sync failed', error);
                });

            if (['SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole)) {
                apiClient.get('/global-payment-methods/', { signal })
                    .then(({ data }) => {
                        if (!signal.aborted) setGlobalPaymentMethods(Array.isArray(data) ? data.filter(pm => pm.is_active) : []);
                    })
                    .catch(error => { if (!signal.aborted) console.error('Global payment method sync failed', error); });
            }
        }, 0);

        return () => {
            clearTimeout(lookup);
            controller.abort();
        };
    }, [userRole, storeLookupAttempt, currentUser?.is_business]);

    useEffect(() => {
        if (!['SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole)) return;
        const controller = new AbortController();
        const { signal } = controller;
        const fetchNotices = async () => {
            try {
                const nextNotices = await loadDashboardList('/notices/', { page_size: 100 }, signal);
                if (!signal.aborted) {
                    setNotices(nextNotices);
                    setNoticeState('ready');
                }
            } catch {
                if (!signal.aborted) setNoticeState('error');
            }
        };

        fetchNotices();
        const reload = () => setNoticeRefresh(n => n + 1);
        window.addEventListener('chapuu:notices', reload);
        const interval = setInterval(fetchNotices, 60000);
        return () => {
            controller.abort();
            window.removeEventListener('chapuu:notices', reload);
            clearInterval(interval);
        };
    }, [userRole, noticeRefresh]);

    // WebSocket Logic
    useEffect(() => {
        if (!userRole) return;
        
        const storeId = storeDetails?.id;
        
        // Strictly avoid connecting to a global socket if the role requires a store ID 
        // and it hasn't loaded yet. This prevents noisy initial failed connections.
        const rolesRequiringStore = ['SELLER', 'CHEF', 'DELIVERY', 'ACCOUNTANT', 'ADMIN', 'SUPERUSER'];
        if (rolesRequiringStore.includes(userRole) && !storeId) {
            return;
        }


        let socket = null;
        let reconnectTimeout = null;

        const connectWS = () => {
            let wsPath = '/ws/orders/';
            if (storeId) {
                wsPath += `${storeId}/`;
            }
            
            const wsUrl = getWebSocketURL(wsPath);
            socket = new WebSocket(wsUrl);

            socket.onopen = () => { setWsConnected(true); fetchDashboard(true); };
            socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.type === 'order_update') {
                        fetchDashboard(true); // Force fetch on WS trigger
                    }
                } catch (error) {
                    console.warn('Ignored invalid order update message', error);
                }
            };

            socket.onclose = () => {
                setWsConnected(false);
                reconnectTimeout = setTimeout(connectWS, 10000); // Slower reconnect
            };
            socket.onerror = () => {
                if (socket) socket.close();
            };
        };

        reconnectTimeout = setTimeout(connectWS, 0);
        return () => {
            disposeSocket(socket);
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
        };
    }, [userRole, storeDetails?.id, fetchDashboard]);

    // Polling & Initial Fetch
    useEffect(() => {
        if (!storeId) return;
        orderScope.current = storeId;
        fetchDashboard();
        fetchStaff();
        window.addEventListener('chapuu:team', fetchStaff);
        const interval = setInterval(fetchDashboard, 60000);
        return () => {
            clearInterval(interval);
            window.removeEventListener('chapuu:team', fetchStaff);
            orderScope.current = null;
            orderRequest.current?.abort();
            orderRequest.current = null;
        };
    }, [fetchDashboard, fetchStaff, storeId]);

    // Sync active queue order count back to native shell
    useEffect(() => {
        if (window.ReactNativeWebView && Array.isArray(orders)) {
            const activeQueueCount = orders.filter(o => !['COMPLETED', 'CANCELLED', 'REFUNDED', 'EXPIRED'].includes(o.state)).length;
            window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'ACTIVE_ORDERS_COUNT',
                payload: { count: activeQueueCount }
            }));
        }
    }, [orders]);

    const ordersArray = Array.isArray(orders) ? orders : [];
    const isFutureScheduled = (o) => {
        return o.state === 'PAID' && o.scheduled_start_time && new Date(o.scheduled_start_time) > new Date();
    };
    const upcomingScheduledOrders = ordersArray.filter(isFutureScheduled);
    
    // BUG FIX: Stopped filtering out 'CREATED'. Ghost/stuck orders will now show up instead of vanishing silently.
    const activeOrders = ordersArray.filter(o => o.state !== 'COMPLETED' && o.state !== 'CANCELLED' && o.state !== 'REFUNDED' && o.state !== 'EXPIRED' && !isFutureScheduled(o));
    
    // Group CREATED (stuck) and AWAITING_PAYMENT into the Accounting tab
    const awaitingPaymentOrders = activeOrders.filter(o => o.state === 'AWAITING_PAYMENT' || o.state === 'CREATED');
    const queuedOrders = activeOrders.filter(o => (o.state === 'QUEUED' || o.state === 'PAID') && o.fulfillment_mode !== 'RESERVATION');
    const reservationOrders = activeOrders.filter(o => (o.state === 'QUEUED' || o.state === 'PAID') && o.fulfillment_mode === 'RESERVATION');
    const preparingOrders = activeOrders.filter(o => o.state === 'PREPARING');
    const readyOrders = activeOrders.filter(o => o.state === 'READY');
    const outForDeliveryOrders = activeOrders.filter(o => o.state === 'OUT_FOR_DELIVERY');

    // Filter READY orders for specific views
    const readyForKitchen = readyOrders.filter(o => o.fulfillment_mode !== 'DELIVERY');
    const readyForDelivery = readyOrders.filter(o => o.fulfillment_mode === 'DELIVERY');
    const lockedOrders = ordersArray.filter(o => o.is_locked);

    const canSeeKitchen = ['SELLER', 'ADMIN', 'SUPERUSER', 'CHEF'].includes(userRole);
    const canSeeAccounting = ['SELLER', 'ADMIN', 'SUPERUSER', 'ACCOUNTANT'].includes(userRole);
    const canSeeDelivery = ['SELLER', 'ADMIN', 'SUPERUSER', 'DELIVERY'].includes(userRole);
    const canSeeAdminStuff = ['SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole);

    const storeUrl = typeof window !== 'undefined' ? `${window.location.origin}/?store=${storeDetails?.id}` : '';

    const handleSavePaymentMethod = (e) => {
        e.preventDefault();
        
        if (!editingPaymentMethod.global_payment_method) {
            toast.error('Please select a payment template provider.');
            return;
        }

        const selectedTemplate = globalPaymentMethods.find(
            g => g.id === Number(editingPaymentMethod.global_payment_method)
        );
        const requiresDetails = selectedTemplate ? selectedTemplate.requires_account_details : false;

        if (requiresDetails) {
            if (!editingPaymentMethod.account_name || !editingPaymentMethod.account_name.trim()) {
                toast.error('Account Name is required.');
                return;
            }
            if (!editingPaymentMethod.account_number || !editingPaymentMethod.account_number.trim()) {
                toast.error('Account Number/Lipa details are required.');
                return;
            }
        }

        const toastId = toast.loading('Saving payment method...');

        const payload = {
            store: storeDetails.id,
            global_payment_method: Number(editingPaymentMethod.global_payment_method),
            account_name: requiresDetails ? editingPaymentMethod.account_name.trim() : '',
            account_number: requiresDetails ? editingPaymentMethod.account_number.trim() : '',
            instructions: editingPaymentMethod.instructions || '',
            is_active: !!editingPaymentMethod.is_active
        };

        const req = editingPaymentMethod.id
            ? apiClient.patch(`/payment-methods/${editingPaymentMethod.id}/`, payload)
            : apiClient.post('/payment-methods/', payload);

        req.then(() => {
            toast.success('Payment method saved!', { id: toastId });
            setEditingPaymentMethod(null);
            
            // Refresh store details to get updated payment methods list
            apiClient.get('/stores/my_store/')
                .then(storeRes => {
                    if (storeRes.data && storeRes.data.id) {
                        setStoreDetails(storeRes.data);
                    }
                })
                .catch(() => {});
            
            fetchDashboard();
        }).catch(err => {
            const errorMsg = err.response?.data?.error || err.response?.data?.detail || 'Failed to save payment method';
            toast.error(errorMsg, { id: toastId });
        });
    };

    const handleDeletePaymentMethod = (id) => {
        if (!window.confirm('Delete this payment method?')) return;
        const toastId = toast.loading('Deleting...');
        apiClient.delete(`/payment-methods/${id}/`)
            .then(() => {
                toast.success('Deleted', { id: toastId });
                
                // Refresh store details
                apiClient.get('/stores/my_store/')
                    .then(storeRes => {
                        if (storeRes.data && storeRes.data.id) {
                            setStoreDetails(storeRes.data);
                        }
                    })
                    .catch(() => {});
                
                fetchDashboard();
            })
            .catch(() => toast.error('Failed to delete', { id: toastId }));
    };

    const handleUploadGalleryImage = (e) => {
        e.preventDefault();
        const toastId = toast.loading('Uploading gallery image...');
        const formData = new FormData(e.target);
        formData.append('store', storeDetails.id);

        apiClient.post('/store-gallery/', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        })
        .then(() => {
            toast.success('Gallery image uploaded!', { id: toastId });
            e.target.reset();
            fetchDashboard();
        })
        .catch(err => {
            const errMsg = err.response?.data?.[0] || err.response?.data?.non_field_errors?.[0] || 'Failed to upload image';
            toast.error(errMsg, { id: toastId });
        });
    };

    const handleDeleteGalleryImage = (imageId) => {
        if (!window.confirm('Are you sure you want to delete this gallery image?')) return;
        const toastId = toast.loading('Deleting gallery image...');

        apiClient.delete(`/store-gallery/${imageId}/`)
            .then(() => {
                toast.success('Image deleted from gallery!', { id: toastId });
                fetchDashboard();
            })
            .catch(() => {
                toast.error('Failed to delete image', { id: toastId });
            });
    };

    const agreementDialog = userRole === 'SELLER' && agreementOpen && (
        <BusinessAgreement close={() => setAgreementOpen(false)} refresh={refreshAgreement} />
    );
    const agreementLabel = agreementStatus === 'SIGN' ? 'Review and sign'
        : agreementStatus === 'REVIEW' ? 'Awaiting approval' : 'Business agreement';

    if (storeLookupFailure && !locationsActive) {
        const unassigned = storeLookupFailure === 'unassigned';
        return (
            <section className="seller-section seller-panel mx-auto w-full max-w-2xl" aria-labelledby="seller-store-status">
                <div className="seller-section-heading">
                    <Store size={22} aria-hidden="true" />
                    <h1 id="seller-store-status" className="text-2xl font-semibold">
                        {unassigned ? 'No store assigned' : 'Could not load your store'}
                    </h1>
                </div>
                <p className="mb-4 max-w-[58ch] text-ui-muted">
                    {unassigned
                        ? 'Your account is not linked to an active store. Contact an administrator, then check again once your store has been assigned.'
                        : 'We could not check your store assignment. Try again to load your dashboard.'}
                </p>
                {agreementDialog}
                {userRole === 'SELLER' && <button type="button" className="seller-action" aria-haspopup="dialog"
                    onClick={() => setAgreementOpen(true)}>{agreementLabel}</button>}
                {currentUser?.is_business && <Link className="seller-action" to="/seller/locations">Choose location</Link>}
                <button type="button" onClick={retryDashboard} disabled={loading} className="seller-action disabled:opacity-65">
                    <RefreshCw size={16} aria-hidden="true" />
                    {loading ? 'Checking…' : 'Check again'}
                </button>
            </section>
        );
    }

    const isShop = storeDetails?.store_type === 'SHOP';
    const kitchenCount = reservationOrders.length + queuedOrders.length + preparingOrders.length
        + readyForKitchen.length + upcomingScheduledOrders.length;
    const viewOptions = [
        { id: 'KITCHEN', label: isShop ? 'Preparing orders' : 'Kitchen', icon: isShop ? Package : Utensils, badge: kitchenCount, badgeLabel: 'orders', visible: canSeeKitchen },
        { id: 'ACCOUNTING', label: 'Accounting', icon: CreditCard, badge: accountingCount, badgeLabel: 'orders', visible: canSeeAccounting },
        { id: 'DELIVERY', label: 'Delivery', icon: Truck, badge: deliveryCount, badgeLabel: 'orders', visible: canSeeDelivery },
        { id: 'TEAM', label: 'Team', icon: Users, visible: canSeeAdminStuff },
        { id: 'BILLING', label: 'Billing', icon: CreditCard, visible: canSeeAdminStuff },
        { id: 'NOTICES', label: 'Notices', icon: Bell, badge: unreadNoticesCount, badgeLabel: 'unread', visible: canSeeAdminStuff },
        { id: 'SETTINGS', label: 'Settings', icon: Settings, visible: canSeeAdminStuff },
    ].filter(view => view.visible);

    return (
        <>
            <SellerNavigation
                items={viewOptions}
                activeView={locationsActive ? 'LOCATIONS' : activeView}
                onSelect={id => {
                    if (locationsActive) navigate(id === 'KITCHEN' ? '/seller' : '/seller?section=' + id);
                    else setActiveView(id);
                }}
                storeDetails={storeDetails}
                userProfile={userProfile}
                business={userRole === 'SELLER' ? {
                    owner: currentUser?.is_business,
                    inHeader: businessInHeader,
                    locationsActive,
                    preloadLocations: () => loadLocations().catch(() => {}),
                    label: agreementLabel,
                    needsSignature: !businessInHeader && agreementStatus === 'SIGN',
                    openAgreement: () => setAgreementOpen(true),
                } : null}
                wsConnected={wsConnected} orderSyncFailed={orderSyncFailed}
                canLaunchPos={canSeeAdminStuff}
                onRefresh={refreshDashboard}
            >
            {locationsActive ? menuTrigger => (
                <Suspense fallback={<ReportPageSkeleton locations />}>
                    <BusinessDashboard embedded menuTrigger={menuTrigger} key={currentUser?.id}
                        preview={reportPreview?.account === currentUser?.id ? reportPreview : null}
                        remember={setReportPreview} />
                </Suspense>
            ) : <>
            {userRole === 'SELLER' && activeView === 'KITCHEN' && <BillingReminder onOpen={() => setActiveView('BILLING')} />}
            <AnimatePresence>
                {activeView !== 'KITCHEN' && selectedOrders.length > 0 && (
                    <Motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="seller-section seller-selection"
                        aria-label="Selected order actions"
                    >
                        <strong role="status">{selectedOrders.length} selected</strong>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                            {activeView === 'DELIVERY' && (
                                <button type="button" onClick={() => handleBulkAdvance('OUT_FOR_DELIVERY')} className="seller-action">Dispatch all</button>
                            )}
                            <button type="button" aria-label="Clear selected orders" onClick={() => setSelectedOrders([])} className="seller-secondary px-2.5"><X size={18} /></button>
                        </div>
                    </Motion.div>
                )}
            </AnimatePresence>

            {activeView === 'KITCHEN' && canSeeKitchen && (
                <SellerKitchen
                    manager={canSeeAdminStuff}
                    store={storeDetails}
                    isShop={isShop}
                    loading={loading}
                    syncFailed={orderSyncFailed}
                    onRetry={retryDashboard}
                    reservations={reservationOrders}
                    queued={queuedOrders}
                    preparing={preparingOrders}
                    ready={readyForKitchen}
                    scheduled={upcomingScheduledOrders}
                    selectedCount={selectedOrders.length}
                    onClearSelection={() => setSelectedOrders([])}
                    onBulkAdvance={handleBulkAdvance}
                    onToggleStore={async () => {
                        const toastId = toast.loading(storeDetails.is_open ? 'Closing store...' : 'Opening store...');
                        try {
                            const res = await apiClient.patch(`/stores/${storeDetails.public_id ?? storeDetails.id}/toggle_status/`);
                            setStoreDetails(prev => ({ ...prev, is_open: res.data.is_open }));
                            toast.success(res.data.is_open ? 'Store is now OPEN!' : 'Store is now CLOSED.', { id: toastId });
                        } catch {
                            toast.error('Failed to change store status.', { id: toastId });
                        }
                    }}
                    onToggleKitchen={async () => {
                        const toastId = toast.loading(storeDetails.kitchen_settings?.is_kitchen_paused ? 'Resuming kitchen...' : 'Pausing kitchen...');
                        try {
                            const res = await apiClient.patch(`/stores/${storeDetails.public_id ?? storeDetails.id}/toggle_kitchen_pause/`);
                            setStoreDetails(prev => ({
                                ...prev,
                                kitchen_settings: { ...prev.kitchen_settings, is_kitchen_paused: res.data.paused },
                            }));
                            toast.success(res.data.paused ? 'Kitchen PAUSED!' : 'Kitchen ACTIVE.', { id: toastId });
                        } catch {
                            toast.error('Failed to toggle kitchen pause.', { id: toastId });
                        }
                    }}
                    onStartNow={(id) => advanceOrderState(id, isShop ? 'READY' : userRole === 'CHEF' ? 'PREPARING' : 'QUEUED')}
                    onRespondReschedule={handleRespondReschedule}
                    renderOrder={(order, now, canMarkItemReady) => (
                        <OrderCard
                            key={order.id}
                            order={order}
                            kitchenNow={now}
                            markItemReadyFn={canMarkItemReady ? markItemReady : undefined}
                            advanceOrderStateFn={advanceOrderState}
                            userRole={userRole}
                            isSelected={selectedOrders.includes(order.id)}
                            onSelect={() => toggleOrderSelection(order.id)}
                            onOpenHandoffPinModal={(id) => setHandoffPinModal({ open: true, orderId: id, pin: '', loading: false })}
                            onOpenUpdateFeeModal={(o) => setUpdateFeeModal({ open: true, order: o, fee: o.delivery_fee || '' })}
                            onPrint={handlePrintOrder}
                        />
                    )}
                />
            )}

            {orderSyncFailed && ['ACCOUNTING', 'DELIVERY'].includes(activeView) && (
                <div role="alert" className="kitchen-sync-error">
                    <span>{orders.length ? 'Orders may be out of date.' : 'Could not load orders.'}</span>
                    <button type="button" className="kitchen-button" onClick={retryDashboard}>Retry</button>
                </div>
            )}

            <div className={`seller-section${selectedOrders.length > 0 && activeView !== 'KITCHEN' ? ' seller-section-selected' : ''}`}>
            {activeView === 'ACCOUNTING' && canSeeAccounting && (
                <div className="seller-panel">
                    <div className="seller-section-heading">
                        <CreditCard size={19} aria-hidden="true" />
                        <h3 className="text-lg font-semibold">Verify payments</h3>
                        <span className="seller-status ml-auto" data-tone="warning">{loading ? '…' : awaitingPaymentOrders.length}</span>
                    </div>
                    <div className="seller-card-grid">
                        {loading ? <TicketSkeleton /> : <AnimatePresence>{awaitingPaymentOrders.map(order => <OrderCard key={order.id} order={order} onVerifyPayment={() => setVerifyModal({ open: true, order, fee: '' })} userRole={userRole} isSelected={selectedOrders.includes(order.id)} onSelect={() => toggleOrderSelection(order.id)} onOpenHandoffPinModal={(id) => setHandoffPinModal({ open: true, orderId: id, pin: '', loading: false })} onOpenUpdateFeeModal={(o) => setUpdateFeeModal({ open: true, order: o, fee: o.delivery_fee || '' })} onPrint={handlePrintOrder} />)}</AnimatePresence>}
                        {!loading && !orderSyncFailed && awaitingPaymentOrders.length === 0 && <div className="col-span-full"><EmptyState icon={<CreditCard size={48} />} text="No pending payments" /></div>}
                    </div>
                </div>
            )}

            {activeView === 'DELIVERY' && canSeeDelivery && (
                <div className="grid gap-4 lg:gap-6">
                    {/* Locked Order / Policy Warning Banner */}
                    {lockedOrders.length > 0 && (
                        <div className="seller-alert flex flex-col items-start gap-4 md:flex-row md:items-center" data-tone="error" role="alert">
                            <div className="shrink-0">
                                <AlertTriangle size={24} />
                            </div>
                            <div className="flex-grow text-left relative z-10">
                                <h4 className="text-lg font-bold text-ui-text mb-1">Security Alert: {lockedOrders.length} Locked Order{lockedOrders.length > 1 ? 's' : ''} Detected</h4>
                                <p className="text-xs text-ui-muted leading-relaxed">
                                    Orders have been locked due to excessive failed PIN verification attempts. This has been flagged as suspicious to the admin panel.
                                    <span className="text-ui-error-text font-bold flex items-center gap-1.5 mt-1">
                                        <AlertTriangle size={12} className="shrink-0" /> WARNING: {supportConfig.policy_warning}
                                    </span>
                                </p>
                            </div>
                            <div className="shrink-0 flex gap-2 w-full md:w-auto relative z-10">
                                <button
                                    onClick={() => {
                                        setHandoffPinModal({ open: true, orderId: lockedOrders[0].id, pin: '', loading: false });
                                    }}
                                    className="seller-action w-full md:w-auto"
                                >
                                    Resolve Lock
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="grid min-w-0 gap-4 xl:grid-cols-2 xl:gap-6">
                        <div className="seller-panel">
                            <div className="seller-section-heading">
                                <CheckCircle2 size={19} aria-hidden="true" />
                                <h3 className="text-lg font-semibold">Ready for dispatch</h3>
                                <span className="seller-status ml-auto" data-tone="success">{loading ? '…' : readyForDelivery.length}</span>
                            </div>
                            <div className="grid gap-3">
                                {loading ? <TicketSkeleton /> : <AnimatePresence>{readyForDelivery.map(order => <OrderCard key={order.id} order={order} advanceOrderStateFn={advanceOrderState} userRole={userRole} isSelected={selectedOrders.includes(order.id)} onSelect={() => toggleOrderSelection(order.id)} onOpenHandoffPinModal={(id) => setHandoffPinModal({ open: true, orderId: id, pin: '', loading: false })} onOpenUpdateFeeModal={(o) => setUpdateFeeModal({ open: true, order: o, fee: o.delivery_fee || '' })} onPrint={handlePrintOrder} />)}</AnimatePresence>}
                                {!loading && !orderSyncFailed && readyForDelivery.length === 0 && <EmptyState icon={<CheckCircle2 size={48} />} text="No orders awaiting dispatch" />}
                            </div>
                        </div>
                        <div className="seller-panel">
                            <div className="seller-section-heading">
                                <Truck size={19} aria-hidden="true" />
                                <h3 className="text-lg font-semibold">Out for delivery</h3>
                                <span className="seller-status ml-auto" data-tone="info">{loading ? '…' : outForDeliveryOrders.length}</span>
                            </div>
                            <div className="grid gap-3">
                                {loading ? <TicketSkeleton /> : <AnimatePresence>{outForDeliveryOrders.map(order => <OrderCard key={order.id} order={order} advanceOrderStateFn={advanceOrderState} userRole={userRole} isSelected={selectedOrders.includes(order.id)} onSelect={() => toggleOrderSelection(order.id)} onOpenHandoffPinModal={(id) => setHandoffPinModal({ open: true, orderId: id, pin: '', loading: false })} onOpenUpdateFeeModal={(o) => setUpdateFeeModal({ open: true, order: o, fee: o.delivery_fee || '' })} onPrint={handlePrintOrder} />)}</AnimatePresence>}
                                {!loading && !orderSyncFailed && outForDeliveryOrders.length === 0 && <EmptyState icon={<Truck size={48} />} text="No active deliveries" />}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {activeView === 'BILLING' && canSeeAdminStuff && (
                <div className="seller-billing space-y-4 lg:space-y-6">
                    {userRole === 'SELLER' ? <SellerBilling /> : <>
                    
                    <div className="seller-panel flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-2xl font-bold text-ui-text flex items-center gap-2">
                                <CreditCard className="text-ui-muted shrink-0" aria-hidden="true" /> Billing &amp; commissions
                            </h2>
                        </div>
                        <button aria-label="Refresh billing" onClick={fetchBillingData} className="p-2 bg-ui-inset hover:bg-ui-inset rounded-xl text-ui-muted hover:text-ui-text transition-colors">
                            <RefreshCw size={16} />
                        </button>
                    </div>

                    {/* KPI Balances Overview */}
                    <div className="seller-kpi-grid">
                        {currentMonthPreview && (
                            <div className="seller-kpi" data-tone="info">
                                <span className="text-xs font-semibold uppercase text-ui-text tracking-wider">This month</span>
                                <div className="mt-2 flex flex-col">
                                    <span className="text-2xl font-semibold text-ui-text font-mono leading-none">
                                        {formatPrice(currentMonthPreview.accrued_commission)}
                                    </span>
                                    <span className="text-xs text-ui-muted font-bold mt-1.5 uppercase tracking-widest font-mono">
                                        {currentMonthPreview.order_count} orders
                                    </span>
                                </div>
                                <div className="mt-4 flex items-center justify-between border-t border-ui-border pt-3">
                                    <div className="flex flex-col">
                                        <span className="text-xs font-semibold text-ui-muted uppercase tracking-widest leading-none">Billing Cycle</span>
                                        {(() => {
                                            const currentYear = new Date().getFullYear();
                                            const currentMonth = new Date().getMonth() + 1;
                                            const exactDue = storeDetails?.created_at ? calculateExactDueDate(storeDetails.created_at, currentYear, currentMonth) : null;
                                            let daysRemaining = currentMonthPreview.days_remaining;
                                            if (exactDue) {
                                                const diffMs = exactDue - new Date();
                                                daysRemaining = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
                                            }
                                            return (
                                                <span className="text-xs text-ui-muted font-bold mt-0.5">{daysRemaining} days left</span>
                                            );
                                        })()}
                                    </div>
                                    <div className="w-8 h-8 rounded-full bg-ui-inset border border-ui-border flex items-center justify-center text-ui-text">
                                        <Clock size={14} />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="seller-kpi" data-tone="warning">
                            <span className="text-xs font-semibold uppercase text-ui-muted tracking-wider">Outstanding</span>
                            <span className="text-2xl font-semibold text-ui-text mt-2 font-mono">
                                {formatPrice(
                                    invoices
                                        .filter(inv => ['UNPAID', 'OVERDUE'].includes(inv.status))
                                        .reduce((sum, inv) => sum + parseFloat(inv.total_commission), 0)
                                )}
                            </span>
                            <span className="text-xs text-ui-muted mt-1">Unpaid and overdue invoices on this page</span>
                        </div>

                        <div className="seller-kpi" data-tone="success">
                            <span className="text-xs font-semibold uppercase text-ui-muted tracking-wider">Commission paid</span>
                            <span className="text-2xl font-semibold text-ui-muted mt-2 font-mono">
                                {formatPrice(
                                    invoices
                                        .filter(inv => inv.status === 'PAID')
                                        .reduce((sum, inv) => sum + parseFloat(inv.total_commission), 0)
                                )}
                            </span>
                            <span className="text-xs text-ui-muted mt-1">Paid invoices on this page</span>
                        </div>

                        <div className="seller-kpi" data-tone="info">
                            <span className="text-xs font-semibold uppercase text-ui-muted tracking-wider">Invoiced order volume</span>
                            <span className="text-2xl font-semibold text-ui-muted mt-2 font-mono">
                                {formatPrice(
                                    invoices.reduce((sum, inv) => sum + parseFloat(inv.total_order_amount), 0)
                                )}
                            </span>
                            <span className="text-xs text-ui-muted mt-1">Order amounts from invoices on this page</span>
                        </div>
                    </div>

                    {/* Timeline Invoice List */}
                    <div className="seller-panel">
                        <h3 className="text-lg font-bold text-ui-text mb-6">Statements</h3>

                        <div className="seller-timeline">
                            {/* Upcoming Projected Statement */}
                            {currentMonthPreview && (
                                <div className="relative group">
                                    {/* Timeline Node */}
                                    <div className="absolute -left-[31px] top-1.5 w-4 h-4 rounded-full bg-ui-panel border-2 border-dashed border-ui-info-border flex items-center justify-center">
                                        <div className="w-1.5 h-1.5 rounded-full bg-ui-info-text"></div>
                                    </div>

                                    <div className="seller-timeline-entry transition-all duration-300">
                                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                            <div>
                                                <span className="text-xs font-semibold uppercase text-ui-text tracking-wider">Upcoming Statement</span>
                                                {(() => {
                                                    const currentYear = new Date().getFullYear();
                                                    const currentMonth = new Date().getMonth() + 1;
                                                    const exactDue = storeDetails?.created_at ? calculateExactDueDate(storeDetails.created_at, currentYear, currentMonth) : null;

                                                    let billingPeriodText = currentMonthPreview.month;
                                                    if (exactDue && storeDetails?.created_at) {
                                                        const exactStart = new Date(exactDue);
                                                        exactStart.setMonth(exactStart.getMonth() - 1);
                                                        const opt = { month: 'short', day: 'numeric', year: 'numeric' };
                                                        billingPeriodText = `${exactStart.toLocaleDateString(undefined, opt)} – ${exactDue.toLocaleDateString(undefined, opt)}`;
                                                    }

                                                    return (
                                                        <>
                                                            <h4 className="text-lg font-bold text-ui-text mt-1">{billingPeriodText}</h4>
                                                            <p className="text-xs text-ui-muted mt-0.5">
                                                                Due {exactDue ? exactDue.toLocaleString() : "the 15th of next month"}
                                                            </p>
                                                        </>
                                                    );
                                                })()}
                                            </div>
                                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-ui-inset text-ui-text border border-ui-border">
                                                <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                                                ACCRUING
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-4 border-t border-ui-border">
                                            <div>
                                                <span className="block text-xs font-semibold text-ui-muted uppercase tracking-widest">Accrued Orders</span>
                                                <span className="block text-base font-bold text-ui-muted mt-1 font-mono">{currentMonthPreview.order_count}</span>
                                            </div>
                                            <div>
                                                <span className="block text-xs font-semibold text-ui-muted uppercase tracking-widest">Est. Gross Sales</span>
                                                <span className="block text-base font-bold text-ui-muted mt-1 font-mono">
                                                    {formatPrice(currentMonthPreview.total_order_amount)}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block text-xs font-semibold text-ui-muted uppercase tracking-widest">Commission</span>
                                                <span className="block text-base font-semibold text-ui-text mt-1 font-mono">
                                                    {formatPrice(currentMonthPreview.accrued_commission)}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* List of generated invoices */}
                            {invoices.map((inv) => {
                                const invoiceDateStr = new Date(inv.year, inv.month - 1).toLocaleString('default', { month: 'long', year: 'numeric' });
                                const isUnpaid = ['UNPAID', 'OVERDUE'].includes(inv.status);

                                return (
                                    <div key={inv.id} className="relative group">
                                        {/* Timeline Node Icon */}
                                        <div className={`absolute -left-[33px] top-1 w-5 h-5 rounded-full bg-ui-panel border-2 flex items-center justify-center z-10 transition-all ${
                                    inv.status === 'PAID' ? 'border-ui-success-border text-ui-success-text' :
                                    inv.status === 'PENDING_REVIEW' ? 'border-ui-warning-border text-ui-warning-text' :
                                    inv.status === 'OVERDUE' ? 'border-ui-error-border text-ui-error-text' :
                                    'border-slate-500 text-ui-muted'
 }`}>
                                            {inv.status === 'PAID' ? <CheckCircle2 size={12} /> :
                                             inv.status === 'PENDING_REVIEW' ? <Clock size={12} /> :
                                             inv.status === 'OVERDUE' ? <AlertTriangle size={12} /> :
                                             <CreditCard size={12} />}
                                        </div>

                                        <div className={`seller-timeline-entry transition-all duration-300 ${
                                    inv.status === 'OVERDUE' ? 'border-ui-error-border bg-ui-error-bg/[0.02]' : 'border-ui-border'
 }`}>
                                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                                <div>
                                                    <h4 className="text-lg font-bold text-ui-text mt-1">{invoiceDateStr}</h4>
                                                    {(() => {
                                                        const exactDue = storeDetails?.created_at ? calculateExactDueDate(storeDetails.created_at, inv.year, inv.month) : null;
                                                        return (
                                                            <p className="text-xs text-ui-muted mt-0.5">
                                                                Due {exactDue ? exactDue.toLocaleString() : new Date(inv.due_date).toLocaleDateString()}
                                                            </p>
                                                        );
                                                    })()}
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider ${
                                    inv.status === 'PAID' ? 'bg-ui-success-bg text-ui-success-text border border-ui-success-border' :
                                    inv.status === 'PENDING_REVIEW' ? 'bg-ui-warning-bg text-ui-warning-text border border-ui-warning-border' :
                                    inv.status === 'OVERDUE' ? 'bg-ui-error-bg text-ui-error-text border border-ui-error-border ' :
                                    'bg-slate-500/10 text-ui-muted border border-ui-border'
 }`}>
                                                        <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                                                        {inv.status === 'PAID' ? 'PAID' :
                                                         inv.status === 'PENDING_REVIEW' ? 'PENDING REVIEW' :
                                                         inv.status === 'OVERDUE' ? 'OVERDUE' :
                                                         'UNPAID'}
                                                    </span>

                                                    {isUnpaid && (
                                                        <button
                                                            onClick={() => {
                                                                setShowPaymentModal({ open: true, invoice: inv });
                                                            }}
                                                            className="bg-ui-primary hover:opacity-85 text-ui-on-primary text-sm font-semibold px-3 py-2 min-h-11 rounded-xl transition-all active:scale-95 cursor-pointer"
                                                        >
                                                            Pay invoice
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6 pt-4 border-t border-ui-border">
                                                <div>
                                                    <span className="block text-xs font-semibold text-ui-muted uppercase tracking-widest">Total Orders</span>
                                                    <span className="block text-base font-bold text-ui-muted mt-1 font-mono">{inv.order_count}</span>
                                                </div>
                                                <div>
                                                    <span className="block text-xs font-semibold text-ui-muted uppercase tracking-widest">Gross Sales</span>
                                                    <span className="block text-base font-bold text-ui-muted mt-1 font-mono">{formatPrice(inv.total_order_amount)}</span>
                                                </div>
                                                <div>
                                                    <span className="block text-xs font-semibold text-ui-muted uppercase tracking-widest">Commission</span>
                                                    <span className="block text-base font-semibold text-ui-text mt-1 font-mono">{formatPrice(inv.total_commission)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {invoices.length === 0 && !currentMonthPreview && (
                                <div className="text-center py-12 text-ui-muted">
                                    No statements recorded yet.
                                </div>
                            )}
                        </div>
                        <PaginationControls
                            page={invoicesPage}
                            totalPages={invoicesPagination.totalPages}
                            onPageChange={setInvoicesPage}
                            isLoading={invoicesLoading}
                        />
                    </div>

                    </>}
                    {/* Transaction Splits Ledger */}
                    <div className="min-w-0">
                        <h3 className="text-lg font-bold text-ui-text mb-4">Transaction ledger</h3>
                        <div className="record-table-container record-table-container-ledger">
                            <div className="record-table-scroll" tabIndex={0} role="region" aria-label="Transaction ledger records">
                                <table role="table" aria-label="Transaction ledger" className="record-table text-left text-ui-muted">
                                    <thead role="rowgroup" className="bg-ui-panel">
                                        <tr role="row" className="border-b border-ui-border font-semibold text-ui-muted">
                                            <th role="columnheader" scope="col" className="pb-3">Date</th>
                                            <th role="columnheader" scope="col" className="pb-3">Order</th>
                                            <th role="columnheader" scope="col" className="pb-3">Type</th>
                                            <th role="columnheader" scope="col" className="pb-3">Order Amount</th>
                                            <th role="columnheader" scope="col" className="pb-3">Rate</th>
                                            <th role="columnheader" scope="col" className="pb-3 text-right">Platform fee</th>
                                        </tr>
                                    </thead>
                                    <tbody role="rowgroup">
                                        {ledgerEntries.map(entry => (
                                            <tr role="row" key={entry.id} className="border-b border-ui-border last:border-0 hover:bg-ui-inset transition-colors">
                                                <RecordCell label="Date" className="py-3">{new Date(entry.created_at).toLocaleString()}</RecordCell>
                                                <RecordCell label="Order" className="py-3 font-bold text-ui-text">{entry.order_code ?? entry.order_id}</RecordCell>
                                                <RecordCell label="Type" className="py-3">
                                                    <span className={`record-table-badge px-2 py-0.5 rounded text-xs font-semibold ${
                                        entry.entry_type === 'COMMISSION' ? 'bg-ui-info-bg text-ui-info-text' : 'bg-ui-error-bg text-ui-error-text'
     }`}>
                                                        {entry.entry_type === 'COMMISSION' ? 'Commission' : 'Cancellation fee'}
                                                    </span>
                                                </RecordCell>
                                                <RecordCell label="Order amount" className="py-3 tabular-nums">{formatPrice(entry.order_amount)}</RecordCell>
                                                <RecordCell label="Rate" className="py-3 tabular-nums">{entry.commission_rate}%</RecordCell>
                                                <RecordCell label="Platform fee" className="py-3 tabular-nums text-right font-bold text-ui-text">
                                                    {formatPrice(entry.commission_amount)}
                                                </RecordCell>
                                            </tr>
                                        ))}
                                        {ledgerEntries.length === 0 && (
                                            <tr role="row">
                                                <td role="cell" colSpan="6" className="record-table-empty py-12 text-center text-ui-muted">
                                                    {ledgerLoading ? <RowsSkeleton label="Loading transactions" rows={2} /> : 'No ledger transactions recorded yet.'}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                        <PaginationControls
                            page={ledgerPage}
                            totalPages={ledgerPagination.totalPages}
                            onPageChange={setLedgerPage}
                            isLoading={ledgerLoading}
                        />
                    </div>
                </div>
            )}

            {activeView === 'SETTINGS' && storeDetails && canSeeAdminStuff && (
                <div className="seller-settings space-y-4 lg:space-y-6">
                    <div role="group" aria-label="Store settings" className="grid grid-cols-[1fr_1.3fr_1fr_1.1fr] gap-1 text-sm max-[23rem]:text-[13px] sm:flex sm:flex-wrap">
                        {['Profile','Payments','Gallery','Support'].map(tab => (
                            <button type="button" key={tab} aria-pressed={settingsTab === tab} onClick={() => setSettingsTab(tab)}
                                className="min-h-11 rounded-full px-1 font-medium text-ui-muted aria-pressed:bg-ui-inset aria-pressed:text-ui-text sm:px-4">{tab}</button>
                        ))}
                    </div>
                    <div hidden={settingsTab !== 'Profile'}><CurrencySetting /></div>

                    <div hidden={settingsTab !== 'Profile'} className="seller-panel">
                        <h3 className="text-lg font-bold text-ui-text mb-1">Store profile</h3>
                        <p className="text-sm text-ui-muted mb-6">Update your store details, contact info, and picture.</p>

                        {/* Free Trial Banner Alert */}
                        {(() => {
                            if (!storeDetails.free_trial_start || !storeDetails.free_trial_end) return null;
                            const now = new Date();
                            const start = new Date(storeDetails.free_trial_start);
                            const end = new Date(storeDetails.free_trial_end);

                            if (now >= start && now <= end) {
                                return (
                                    <div className="mb-6 p-4 bg-ui-success-bg border border-ui-success-border rounded-2xl flex items-start gap-3 text-left">
                                        <span className="text-xl">🎁</span>
                                        <div>
                                            <h4 className="text-sm font-bold text-ui-success-text">Active Free Trial Program</h4>
                                            <p className="text-sm text-ui-muted mt-1 leading-relaxed">
                                                Congratulations! Your store is operating under the platform's promotional Free Trial. Platform commission cuts ({storeDetails.store_type === 'RESTAURANT' ? '7%' : '2%'}) are <strong>100% waived</strong> on all completed transactions until <strong>{end.toLocaleString()}</strong>.
                                            </p>
                                        </div>
                                    </div>
                                );
                            } else if (now < start) {
                                return (
                                    <div className="mb-6 p-4 bg-ui-info-bg border border-ui-info-border rounded-2xl flex items-start gap-3 text-left">
                                        <span className="text-xl">📅</span>
                                        <div>
                                            <h4 className="text-sm font-bold text-ui-info-text">Scheduled Free Trial Promotion</h4>
                                            <p className="text-sm text-ui-muted mt-1 leading-relaxed">
                                                Your store has been enrolled in the platform's promotional Free Trial. Commission-free selling starts on <strong>{start.toLocaleString()}</strong> and runs until <strong>{end.toLocaleString()}</strong>.
                                            </p>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        })()}

                        <form onSubmit={(e) => {
                            e.preventDefault();
                            setStoreSaveError(false);
                            const toastId = toast.loading('Saving store profile...');
                            const formData = new FormData(e.target);
                            formData.set('requires_table_for_dine_in', requiresTableForDineIn ? 'true' : 'false');

                            // Clean & format time values into structured string before patching
                            const openTimeFormatted = formatTime12h(e.target.opening_time.value);
                            const closeTimeFormatted = formatTime12h(e.target.closing_time.value);
                            formData.set('working_hours', `${openTimeFormatted} - ${closeTimeFormatted}`);

                            apiClient.patch(`/stores/${storeDetails.public_id ?? storeDetails.id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' }})
                                .then((res) => {
                                    toast.success('Store profile updated!', { id: toastId });
                                    if (res.data) {
                                        setStoreDetails(res.data);
                                        setEditLocation(res.data.location || '');
                                        setEditLatitude(res.data.latitude || '');
                                        setEditLongitude(res.data.longitude || '');
                                        setRequiresTableForDineIn(res.data.requires_table_for_dine_in !== false);
                                    }
                                    fetchDashboard();
                                })
                                .catch(error => {
                                    toast.dismiss(toastId);
                                    if (error.response?.data?.handle?.[0]) return toast.error(error.response.data.handle[0]);
                                    setStoreSaveError(true);
                                });
                        }} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="seller-field-name" className="text-sm text-ui-muted block mb-1">Store name</label>
                                    <input id="seller-field-name" type="text" name="name" defaultValue={storeDetails.name} required className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text" />
                                </div>
                                <div>
                                    <label htmlFor="seller-field-handle" className="text-sm text-ui-muted block mb-1">Store link</label>
                                        <div className="flex items-center rounded-xl bg-ui-panel px-3 text-sm focus-within:ring-1 focus-within:ring-ui-focus">
                                            <span className="text-ui-muted">chapuu.com/@</span>
                                            <input key={storeDetails.id + ':' + storeDetails.handle} id="seller-field-handle" name="handle"
                                                autoCapitalize="none" spellCheck={false} defaultValue={storeDetails.handle}
                                                maxLength={48} required pattern="[A-Za-z0-9]([A-Za-z0-9_\-]{0,46}[A-Za-z0-9])?"
                                                title="Use letters, numbers, hyphens or underscores. Start and end with a letter or number."
                                                className="min-w-0 flex-1 py-2 bg-transparent text-ui-text outline-none" />
                                        </div>
                                        <p className="mt-1 text-xs text-ui-muted">Previous links and printed QR codes will still work.</p>
                                    </div>
                                    <div>
                                        <label htmlFor="seller-field-contact_phone" className="text-sm text-ui-muted block mb-1">Contact phone</label>
                                    <input id="seller-field-contact_phone" type="text" name="contact_phone" defaultValue={storeDetails.contact_phone || ''} className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text" />
                                </div>
                                <div>
                                    <label htmlFor="seller-field-contact_email" className="text-sm text-ui-muted block mb-1">Contact email</label>
                                    <input id="seller-field-contact_email" type="email" name="contact_email" defaultValue={storeDetails.contact_email || ''} className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text" />
                                </div>
                                <div className="seller-settings-hours grid gap-3">
                                    <div>
                                        <label htmlFor="seller-field-opening_time" className="text-sm text-ui-muted block mb-1">Opens</label>
                                        <input id="seller-field-opening_time" type="time" name="opening_time" defaultValue={(() => {
                                            const parts = (storeDetails.working_hours || '08:00 AM - 10:00 PM').split(' - ');
                                            return parseTime12h(parts[0]) || '08:00';
                                        })()} required className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-sans cursor-pointer" />
                                    </div>
                                    <div>
                                        <label htmlFor="seller-field-closing_time" className="text-sm text-ui-muted block mb-1">Closes</label>
                                        <input id="seller-field-closing_time" type="time" name="closing_time" defaultValue={(() => {
                                            const parts = (storeDetails.working_hours || '08:00 AM - 10:00 PM').split(' - ');
                                            return parseTime12h(parts[1]) || '22:00';
                                        })()} required className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-sans cursor-pointer" />
                                    </div>
                                </div>
                                <div className="md:col-span-2">
                                    <div className="flex flex-wrap justify-between items-center gap-2 mb-1">
                                        <label htmlFor="seller-field-location" className="text-sm text-ui-muted block font-medium">
                                            {storeDetails.latitude && storeDetails.longitude ? (
                                                <span className="text-ui-success-text font-bold flex items-center gap-1.5">
                                                    <Shield size={14} /> Saved location
                                                </span>
                                            ) : (
                                                "Location"
                                            )}
                                        </label>
                                        {!(storeDetails.latitude && storeDetails.longitude) && (
                                            <button
                                                type="button"
                                                onClick={handleGetEditStoreLocation}
                                                className="text-sm text-ui-text font-bold hover:underline flex items-center gap-1.5"
                                            >
                                                <MapPin size={12} className="text-ui-text shrink-0" />
                                                <span>Get Location</span>
                                            </button>
                                        )}
                                    </div>
                                    <textarea
                                        id="seller-field-location"
                                        name="location"
                                        aria-describedby="seller-location-help"
                                        value={editLocation}
                                        onChange={(e) => setEditLocation(e.target.value)}
                                        required
                                        readOnly={true}
                                        className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-muted h-20 font-sans cursor-not-allowed select-none"
                                    />
                                    <div id="seller-location-help">
                                        {storeLocationError && <p role="alert" className="mt-2 text-sm text-ui-error-text">{storeLocationError}</p>}
                                        {!(storeDetails.latitude && storeDetails.longitude) && !storeLocationError && (
                                            <p className="mt-2 text-sm text-ui-muted">Use your device’s location while at the store.</p>
                                        )}
                                    </div>
                                    {storeDetails.latitude && storeDetails.longitude && (
                                        <div className="mt-2 p-3 bg-ui-success-bg border border-ui-success-border rounded-xl flex items-start gap-2.5 text-sm text-ui-success-text">
                                            <Shield className="text-ui-success-text shrink-0 mt-0.5" size={16} />
                                            <div>
                                                <div className="font-bold flex items-center gap-1.5">
                                                    Saved location
                                                </div>
                                                <p className="mt-1 text-ui-success-text leading-relaxed">
                                                    Under security policy, coordinates cannot be manually edited by sellers. If your store has relocated, please contact system administration for override verification.
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <input type="hidden" name="latitude" value={editLatitude} />
                                <input type="hidden" name="longitude" value={editLongitude} />
                                <div className="md:col-span-2">
                                    <label htmlFor="seller-field-directions" className="text-sm text-ui-muted block mb-1">Delivery Directions / Landmarks</label>
                                    <textarea id="seller-field-directions"
                                        name="directions"
                                        aria-describedby="seller-directions-help"
                                        defaultValue={storeDetails.directions || ''}
                                        placeholder="e.g. Opposite the main market, Green door, 2nd floor"
                                        className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text h-20 font-sans"
                                    />
                                    <p id="seller-directions-help" className="mt-1 text-sm text-ui-muted leading-normal">
                                        Include a landmark or directions to help customers and drivers find your store.
                                    </p>
                                </div>
                                <div className="md:col-span-2 bg-ui-panel  rounded-xl p-4 flex items-start gap-3">
                                    <input
                                        type="checkbox"
                                        id="requires_table_for_dine_in"
                                        checked={requiresTableForDineIn}
                                        onChange={(e) => setRequiresTableForDineIn(e.target.checked)}
                                        className="mt-1 w-4 h-4 rounded border-ui-border text-ui-text focus:ring-primary-500 bg-ui-panel cursor-pointer"
                                    />
                                    <div className="flex-1">
                                        <label htmlFor="requires_table_for_dine_in" className="text-sm font-semibold text-ui-text cursor-pointer block">
                                            Require Table Selection for Dine-In
                                        </label>
                                        <p className="text-sm text-ui-muted mt-1 leading-relaxed">
                                            When enabled, customers ordering for Dine-In must select a table number. When disabled, customers can check out without table numbers (Free Seating / Sit Anywhere).
                                        </p>
                                    </div>
                                </div>
                                <div className="md:col-span-2">
                                    <label htmlFor="seller-profile-picture" className="text-sm text-ui-muted block mb-1">Store Picture</label>
                                    {storeDetails.image_url && (
                                        <div className="mb-2 w-32 h-32 rounded-xl overflow-hidden ">
                                            <OptimizedImage src={storeDetails.image_url} alt="Store" className="w-full h-full object-cover" wrapperClassName="w-full h-full" eager />
                                        </div>
                                    )}
                                    <input id="seller-profile-picture" type="file" name="image" accept="image/*" className="w-full cursor-pointer rounded-xl px-3 py-2 text-sm" />
                                </div>
                            </div>
                            <div className="flex justify-end mt-4">
                                <button type="submit" className="bg-ui-primary hover:opacity-85 text-ui-on-primary font-bold px-6 py-2 rounded-xl text-sm">Save Profile</button>
                            </div>
                            {storeSaveError && <p role="alert" className="text-sm text-ui-error-text">Could not save store settings. Try again.</p>}
                        </form>
                    </div>

                    <div hidden={settingsTab !== 'Payments'} className="seller-panel">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h3 className="text-lg font-bold text-ui-text">Payment methods</h3>
                            <button
                                onClick={() => setEditingPaymentMethod({ global_payment_method: '', account_name: '', account_number: '', instructions: '', is_active: true })}
                                className="bg-ui-inset hover:opacity-85 text-ui-text p-2 rounded-xl transition-colors flex items-center justify-center gap-1 text-sm font-bold max-[24rem]:w-full"
                            >
                                <Plus size={16} /> Add method
                            </button>
                        </div>
                        <p className="text-sm text-ui-muted mb-6">Customers use these methods at checkout. Active payment numbers also appear on table reservations.</p>

                        {editingPaymentMethod && (() => {
                            const selectedTemplate = globalPaymentMethods.find(
                                g => g.id === Number(editingPaymentMethod.global_payment_method)
                            );
                            const requiresDetails = selectedTemplate ? selectedTemplate.requires_account_details : false;

                            return (
                                <form onSubmit={handleSavePaymentMethod} className="mb-6 space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="md:col-span-2">
                                            <label htmlFor="seller-payment-template" className="text-sm text-ui-muted block mb-1">Provider / Template <span className="text-ui-error-text">*</span></label>
                                            <div className="flex items-center gap-2">
                                            {selectedTemplate && <ProviderMark name={selectedTemplate.name} logo={selectedTemplate.logo_url || selectedTemplate.logo}/>}
                                            <select
                                                id="seller-payment-template"
                                                name="global_payment_method"
                                                value={editingPaymentMethod.global_payment_method || ''}
                                                onChange={(e) => setEditingPaymentMethod({
                                                    ...editingPaymentMethod,
                                                    global_payment_method: e.target.value,
                                                    account_name: '',
                                                    account_number: ''
                                                })}
                                                required
                                                className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text font-medium"
                                            >
                                                <option value="" disabled>-- Select Template --</option>
                                                {globalPaymentMethods.map(g => (
                                                    <option key={g.id} value={g.id}>{g.name}</option>
                                                ))}
                                            </select>
                                            </div>
                                        </div>

                                        {requiresDetails && (
                                            <>
                                                <div>
                                                    <label htmlFor="seller-field-account_name" className="text-sm text-ui-muted block mb-1">
                                                        Account Name <span className="text-ui-error-text">*</span>
                                                    </label>
                                                    <input id="seller-field-account_name"
                                                        type="text"
                                                        name="account_name"
                                                        value={editingPaymentMethod.account_name || ''}
                                                        onChange={(e) => setEditingPaymentMethod({ ...editingPaymentMethod, account_name: e.target.value })}
                                                        required
                                                        className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text"
                                                    />
                                                </div>
                                                <div>
                                                    <label htmlFor="seller-field-account_number" className="text-sm text-ui-muted block mb-1">
                                                        Account Number <span className="text-ui-error-text">*</span>
                                                    </label>
                                                    <input id="seller-field-account_number"
                                                        type="text"
                                                        name="account_number"
                                                        value={editingPaymentMethod.account_number || ''}
                                                        onChange={(e) => setEditingPaymentMethod({ ...editingPaymentMethod, account_number: e.target.value })}
                                                        required
                                                        className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text"
                                                    />
                                                </div>
                                            </>
                                        )}

                                        {!requiresDetails && editingPaymentMethod.global_payment_method && (
                                            <div className="md:col-span-2 bg-ui-inset  p-3 rounded-xl flex items-start gap-2.5">
                                                <CreditCard className="text-ui-text shrink-0 mt-0.5" size={16} />
                                                <div>
                                                    <h5 className="text-sm font-bold text-ui-text">No Account Details Required</h5>
                                                    <p className="text-sm text-ui-muted mt-0.5">This payment method (e.g., Cash or Direct Payment) does not require a digital account name or account number.</p>
                                                </div>
                                            </div>
                                        )}

                                        <div className="md:col-span-2">
                                            <label htmlFor="seller-field-instructions" className="text-sm text-ui-muted block mb-1">Instructions (Optional)</label>
                                            <textarea id="seller-field-instructions"
                                                name="instructions"
                                                value={editingPaymentMethod.instructions || ''}
                                                onChange={(e) => setEditingPaymentMethod({ ...editingPaymentMethod, instructions: e.target.value })}
                                                className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text h-16"
                                                placeholder="e.g. Pay to Account number or instructions for the customer"
                                            />
                                        </div>
                                        <div className="md:col-span-2 flex items-center gap-2">
                                            <input
                                                type="checkbox"
                                                name="is_active"
                                                id="pm_is_active"
                                                checked={!!editingPaymentMethod.is_active}
                                                onChange={(e) => setEditingPaymentMethod({ ...editingPaymentMethod, is_active: e.target.checked })}
                                                className="accent-primary-500 w-4 h-4 rounded"
                                            />
                                            <label htmlFor="pm_is_active" className="text-sm font-medium text-ui-text cursor-pointer">Actively Available</label>
                                        </div>
                                    </div>
                                    <div className="flex gap-2 justify-end pt-2">
                                        <button type="button" onClick={() => setEditingPaymentMethod(null)} className="px-4 py-2 hover:bg-ui-inset rounded-xl text-sm font-medium transition-colors text-ui-text">Cancel</button>
                                        <button type="submit" className="bg-ui-primary hover:opacity-85 text-ui-on-primary px-6 py-2 rounded-xl text-sm font-bold">Save Method</button>
                                    </div>
                                </form>
                            );
                        })()}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {(Array.isArray(storeDetails.payment_methods) ? storeDetails.payment_methods : []).map((pm, idx) => (
                                <div key={pm.id || idx} className="py-3 flex flex-col items-start group relative">
                                    <div className="flex items-start gap-3">
                                        <ProviderMark name={pm.provider} logo={pm.image_url || pm.image} />
                                        <div className="min-w-0 wrap-anywhere">
                                            <h4 className="font-semibold">{pm.provider}</h4>
                                            {pm.account_number && <p className="select-all tabular-nums">{pm.account_number}</p>}
                                            {pm.account_name && <p className="text-sm text-ui-muted">{pm.account_name}</p>}
                                        </div>
                                    </div>
                                    <div className="mt-2 flex w-full items-center justify-between">
                                        <span className={pm.is_active ? 'text-sm text-ui-success-text' : 'text-sm text-ui-muted'}>
                                            {pm.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                        <div className="flex gap-2">
                                            <button onClick={() => setEditingPaymentMethod({
                                                ...pm,
                                                global_payment_method: pm.global_payment_method || ''
                                            })} aria-label={"Edit "+pm.provider} className="grid size-11 place-items-center bg-ui-inset"><Edit2 size={16} /></button>
                                            <button onClick={() => handleDeletePaymentMethod(pm.id)} aria-label={"Delete "+pm.provider} className="grid size-11 place-items-center text-ui-error-text"><Trash2 size={16} /></button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                            {(!storeDetails.payment_methods || storeDetails.payment_methods.length === 0) && !editingPaymentMethod && (
                                <div className="text-center py-6 text-ui-muted bg-ui-panel rounded-xl ">No payment methods configured yet.</div>
                            )}
                        </div>
                    </div>

                    {/* Store gallery Management */}
                    <div hidden={settingsTab !== 'Gallery'} className="seller-panel">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                            <h3 className="text-lg font-bold text-ui-text flex items-center gap-2">
                                <Image className="text-ui-text" size={20} /> Store gallery
                                <span className="text-sm text-ui-muted font-normal">({(storeDetails.gallery_images || []).length}/10 images)</span>
                            </h3>
                        </div>
                        <p className="text-sm text-ui-muted mb-6">Upload beautiful pictures of your restaurant, kitchen, table settings, or key dishes to display on your store profile for customers.</p>

                        {/* Upload Form */}
                        {(storeDetails.gallery_images || []).length < 10 ? (
                            <form onSubmit={handleUploadGalleryImage} className="mb-6 space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                                    <div className="md:col-span-2">
                                        <label htmlFor="seller-gallery-photo" className="text-sm text-ui-muted block mb-1">Upload Photo (Max 10MB)</label>
                                        <input id="seller-gallery-photo" type="file" name="image" accept="image/*" required className="w-full cursor-pointer rounded-xl px-3 py-2 text-sm" />
                                    </div>
                                    <div>
                                        <label htmlFor="seller-field-caption" className="text-sm text-ui-muted block mb-1">Caption / Description (Optional)</label>
                                        <input id="seller-field-caption" type="text" name="caption" placeholder="e.g. Dining Area Cozy Ambiance" className="w-full bg-ui-panel  rounded-xl px-3 py-2 text-sm focus:border-ui-focus outline-none text-ui-text placeholder-ui-muted" />
                                    </div>
                                </div>
                                <div className="flex justify-end pt-2">
                                    <button type="submit" className="bg-ui-primary hover:opacity-85 text-ui-on-primary px-6 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 max-sm:w-full">
                                        <Upload size={16} /> Upload to Gallery
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="mb-6 p-4 rounded-xl bg-ui-warning-bg border border-ui-warning-border text-ui-warning-text text-sm font-medium flex items-center gap-2">
                                <AlertTriangle size={18} />
                                Gallery Limit Reached (10/10 images). Delete one or more existing photos to upload new ones.
                            </div>
                        )}

                        {/* Gallery Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                            {(storeDetails.gallery_images || []).map((img) => (
                                <div key={img.id} className="bg-ui-panel  rounded-2xl overflow-hidden group relative flex flex-col aspect-square">
                                    <div className="w-full h-full relative overflow-hidden flex-grow">
                                        <OptimizedImage
                                            src={img.image_url || img.image}
                                            alt={img.caption || 'Gallery Image'}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                            wrapperClassName="w-full h-full"
                                            eager
                                        />
                                        <div className="absolute inset-0 seller-image-scrim flex flex-col justify-end p-2 pointer-events-none">
                                            {img.caption && <p className="seller-image-caption text-sm font-semibold leading-tight line-clamp-2">{img.caption}</p>}
                                        </div>
                                    </div>
                                    <div className="absolute right-2 top-2">
                                        <button
                                            onClick={() => handleDeleteGalleryImage(img.id)}
                                            aria-label="Delete image" className="p-1.5 bg-ui-error-bg text-ui-error-text rounded-xl hover:bg-ui-error-bg hover:scale-105 transition-all "
                                            title="Delete Image"
                                        >
                                            <Trash2 size={12} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {(storeDetails.gallery_images || []).length === 0 && (
                                <div className="col-span-full text-center py-8 text-ui-muted bg-ui-panel rounded-xl ">
                                    No gallery images uploaded yet.
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Support and safety */}
                    <div hidden={settingsTab !== 'Support'} className="seller-panel space-y-4 text-left">
                        <h3 className="text-lg font-semibold text-ui-text">Support and safety</h3>
                        <p className="seller-alert max-w-2xl text-sm leading-relaxed" data-tone="warning">
                            {supportConfig.policy_warning || "Violation of the system's policy (such as consecutive delivery locking or fraud) can get your store taken down permanently."}
                        </p>

                        <div className="pt-4">
                            <h4 className="text-sm font-semibold uppercase text-ui-muted tracking-wider mb-3 tabular-nums">Contact support</h4>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <a href={`tel:${supportConfig.seller_support_phone || '+255 700 000 111'}`} className="flex flex-col rounded-xl bg-ui-inset p-3 transition-colors hover:bg-ui-canvas">
                                    <span className="text-sm font-semibold uppercase text-ui-muted tracking-widest mb-1 group-hover:text-ui-text">Call Support</span>
                                    <span className="text-sm font-bold text-ui-text tabular-nums">{supportConfig.seller_support_phone || '+255 700 000 111'}</span>
                                </a>
                                <a href={`mailto:${supportConfig.seller_support_email || 'vendor-support@chapuu.co.tz'}`} className="bg-ui-panel hover:bg-ui-panel  rounded-xl p-3 flex flex-col transition-all group">
                                    <span className="text-sm font-semibold uppercase text-ui-muted tracking-widest mb-1 group-hover:text-ui-text">Email Support</span>
                                    <span className="text-sm font-bold text-ui-text tabular-nums break-all">{supportConfig.seller_support_email || 'vendor-support@chapuu.co.tz'}</span>
                                </a>
                                <a href={`sms:${supportConfig.seller_support_sms || '+255 700 000 111'}`} className="bg-ui-panel hover:bg-ui-panel  rounded-xl p-3 flex flex-col transition-all group">
                                    <span className="text-sm font-semibold uppercase text-ui-muted tracking-widest mb-1 group-hover:text-ui-text">Priority SMS</span>
                                    <span className="text-sm font-bold text-ui-text tabular-nums">{supportConfig.seller_support_sms || '+255 700 000 111'}</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Other views omitted for brevity, adding back QR and NOTICES */}
            {activeView === 'TEAM' && (userRole === 'SELLER' || userRole === 'ADMIN' || userRole === 'SUPERUSER') && (
                <section aria-label="Staff" className="team-roster @container">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-ui-muted">{staffState === 'ready' ? staffList.filter(person => person.is_active).length + ' active · ' + staffList.length + ' total' : staffState === 'loading' ? 'Loading team…' : 'Could not load staff'}</p>
                        {staffState === 'error' && <button onClick={fetchStaff}>Retry</button>}
                        <button onClick={() => setShowHireModal(true)} className="flex min-h-11 items-center gap-2 rounded-full bg-ui-primary px-4 text-sm font-semibold text-ui-on-primary">
                            <UserPlus size={17} /> Add staff
                        </button>
                    </div>
                    <div className="grid grid-cols-1 gap-x-5 gap-y-3 @[30rem]:grid-cols-2 @[48rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                        {staffState === 'loading' && !staffList.length && <div className="col-span-full"><RowsSkeleton cards label="Loading team" /></div>}
                        {staffList.map(staff => (
                            <article key={staff.id} className="team-member col-span-full grid grid-cols-subgrid items-center gap-y-3 rounded-2xl bg-ui-panel p-4 text-sm">
                                <div className="team-identity flex min-w-0 items-center gap-3">
                                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ui-inset font-semibold" aria-hidden="true">
                                        {(staff.first_name?.[0] || staff.username?.[0])?.toUpperCase()}{staff.last_name?.[0]?.toUpperCase()}
                                    </span>
                                    <div className="min-w-0 wrap-anywhere">
                                        <h3 className="font-semibold">{[staff.first_name,staff.last_name].filter(Boolean).join(' ') || staff.username}</h3>
                                        <p className="text-ui-muted">@{staff.username}{staff.store_name && (
                                            <span className={userRole === 'SELLER' && staff.store_name === storeDetails?.name ? 'max-lg:sr-only' : undefined}>
                                                {' · '}<StoreName business={staff.store_is_business}>{staff.store_name}</StoreName>
                                            </span>
                                        )}</p>
                                    </div>
                                </div>
                                <div className="team-details grid min-w-0 grid-cols-[5.25rem_minmax(0,5rem)] items-center gap-x-10 gap-y-1">
                                    <span>{{CHEF:'Chef',ACCOUNTANT:'Accountant',DELIVERY:'Delivery'}[staff.role] || staff.role}</span>
                                    <span className={'team-status justify-self-center ' + (staff.is_active ? 'text-ui-success-text max-lg:bg-ui-success-bg' : 'text-ui-error-text max-lg:bg-ui-error-bg')}>
                                        {staff.is_active ? 'Active' : 'Inactive'}
                                    </span>
                                    {staff.phone_number && <a href={'tel:' + staff.phone_number} className="col-span-full flex min-w-0 items-center gap-1.5 text-ui-muted"><Phone size={14}/>{staff.phone_number}</a>}
                                </div>
                                <div className="team-actions flex flex-wrap items-center gap-2">
                                    <button onClick={() => setTeamAction({ staff, action: 'reset_password' })} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ui-inset px-3 font-medium">
                                        <Key size={15} aria-hidden="true" className="max-[23rem]:hidden" /> Reset password
                                    </button>
                                    <button onClick={() => setTeamAction({ staff, action: staff.is_active ? 'deactivate' : 'reactivate' })}
                                        className={'min-h-11 rounded-full px-2 font-medium ' + (staff.is_active ? 'text-ui-error-text' : 'text-ui-success-text')}>
                                        {staff.is_active ? 'Deactivate' : 'Reactivate'}
                                    </button>
                                </div>
                            </article>
                        ))}
                        {staffState === 'ready' && !staffList.length && <p className="col-span-full py-8 text-center text-ui-muted">Add a chef, cashier or driver to get started.</p>}
                    </div>
                </section>
            )}

            {teamAction && (
                <SellerDialog titleId="team-action" onDismiss={() => !teamBusy && setTeamAction(null)} dismissOnBackdrop>
                    <form onSubmit={handleTeamAction} className="seller-dialog-content space-y-4">
                        <h2 id="team-action" className="text-xl font-semibold">
                            {teamAction.action === 'reset_password' ? 'Reset password' : teamAction.action === 'deactivate' ? 'Deactivate staff' : 'Reactivate staff'}
                        </h2>
                        <p className="wrap-anywhere text-ui-muted">@{teamAction.staff.username} · <StoreName business={teamAction.staff.store_is_business}>{teamAction.staff.store_name}</StoreName></p>
                        {teamAction.action === 'reset_password' ?
                            <label className="block text-sm">New password
                                <input required autoComplete="new-password" minLength={8} type="password" name="password" placeholder="At least 8 characters" className="mt-2 block w-full rounded-xl bg-ui-inset p-3"/>
                            </label> :
                            <p>{teamAction.action === 'deactivate' ? 'This person will lose access to their staff account.' : 'This person will regain access to their previous role.'}</p>}
                        <div className="flex justify-end gap-3">
                            <button type="button" disabled={teamBusy} onClick={() => setTeamAction(null)} className="min-h-11 px-3">Cancel</button>
                            <button disabled={teamBusy} className="min-h-11 rounded-full bg-ui-primary px-5 font-semibold text-ui-on-primary">Confirm</button>
                        </div>
                    </form>
                </SellerDialog>
            )}
            {/* Hire Staff Modal */}
            <AnimatePresence>
                {showHireModal && (
                    <SellerDialog titleId="seller-dialog-hire" onDismiss={() => setShowHireModal(false)} dismissOnBackdrop>
                        <Motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="seller-dialog-content">
                            <h2 id="seller-dialog-hire" className="text-2xl font-semibold text-ui-text mb-2">Add staff</h2>
                            <p className="text-sm text-ui-muted mb-6">New team members will work at <StoreName business={storeDetails?.is_business}>{storeDetails?.name}</StoreName>.</p>

                            <form onSubmit={handleHire} className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                                    <div>
                                        <label htmlFor="seller-field-first-name" className="text-sm font-medium text-ui-muted mb-1 block">First Name</label>
                                        <input id="seller-field-first-name" required type="text" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none" value={hireForm.first_name} onChange={e => setHireForm({...hireForm, first_name: e.target.value})} />
                                    </div>
                                    <div>
                                        <label htmlFor="seller-field-last-name" className="text-sm font-medium text-ui-muted mb-1 block">Last Name</label>
                                        <input id="seller-field-last-name" required type="text" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none" value={hireForm.last_name} onChange={e => setHireForm({...hireForm, last_name: e.target.value})} />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
                                    <div>
                                        <label htmlFor="seller-field-email-address" className="text-sm font-medium text-ui-muted mb-1 block">Email Address</label>
                                        <input id="seller-field-email-address" required type="email" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none" value={hireForm.email} onChange={e => setHireForm({...hireForm, email: e.target.value})} />
                                    </div>
                                    <div>
                                        <label htmlFor="seller-field-phone-number" className="text-sm font-medium text-ui-muted mb-1 block">Phone Number</label>
                                        <input id="seller-field-phone-number" required type="text" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none" value={hireForm.phone_number} onChange={e => setHireForm({...hireForm, phone_number: e.target.value})} />
                                    </div>
                                </div>
                                <div>
                                    <label htmlFor="seller-field-username" className="text-sm font-medium text-ui-muted mb-1 block">Username</label>
                                    <input id="seller-field-username" required type="text" placeholder="e.g. juma_chef" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none" value={hireForm.username} onChange={e => setHireForm({...hireForm, username: e.target.value})} />
                                </div>
                                <div>
                                    <label htmlFor="seller-field-initial-password" className="text-sm font-medium text-ui-muted mb-1 block">Initial Password</label>
                                    <input id="seller-field-initial-password" autoComplete="new-password" minLength={8} required type="password" placeholder="Min 8 characters" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none" value={hireForm.password} onChange={e => setHireForm({...hireForm, password: e.target.value})} />
                                </div>
                                <div>
                                    <label htmlFor="seller-field-operational-role" className="text-sm font-medium text-ui-muted mb-1 block">Operational Role</label>
                                    <select id="seller-field-operational-role" className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-sm focus:border-ui-focus outline-none text-ui-text" value={hireForm.role} onChange={e => setHireForm({...hireForm, role: e.target.value})}>
                                        <option value="CHEF">Kitchen / chef</option>
                                        <option value="ACCOUNTANT">Cashier / accountant</option>
                                        <option value="DELIVERY">Delivery driver</option>
                                    </select>
                                </div>
                                <div className="pt-4 flex gap-3">
                                    <button type="button" onClick={() => setShowHireModal(false)} className="flex-1 bg-ui-inset hover:bg-ui-inset text-ui-text font-bold py-3 rounded-full transition-all">Cancel</button>
                                    <button type="submit" disabled={teamBusy} className="flex-[2] bg-ui-primary hover:opacity-85 text-ui-on-primary font-bold py-3 rounded-full transition-all">Add to Team</button>
                                </div>
                            </form>
                        </Motion.div>
                    </SellerDialog>
                )}
            </AnimatePresence>

            {activeView === 'NOTICES' && (
                <section aria-label="Staff notices" className="grid gap-3">
                    {notices.map(n => (
                        <article key={n.id} className="min-w-0 rounded-2xl bg-ui-panel px-4 pt-4 pb-2 sm:px-5">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ui-muted">
                                {!n.is_read && <span className="inline-flex items-center gap-2 font-semibold text-ui-info-text"><span className="size-2 rounded-full bg-current"/>Unread</span>}
                                <time dateTime={n.created_at}>{new Date(n.created_at).toLocaleString('en-GB', {dateStyle:'medium',timeStyle:'short'})}</time>
                            </div>
                            <h3 className="mt-2 font-semibold wrap-anywhere">{n.title}</h3>
                            <p className="mt-1 max-w-prose whitespace-pre-wrap wrap-anywhere text-ui-muted">{n.message}</p>
                            <div className="mt-3 flex flex-wrap justify-between gap-x-5 border-t border-ui-border pt-1 text-sm font-medium sm:justify-start">
                                {!n.is_read && <button onClick={() => handleMarkAsRead(n.id)} className="flex min-h-11 items-center gap-2"><CheckCircle2 size={16}/>Mark as read</button>}
                                <button onClick={() => handleDeleteNotice(n.id)} className="flex min-h-11 items-center gap-2 text-ui-error-text"><Trash2 size={16}/>Delete</button>
                            </div>
                        </article>
                    ))}
                    {noticeState === 'loading' && <RowsSkeleton label="Loading notices" cards rows={2} />}
                    {noticeState === 'error' && <button type="button" className="seller-secondary" onClick={() => setNoticeRefresh(n => n + 1)}>Retry notices</button>}
                    {noticeState === 'ready' && !notices.length && <p className="py-8 text-center text-ui-muted">No notices yet</p>}
                </section>
            )}

            {activeView === 'QR' && storeDetails && canSeeAdminStuff && (
                <div className="seller-panel mx-auto flex max-w-xl flex-col items-center">
                    <h2 className="text-2xl font-bold text-ui-text mb-6">Store QR Code</h2>
                    <div className="seller-qr">
                        <QRCodeSVG value={storeUrl} size={256} />
                    </div>
                    <p className="text-ui-muted text-center mb-6">Print this and place it on tables or counters so customers can easily access your digital menu.</p>
                    <a href={storeUrl} target="_blank" rel="noreferrer" className="text-ui-text font-bold hover:underline break-all text-center">{storeUrl}</a>
                </div>
            )}

            {/* MODALS */}
            {/* POS MODAL */}
            {showPOSModal && (
                <SellerDialog titleId="seller-dialog-pos" onDismiss={() => setShowPOSModal(false)} wide>
                    <Motion.div
                        initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                        className="seller-dialog-pos"
                    >
                        {/* Unified Top Header Bar */}
                        <div className="p-5 border-b border-ui-border flex justify-between items-center bg-ui-panel shrink-0">
                            <div>
                                <h3 id="seller-dialog-pos" className="text-lg md:text-xl font-semibold text-ui-text uppercase tracking-tight flex items-center gap-2">
                                    <ListOrdered size={20} className="text-ui-text" /> Point of Sale
                                </h3>
                                <p className="text-xs text-ui-muted font-bold uppercase tracking-widest mt-0.5">Terminal Checkout Operator</p>
                            </div>
                            <button aria-label="Close dialog" onClick={() => setShowPOSModal(false)} className="p-2 text-ui-muted hover:text-ui-text rounded-xl bg-ui-inset hover:bg-ui-inset transition-all cursor-pointer"><X size={20} /></button>
                        </div>

                        {/* Mobile Tab Switcher */}
                        <div className="flex sm:hidden border-b border-ui-border bg-ui-panel p-2 gap-2 shrink-0">
                            <button
                                onClick={() => setPosActiveTab('products')}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                                    posActiveTab === 'products'
                                    ? 'bg-ui-primary text-ui-on-primary'
                                    : 'bg-ui-inset text-ui-muted hover:text-ui-text hover:bg-ui-inset'
 }`}
                            >
                                <ShoppingBag size={14} /> Products
                            </button>
                            <button
                                onClick={() => setPosActiveTab('cart')}
                                className={`flex-1 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 relative cursor-pointer ${
                                    posActiveTab === 'cart'
                                    ? 'bg-ui-primary text-ui-on-primary'
                                    : 'bg-ui-inset text-ui-muted hover:text-ui-text hover:bg-ui-inset'
 }`}
                            >
                                <ShoppingCart size={14} /> Cart
                                {posCart.length > 0 && (
                                    <span className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${
                                    posActiveTab === 'cart' ? 'bg-ui-panel text-ui-text' : 'bg-ui-primary text-ui-on-primary'
 }`}>
                                        {posCart.reduce((sum, item) => sum + item.quantity, 0)}
                                    </span>
                                )}
                            </button>
                        </div>

                        {/* Columns Container */}
                        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
                            {/* Product Picker Column */}
                            <div className={`flex-1 flex flex-col h-full overflow-hidden border-r border-ui-border bg-ui-panel ${posActiveTab === 'products' ? 'flex' : 'hidden sm:flex'}`}>
                                <div className="flex-1 overflow-y-auto p-4 md:p-6 grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 custom-scrollbar">
                                    {posProducts.map(product => (
                                        <button
                                            key={product.id}
                                            onClick={() => addToPosCart(product)}
                                            className="bg-ui-panel border border-ui-border rounded-2xl p-3 md:p-4 text-left hover:border-ui-border transition-all group flex flex-col h-full cursor-pointer"
                                        >
                                            <div className="w-full aspect-square rounded-xl bg-ui-panel mb-3 overflow-hidden border border-ui-border">
                                                {product.image ? (
                                                    <OptimizedImage src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" wrapperClassName="w-full h-full" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-slate-800"><ShoppingBag size={32} /></div>
                                                )}
                                            </div>
                                            <h4 className="font-bold text-ui-text text-sm md:text-base line-clamp-1 group-hover:text-ui-text transition-colors">{product.name}</h4>
                                            <div className="mt-auto pt-2 flex justify-between items-center">
                                                <span className="text-ui-text font-semibold text-sm md:text-base">{formatPrice(product.price)}</span>
                                                <div className="w-8 h-8 rounded-full bg-ui-inset text-ui-text flex items-center justify-center group-hover:bg-ui-primary group-hover:text-ui-on-primary transition-all">
                                                    <Plus size={16} />
                                                </div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Cart Summary Column */}
                            <div className={`w-full sm:w-80 md:w-96 bg-ui-panel flex flex-col h-full border-t sm:border-t-0 sm:border-l border-ui-border ${posActiveTab === 'cart' ? 'flex' : 'hidden sm:flex'}`}>
                                <div className="p-4 border-b border-ui-border flex items-center justify-between bg-ui-panel shrink-0">
                                    <h4 className="font-semibold text-ui-muted uppercase tracking-widest text-xs">Current Order</h4>
                                    <button onClick={() => setPosCart([])} className="text-xs font-semibold text-ui-error-text hover:text-ui-error-text uppercase tracking-widest cursor-pointer">Clear All</button>
                                </div>

                                <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 custom-scrollbar">
                                    {posCart.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full opacity-20 py-10">
                                            <ShoppingCart size={48} className="mb-4" />
                                            <p className="font-bold uppercase tracking-widest text-xs">Cart is empty</p>
                                        </div>
                                    ) : (
                                        posCart.map(item => (
                                            <div key={item.id} className="flex gap-4 items-center bg-ui-panel p-3 rounded-2xl border border-ui-border">
                                                <div className="flex-1">
                                                    <h5 className="text-sm font-bold text-ui-text line-clamp-1">{item.name}</h5>
                                                    <p className="text-xs text-ui-text font-semibold mt-1">{formatPrice(item.price * item.quantity)}</p>
                                                </div>
                                                <div className="flex items-center gap-2 bg-ui-panel rounded-xl p-1 border border-ui-border">
                                                    <button onClick={() => updatePosQty(item.id, -1)} className="p-1 hover:text-ui-text text-ui-muted transition-colors cursor-pointer"><X size={14} /></button>
                                                    <span className="w-6 text-center text-sm font-semibold text-ui-text">{item.quantity}</span>
                                                    <button onClick={() => updatePosQty(item.id, 1)} className="p-1 hover:text-ui-text text-ui-muted transition-colors cursor-pointer"><Plus size={14} /></button>
                                                </div>
                                                <button onClick={() => removeFromPosCart(item.id)} className="text-ui-error-text hover:text-ui-error-text p-1 cursor-pointer"><Trash2 size={16} /></button>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="p-5 bg-ui-panel border-t border-ui-border space-y-4 shrink-0">
                                    <div>
                                        <label htmlFor="seller-field-customer-name" className="text-xs font-semibold text-ui-muted uppercase tracking-widest mb-1.5 block">Customer Name</label>
                                        <input id="seller-field-customer-name"
                                            type="text"
                                            placeholder="e.g. John Doe"
                                            value={posCustomerName}
                                            onChange={e => setPosCustomerName(e.target.value)}
                                            className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-ui-text text-sm focus:border-ui-focus outline-none transition-all font-medium"
                                        />
                                    </div>

                                    <label className="flex items-center gap-3 cursor-pointer group">
                                        <input type="checkbox" className="peer order-first size-4" checked={posSkipKitchen} onChange={e => setPosSkipKitchen(e.target.checked)} />
                                        <span className="text-xs font-bold text-ui-muted group-hover:text-ui-text transition-colors">Skip Kitchen Queue</span>
                                    </label>

                                    <div className="pt-2 space-y-3">
                                        <div className="flex justify-between items-end mb-2">
                                            <span className="text-xs font-bold text-ui-muted uppercase tracking-widest">Total Amount</span>
                                            <span className="text-xl md:text-2xl font-semibold text-ui-text tracking-tight">
                                                {formatPrice(posCart.reduce((sum, i) => sum + (i.price * i.quantity), 0))}
                                            </span>
                                        </div>
                                        <div className="flex gap-3">
                                            <button
                                                onClick={() => setShowPOSModal(false)}
                                                className="flex-1 py-3.5 rounded-2xl bg-ui-inset text-ui-text font-bold text-sm hover:bg-ui-inset transition-all border border-ui-border cursor-pointer"
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                disabled={posCart.length === 0}
                                                onClick={handlePOSCheckout}
                                                className="flex-[2] py-3.5 rounded-2xl bg-ui-primary text-ui-on-primary font-semibold text-sm hover:opacity-85 transition-all disabled:opacity-50 disabled:shadow-none cursor-pointer"
                                            >
                                                PLACE ORDER
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </Motion.div>
                </SellerDialog>
            )}

            {verifyModal.open && (
                <SellerDialog titleId="seller-dialog-verify" onDismiss={() => setVerifyModal({ open: false, order: null, fee: '' })}>
                    <div className="seller-dialog-content">
                        <h3 id="seller-dialog-verify" className="text-xl font-bold text-ui-text mb-4">Verify Payment: {verifyModal.order.code ?? verifyModal.order.id}</h3>
                        <div className="mb-4 text-ui-muted">
                            <strong className="text-ui-text">{formatPriceStatic(verifyModal.order.total_amount)}</strong>
                            <span className="ml-2 capitalize">{verifyModal.order.fulfillment_mode?.toLowerCase().replaceAll('_', ' ')}</span>
                        </div>

                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <OrderPrintCustomer order={verifyModal.order} />
                            <button type="button" onClick={() => handlePrintOrder(verifyModal.order)} className="seller-secondary">
                                <Printer size={16} aria-hidden="true" /> Print slip
                            </button>
                        </div>

                        {verifyModal.order.payment_message && (
                            <div className="mb-4">
                                <p className="text-xs font-bold text-ui-muted uppercase mb-1">Payment reference</p>
                                <p className="text-ui-text text-sm whitespace-pre-wrap break-words">{verifyModal.order.payment_message}</p>
                            </div>
                        )}
                        {verifyModal.order.payment_receipt && (
                            <PaymentReceiptPreview key={verifyModal.order.id} orderId={verifyModal.order.public_id ?? verifyModal.order.id} />
                        )}
                        {/* Order items summary */}
                        <div className="mb-4">
                            <p className="text-xs font-bold text-ui-muted uppercase mb-2">Items Ordered</p>
                            {verifyModal.order.items?.map(item => (
                                <div key={item.id} className="flex flex-wrap justify-between gap-x-3 text-sm text-ui-muted py-1">
                                    <div className="min-w-0">
                                        <span>{item.quantity} × {orderItemName(item)}</span>
                                        <OrderOptions summary={item.option_summary} />
                                    </div>
                                    <span className="text-ui-text font-bold">{formatPriceStatic((orderItemPrice(item) ?? 0) * item.quantity)}</span>
                                </div>
                            ))}
                            {verifyModal.order.pos_custom_items?.map((item, idx) => (
                                <div key={`custom-${idx}`} className="flex justify-between text-sm text-ui-warning-text py-1">
                                    <span>{item.quantity}x {item.name} <span className="text-xs uppercase tracking-wider text-ui-warning-text">(POS)</span></span>
                                    <span className="text-ui-text font-bold">{formatPriceStatic(item.price * item.quantity)}</span>
                                </div>
                            ))}
                        </div>
                        {verifyModal.order.fulfillment_mode === 'DELIVERY' && (
                            <div className="mb-6">
                                <label htmlFor="seller-verify-delivery-fee" className="block text-sm font-bold text-ui-muted mb-2">Assign Delivery Fee (If Applicable)</label>
                                <input id="seller-verify-delivery-fee"
                                    type="number" step="0.01" min="0"
                                    value={verifyModal.fee}
                                    onChange={e => setVerifyModal({...verifyModal, fee: e.target.value})}
                                    placeholder="e.g. 5.00"
                                    className="w-full bg-ui-panel border border-ui-border rounded-lg px-4 py-3 text-ui-text focus:outline-none focus:border-ui-focus"
                                />
                                <p className="text-xs text-ui-muted mt-2">This will be added to the customer's total.</p>
                            </div>
                        )}
                        <div className="flex gap-4">
                            <button onClick={() => setVerifyModal({open: false, order: null, fee: ''})} className="flex-1 py-3 rounded-full bg-ui-inset text-ui-text font-bold hover:bg-ui-inset">Cancel</button>
                            <button
                                onClick={() => {
                                    const payload = {};
                                    if (verifyModal.fee) payload.delivery_fee = verifyModal.fee;
                                    advanceOrderState(verifyModal.order.id, 'PAID', payload);
                                }}
                                className="flex-1 py-3 rounded-full bg-ui-primary text-ui-on-primary hover:opacity-85"
                            >
                                Confirm Paid
                            </button>
                        </div>
                    </div>
                </SellerDialog>
            )}

            {/* Handoff Verification PIN Entry Modal */}
            <AnimatePresence>
                {handoffPinModal.open && (() => {
                    const currentOrder = ordersArray.find(o => o.id === handoffPinModal.orderId);
                    const isLocked = currentOrder?.is_locked;
                    return (
                        <SellerDialog titleId="seller-dialog-handoff" onDismiss={() => setHandoffPinModal({ open: false, orderId: null, pin: '', loading: false })}>
                            <Motion.div
                                initial={{ scale: 0.95, y: 20 }}
                                animate={{ scale: 1, y: 0 }}
                                exit={{ scale: 0.95, y: 20 }}
                                className="seller-dialog-content"
                            >
                                <button
                                    aria-label="Close dialog" onClick={() => setHandoffPinModal({ open: false, orderId: null, pin: '', loading: false })}
                                    className="absolute top-4 right-4 p-1.5 bg-ui-inset hover:bg-ui-inset rounded-lg text-ui-muted hover:text-ui-text transition-colors"
                                >
                                    <X size={18} />
                                </button>

                                <h3 id="seller-dialog-handoff" className="text-xl font-bold text-ui-text mb-2 text-center flex items-center justify-center gap-2">
                                    {isLocked ? (
                                        <>
                                            <AlertTriangle className="text-ui-error-text shrink-0" size={22} />
                                            <span className="text-ui-error-text">Order Locked</span>
                                        </>
                                    ) : (
                                        "Fulfillment Handoff"
                                    )}
                                </h3>

                                {isLocked ? (
                                    <div className="space-y-4 text-center mt-4">
                                        <div className="bg-ui-error-bg border border-ui-error-border p-4 rounded-2xl text-left">
                                            <p className="text-xs text-ui-error-text font-bold mb-2 flex items-center gap-1.5">
                                                <AlertTriangle size={12} />
                                                SAFETY POLICY WARNING
                                            </p>
                                            <p className="text-xs text-ui-muted leading-relaxed font-medium">
                                                Order is locked due to too many failed attempts (5/5).
                                                {supportConfig.policy_warning}
                                            </p>
                                        </div>

                                        <button
                                            onClick={handleStaffManualVerify}
                                            disabled={handoffPinModal.loading}
                                            className="w-full bg-ui-error-bg hover:bg-ui-error-bg disabled:opacity-50 text-ui-text font-bold py-3 rounded-xl transition-all text-sm uppercase tracking-wider font-sans"
                                        >
                                            {handoffPinModal.loading ? 'Overriding...' : 'Force Manual Override'}
                                        </button>

                                        <a
                                            href={`sms:${supportConfig.seller_support_sms || '+255 700 000 111'}?body=Chapuu%20Security%3A%20Order%20${currentOrder?.code ?? handoffPinModal.orderId}%20at%20${storeDetails?.name || 'Store'}%20has%20been%20locked.%20Please%20verify%20for%20manual%20override.`}
                                            className="w-full bg-ui-inset hover:bg-ui-inset text-ui-text font-bold py-3 rounded-xl transition-all text-sm uppercase tracking-wider block text-center border border-ui-border font-sans mt-2"
                                        >
                                            Report Lock via SMS
                                        </a>
                                    </div>
                                ) : (
                                    <>
                                        <p className="text-xs text-ui-muted text-center mb-6">
                                            Enter the 6-digit confirmation code provided by the customer for Order {currentOrder?.code ?? handoffPinModal.orderId}.
                                        </p>

                                        <div className="flex justify-center mb-6">
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                autoComplete="one-time-code"
                                                aria-label="Six-digit handoff PIN"
                                                maxLength="6"
                                                value={handoffPinModal.pin}
                                                onChange={(e) => {
                                                    const val = e.target.value.replace(/\D/g, '');
                                                    setHandoffPinModal(prev => ({ ...prev, pin: val, error: '' }));
                                                }}
                                                placeholder="000000"
                                                className="bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-center text-3xl font-semibold font-mono tracking-widest text-ui-text focus:outline-none focus:border-ui-focus w-48 transition-all"
                                                autoFocus
                                            />
                                        </div>

                                        {handoffPinModal.error && <p role="alert" className="mb-4 text-sm text-ui-error-text">{handoffPinModal.error}</p>}
                                        <button
                                            onClick={handleConfirmHandoffPin}
                                            disabled={handoffPinModal.loading || handoffPinModal.pin.length !== 6}
                                            className="w-full bg-ui-primary hover:opacity-85 disabled:opacity-50 text-ui-on-primary font-bold py-3 rounded-xl transition-all"
                                        >
                                            {handoffPinModal.loading ? 'Verifying...' : 'Verify & Complete'}
                                        </button>
                                    </>
                                )}
                            </Motion.div>
                        </SellerDialog>
                    );
                })()}
            </AnimatePresence>

            {/* Update Delivery Fee Modal */}
            <AnimatePresence>
                {updateFeeModal.open && updateFeeModal.order && (
                    <SellerDialog titleId="seller-dialog-delivery-fee" onDismiss={() => setUpdateFeeModal({ open: false, order: null, fee: '' })}>
                        <Motion.div
                            initial={{ scale: 0.95, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 20 }}
                            className="seller-dialog-content"
                        >
                            <button
                                aria-label="Close dialog" onClick={() => setUpdateFeeModal({ open: false, order: null, fee: '' })}
                                className="absolute top-4 right-4 p-1.5 bg-ui-inset hover:bg-ui-inset rounded-lg text-ui-muted hover:text-ui-text transition-colors"
                            >
                                <X size={18} />
                            </button>

                            <h3 id="seller-dialog-delivery-fee" className="text-xl font-bold text-ui-text mb-2 text-center">
                                Edit Delivery Fee
                            </h3>
                            <p className="text-xs text-ui-muted text-center mb-6">
                                Update the delivery fee for Order {updateFeeModal.order.code ?? updateFeeModal.order.id}. This will notify the customer.
                            </p>

                            <div className="space-y-4">
                                <div>
                                    <label htmlFor="seller-field-new-delivery-fee" className="text-xs text-ui-muted block mb-1">New Delivery Fee</label>
                                    <input id="seller-field-new-delivery-fee"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        placeholder="Enter fee amount"
                                        value={updateFeeModal.fee}
                                        onChange={(e) => setUpdateFeeModal(prev => ({ ...prev, fee: e.target.value }))}
                                        className="w-full bg-ui-panel border border-ui-border rounded-xl px-4 py-3 text-ui-text focus:outline-none focus:border-ui-focus text-sm font-semibold"
                                        autoFocus
                                    />
                                </div>

                                <button
                                    onClick={() => handleUpdateDeliveryFee(updateFeeModal.order.id, updateFeeModal.fee)}
                                    disabled={updateFeeModal.fee === ''}
                                    className="w-full bg-ui-primary hover:opacity-85 disabled:opacity-50 text-ui-on-primary font-bold py-3 rounded-xl transition-all"
                                >
                                    Update Fee
                                </button>
                            </div>
                        </Motion.div>
                    </SellerDialog>
                )}
            </AnimatePresence>

            {/* Invoice Payment Upload Modal */}
            <AnimatePresence>
                {showPaymentModal.open && showPaymentModal.invoice && (
                    <SellerDialog titleId="seller-dialog-invoice" onDismiss={() => setShowPaymentModal({ open: false, invoice: null })} dismissOnBackdrop>
                        <Motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }} className="seller-dialog-content">
                            <button
                                aria-label="Close dialog" onClick={() => setShowPaymentModal({ open: false, invoice: null })}
                                className="absolute top-4 right-4 p-1.5 bg-ui-inset hover:bg-ui-inset rounded-lg text-ui-muted hover:text-ui-text transition-colors"
                            >
                                <X size={18} />
                            </button>

                            <h3 id="seller-dialog-invoice" className="text-xl font-bold">Pay statement #{showPaymentModal.invoice.id}</h3>
                            <PaymentProof invoice={showPaymentModal.invoice}
                                cancel={() => setShowPaymentModal({ open: false, invoice: null })}
                                onDone={() => { setShowPaymentModal({ open: false, invoice: null }); fetchBillingData(); }} />
                        </Motion.div>
                    </SellerDialog>
                )}
            </AnimatePresence>

            </div>
            </>}
            </SellerNavigation>
            {agreementDialog}
            {printingOrder && <PrintOrderSlip order={printingOrder} onDone={clearPrintingOrder} />}
        </>
    );
}

function PaymentReceiptPreview({ orderId }) {
    const [expanded, setExpanded] = useState(false);
    const ZoomIcon = expanded ? ZoomOut : ZoomIn;

    return (
        <div className="mb-4">
            <p className="text-xs font-bold text-ui-muted uppercase mb-1">Receipt image</p>
            <button type="button" className="seller-receipt-preview" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                <span className="seller-receipt-label"><ZoomIcon size={15} aria-hidden="true" /> {expanded ? 'Reduce receipt' : 'Enlarge receipt'}</span>
                <PrivateReceipt path={`/orders/${orderId}/proof/`} alt="Customer’s payment receipt" />
            </button>
        </div>
    );
}

function SellerDialog({ titleId, onDismiss, dismissOnBackdrop = false, wide = false, children }) {
    const dialogRef = useRef(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        const previouslyFocused = document.activeElement;
        dialog.showModal();

        return () => {
            dialog.close();
            if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
                previouslyFocused.focus({ preventScroll: true });
            }
        };
    }, []);

    return (
        <dialog
            ref={dialogRef}
            className={wide ? 'seller-dialog seller-dialog-wide' : 'seller-dialog'}
            aria-labelledby={titleId}
            onCancel={event => {
                event.preventDefault();
                onDismiss();
            }}
            onClick={event => {
                if (dismissOnBackdrop && event.target === event.currentTarget) onDismiss();
            }}
        >
            {children}
        </dialog>
    );
}

const OrderCard = ({ order, kitchenNow, markItemReadyFn, advanceOrderStateFn, onVerifyPayment, userRole, isSelected, onSelect, onOpenHandoffPinModal, onOpenUpdateFeeModal, onPrint }) => {
    const isAwaitingPayment = order.state === 'AWAITING_PAYMENT';
    const isQueued = order.state === 'QUEUED' || order.state === 'PAID';
    const isPreparing = order.state === 'PREPARING';
    const isReadyColumn = order.state === 'READY';
    const isOutForDelivery = order.state === 'OUT_FOR_DELIVERY';

    const requiresPinToComplete = (o) => {
        if (o.is_instant_payment) return false;
        return ['DELIVERY', 'PICKUP', 'TAKEAWAY'].includes(o.fulfillment_mode) &&
               (['OUT_FOR_DELIVERY', 'READY'].includes(o.state));
    };

    const canPrepare = Boolean(advanceOrderStateFn) && ['CHEF', 'SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole);
    const canEditDeliveryFee = order.fulfillment_mode === 'DELIVERY'
        && ['PAID', 'QUEUED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'].includes(order.state)
        && ['SELLER', 'ADMIN', 'SUPERUSER', 'ACCOUNTANT'].includes(userRole)
        && onOpenUpdateFeeModal;
    const completeOrder = () => {
        if (requiresPinToComplete(order)) onOpenHandoffPinModal(order.id);
        else advanceOrderStateFn(order.id, 'COMPLETED');
    };

    if (kitchenNow !== undefined) {
        let action;
        if (canPrepare && isQueued) {
            action = { label: 'Start Preparing', run: () => advanceOrderStateFn(order.id, 'PREPARING') };
        } else if (canPrepare && isPreparing) {
            action = { label: 'Mark All Ready', run: () => advanceOrderStateFn(order.id, 'READY') };
        } else if (canPrepare && isReadyColumn && order.fulfillment_mode !== 'DELIVERY') {
            action = { label: 'Complete Order', run: completeOrder };
        }

        return (
            <KitchenOrderCard
                order={order}
                action={action}
                now={kitchenNow}
                isSelected={isSelected}
                onSelect={onSelect}
                onItemReady={isPreparing ? markItemReadyFn : undefined}
                onEditFee={canEditDeliveryFee ? onOpenUpdateFeeModal : undefined}
                onPrint={onPrint}
            />
        );
    }

    const canVerify = isAwaitingPayment && onVerifyPayment && ['ACCOUNTANT', 'SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole);
    const canDispatch = advanceOrderStateFn && ['DELIVERY', 'SELLER', 'ADMIN', 'SUPERUSER'].includes(userRole);
    let action;
    if (canVerify) {
        action = { label: 'Verify payment', run: onVerifyPayment };
    } else if (isQueued && canPrepare) {
        action = { label: 'Start preparing', run: () => advanceOrderStateFn(order.id, 'PREPARING') };
    } else if (isPreparing && canPrepare) {
        action = { label: 'Mark all ready', run: () => advanceOrderStateFn(order.id, 'READY') };
    } else if (isReadyColumn && canDispatch && order.fulfillment_mode === 'DELIVERY') {
        action = { label: 'Out for delivery', run: () => advanceOrderStateFn(order.id, 'OUT_FOR_DELIVERY') };
    } else if (isReadyColumn && canPrepare && order.fulfillment_mode !== 'DELIVERY') {
        action = { label: 'Complete order', run: completeOrder };
    } else if (isOutForDelivery && canDispatch) {
        action = { label: 'Mark delivered', run: completeOrder };
    }

    const orderStatus = {
        CREATED: { label: 'Created', tone: 'info' },
        AWAITING_PAYMENT: { label: 'Awaiting payment', tone: 'warning' },
        READY: { label: 'Ready', tone: 'success' },
        OUT_FOR_DELIVERY: { label: 'Out for delivery', tone: 'info' },
    }[order.state];
    const directionTarget = order.delivery_latitude && order.delivery_longitude
        ? `${order.delivery_latitude},${order.delivery_longitude}`
        : order.delivery_location || '';
    const dateOptions = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };

    return (
        <Motion.article
            layout
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="seller-order"
            data-selected={isSelected}
            aria-label={`Order ${order.code ?? order.id}`}
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold tabular-nums sm:text-lg">{order.code ?? order.id}</h3>
                        {orderStatus && <span className="seller-status" data-tone={orderStatus.tone}>{orderStatus.label}</span>}
                    </div>
                    <p className="mt-1 break-words text-xs text-ui-muted">
                        {order.store_name && <><StoreName business={order.store_is_business}>{order.store_name}</StoreName> · </>}
                        <time dateTime={order.created_at}>{new Date(order.created_at).toLocaleTimeString()}</time>
                    </p>
                </div>
                {userRole !== 'ACCOUNTANT' && <label className="seller-order-select" title={isSelected ? 'Deselect order' : 'Select order'}>
                    <input type="checkbox" checked={isSelected} onChange={onSelect} aria-label={`Select order ${order.code ?? order.id}`} />
                </label>}
            </div>

            {order.is_locked && (
                <p className="seller-alert flex items-center gap-2 text-xs" data-tone="error">
                    <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
                    Security lock active after five failed PIN attempts
                </p>
            )}
            {order.delivery_fee_status === 'RENEGOTIATE' && (
                <p className="seller-alert flex items-center gap-2 text-xs" data-tone="warning">
                    <AlertTriangle size={16} className="shrink-0" aria-hidden="true" />
                    Customer requested a change to the delivery fee
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-ui-muted">{order.fulfillment_mode?.replaceAll('_', ' ')}</span>
                <strong className="text-sm tabular-nums">{formatPriceStatic(order.total_amount)}</strong>
            </div>
            {action && <button type="button" onClick={action.run} className="seller-action w-full">{action.label}</button>}

            <div className="seller-order-details">
                {order.delivery_fee > 0 && <p>Delivery fee {formatPriceStatic(order.delivery_fee)}</p>}
                {order.reservation_time && (
                    <p className="flex items-start gap-2">
                        <Calendar size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>Reserved {new Date(order.reservation_time).toLocaleString([], dateOptions)} (<CountdownTimer targetTime={order.reservation_time} />)</span>
                    </p>
                )}
                {order.scheduled_time && (
                    <p className="flex items-start gap-2">
                        <Clock size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                        Scheduled {new Date(order.scheduled_time).toLocaleString([], dateOptions)}
                    </p>
                )}
                {order.delivery_location && (
                    <div className="grid gap-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <strong className="text-ui-text">Delivery address</strong>
                            <a className="underline underline-offset-2" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(directionTarget)}`} target="_blank" rel="noopener noreferrer">Directions</a>
                        </div>
                        <p>{order.delivery_location}</p>
                        {order.delivery_directions && <p>{order.delivery_directions}</p>}
                        {order.customer_phone && <a className="w-fit underline underline-offset-2" href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>}
                    </div>
                )}
                <ul className="divide-y divide-ui-border">
                    {(Array.isArray(order.items) ? order.items : []).map(item => (
                        <li key={item.id} className="flex items-center justify-between gap-3 py-2">
                            <div className="min-w-0">
                                <span className={item.is_ready ? 'line-through' : undefined}>{item.quantity} × {orderItemName(item)}</span>
                                <OrderOptions summary={item.option_summary} className="text-ui-muted" />
                            </div>
                            {markItemReadyFn && isPreparing && !item.is_ready && (
                                <button type="button" onClick={() => markItemReadyFn(order.id, item.id)} className="seller-secondary">Ready</button>
                            )}
                        </li>
                    ))}
                    {(Array.isArray(order.pos_custom_items) ? order.pos_custom_items : []).map((item, idx) => (
                        <li key={`custom-${idx}`} className="py-2">{item.quantity} × {item.name} <span className="seller-status">POS</span></li>
                    ))}
                </ul>
            </div>

            {(canEditDeliveryFee || onPrint) && (
                <div className="seller-order-actions flex flex-wrap gap-2">
                    {canEditDeliveryFee && <button type="button" onClick={() => onOpenUpdateFeeModal(order)} className="seller-secondary">Edit delivery fee</button>}
                    {onPrint && (
                        <div className="seller-order-print">
                            <button type="button" onClick={() => onPrint(order)} className="seller-secondary">
                                <Printer size={15} aria-hidden="true" /> Print packaging slip
                            </button>
                            <OrderPrintCustomer order={order} />
                        </div>
                    )}
                </div>
            )}
        </Motion.article>
    );
}

const EmptyState = ({ icon, text }) => <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-ui-muted">{icon}<p className="mt-2 font-medium">{text}</p></div>;
