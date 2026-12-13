import { StoreName } from '../../components/SellerBadge';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/client';
import { useAppStore } from '../../store/useStore';
import { MapPin, Phone, CheckCircle, Clock, Package, Navigation, X, Truck } from 'lucide-react';
import toast from 'react-hot-toast';
import OrderOptions from '../../components/OrderOptions';
import { orderItemName } from '../../utils/orderItems';

const phases = [
    { state: 'READY', label: 'Ready', color: 'text-ui-success-text bg-ui-success-bg' },
    { state: 'OUT_FOR_DELIVERY', label: 'In transit', color: 'text-ui-info-text bg-ui-info-bg' },
];

export default function DeliveryDashboard() {
    const { userRole, currentUser } = useAppStore();
    const missingBranch = userRole === 'DELIVERY' && currentUser?.employed_store === null;
    const [assigned, setAssigned] = useState(null);
    const navigate = useNavigate();
    const [stage, setStage] = useState('');
    const [failed, setFailed] = useState(false);
    const dialog = useRef(null);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(!missingBranch);

    const [selectedOrderForPin, setSelectedOrderForPin] = useState(null);
    const [pin, setPin] = useState('');
    const [confirmingPin, setConfirmingPin] = useState(false);

    const [unassigned, setUnassigned] = useState(missingBranch);
    const [dispatching, setDispatching] = useState(null);
    const [pinError, setPinError] = useState('');
    const currentRequest = useRef(null);

    const fetchOrders = useCallback(() => {
        currentRequest.current?.abort();
        if (missingBranch) return;
        const controller = new AbortController();
        currentRequest.current = controller;
        const { signal } = controller;
        let checkingStore = userRole === 'DELIVERY';
        const load = async () => {
            const params = { no_pagination: true, exclude_inactive: true };
            if (checkingStore) {
                const { data: store } = await apiClient.get('/stores/my_store/', { signal });
                if (!store?.id) throw new Error('Missing store');
                if (!signal.aborted) setAssigned(store);
                params.store = store.id;
                checkingStore = false;
            }
            const res = await apiClient.get('/orders/', { params, signal });
            const data = res.data?.results ?? res.data;
            if (!Array.isArray(data)) throw new Error('Invalid delivery list');
            return data.filter(order => order.fulfillment_mode === 'DELIVERY' &&
                phases.some(phase => phase.state === order.state));
        };
        return load().then(deliveries => {
            if (signal.aborted) return;
            setOrders(deliveries);
            setUnassigned(false);
            setFailed(false);
        }).catch(error => {
            if (signal.aborted) return;
            const missing = checkingStore && error.response?.status === 404;
            setOrders([]);
            setUnassigned(missing);
            setFailed(!missing);
        }).finally(() => {
            if (!signal.aborted) setLoading(false);
        });
    }, [userRole, missingBranch]);

    useEffect(() => {
        if (userRole !== 'DELIVERY' && userRole !== 'ADMIN' && userRole !== 'SUPERUSER') {
            navigate('/');
            return;
        }

        fetchOrders();
        const interval = setInterval(fetchOrders, 30000);
        window.addEventListener('chapuu:orders', fetchOrders);
        return () => {
            window.removeEventListener('chapuu:orders', fetchOrders);
            clearInterval(interval);
            currentRequest.current?.abort();
        };
    }, [userRole, navigate, fetchOrders]);

    // Sync active deliveries count to native shell
    useEffect(() => {
        if (window.ReactNativeWebView && Array.isArray(orders)) {
            window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'ACTIVE_ORDERS_COUNT',
                payload: { count: orders.length }
            }));
        }
    }, [orders]);

    const handleStartDelivery = (orderId) => {
        if (dispatching !== null) return;
        setDispatching(orderId);
        apiClient.post(`/orders/${orderId}/advance_state/`, { state: 'OUT_FOR_DELIVERY' })
            .then(() => {
                setStage(current => current === 'READY' ? 'OUT_FOR_DELIVERY' : current);
                setOrders(previous => previous.map(o => o.id === orderId ? { ...o, state: 'OUT_FOR_DELIVERY' } : o));
                return fetchOrders();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to start delivery.";
                toast.error(msg);
            }).finally(() => setDispatching(null));
    };

    const handleConfirmDeliveryCode = () => {
        if (pin.length !== 6) {
            toast.error("Please enter a 6-digit PIN.");
            return;
        }
        if (confirmingPin) return;
        setPinError('');
        setConfirmingPin(true);
        apiClient.post(`/orders/${selectedOrderForPin}/confirm_delivery/`, { code: pin })
            .then(() => {
                toast.success("Order delivered and completed!");
                setPin('');
                setOrders(previous => previous.filter(o => o.id !== selectedOrderForPin));
                setSelectedOrderForPin(null);
                fetchOrders();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Failed to verify code.";
                setPinError(msg);
            })
            .finally(() => {
                setConfirmingPin(false);
            });
    };

    useEffect(() => {
        if (selectedOrderForPin) dialog.current?.showModal();
    }, [selectedOrderForPin]);

    const visibleOrders = stage ? orders.filter(order => order.state === stage) : orders;
    if (unassigned) return (
        <section className="mx-auto max-w-xl py-10 text-ui-text">
            <h1 className="text-2xl font-semibold">No store assigned</h1>
            <p className="my-3 text-ui-muted">Ask an administrator to assign your store before starting deliveries.</p>
            <button className="min-h-11 rounded-full bg-ui-primary px-4 font-semibold text-ui-on-primary" onClick={missingBranch ? () => useAppStore.getState().refreshUserRole() : fetchOrders}>Check again</button>
        </section>
    );
    if (loading) return <p role="status" className="py-10 text-center text-ui-muted">Loading deliveries…</p>;

    return (
        <div className="w-full max-w-6xl mx-auto text-ui-text [overflow-wrap:anywhere]">
            <div className="flex items-center justify-between mb-5">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                        Delivery queue
                    </h1>
                    <p className="text-ui-muted mt-1">{assigned?.name && <span><StoreName business={assigned.is_business}>{assigned.name}</StoreName> · </span>}{orders.length} active {orders.length === 1 ? 'delivery' : 'deliveries'}</p>
                </div>
            </div>

            {failed && <p role="alert" className="mb-5 text-ui-error-text">Delivery updates unavailable. <button onClick={fetchOrders} className="underline">Retry</button></p>}
            {(!failed || orders.length > 0) && (
                <div className="grid grid-cols-2 gap-2 sm:gap-4 mb-6" role="group" aria-label="Filter deliveries">
                    {phases.map(phase => (
                        <button key={phase.state} aria-pressed={stage === phase.state}
                            onClick={() => setStage(stage === phase.state ? '' : phase.state)}
                            className={`flex min-h-12 items-center justify-between rounded-full px-5 text-left aria-pressed:underline underline-offset-4 ${phase.color}`}>
                            <span className="block text-sm font-medium">{phase.label}</span>
                            <strong className="text-lg tabular-nums">{orders.filter(order => order.state === phase.state).length}</strong>
                        </button>
                    ))}
                </div>
            )}
            {stage && <button className="mb-4 min-h-11 text-sm font-semibold underline" onClick={() => setStage('')}>Show all deliveries</button>}
            {visibleOrders.length === 0 ? (
                !failed && <div className="py-14 text-center">
                    <Package size={36} className="mx-auto text-ui-muted mb-4" />
                    <h2 className="text-lg font-semibold">{stage ? 'No deliveries at this stage' : 'No active deliveries'}</h2>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {visibleOrders.map(order => (
                        <article
                            key={order.id}
                            className="bg-ui-panel rounded-2xl p-4 sm:p-5 flex flex-col min-w-0"
                        >
                            <div className="flex flex-wrap gap-2 justify-between items-start mb-4">
                                <div>
                                    <h3 className="text-lg font-semibold">Order {order.code ?? order.id}</h3>
                                    {!assigned?.name && <p className="text-sm text-ui-muted"><StoreName business={order.store_is_business}>{order.store_name}</StoreName></p>}
                                </div>
                                <span role="status" className={`shrink-0 px-2 py-1 rounded-full text-sm font-semibold ${phases.find(phase => phase.state === order.state)?.color}`}>
                                    {phases.find(phase => phase.state === order.state)?.label}
                                </span>
                            </div>

                            <div className="space-y-4 flex-grow mb-6">
                                <div className="py-1">
                                    <div className="flex items-start gap-3 mb-3">
                                        <MapPin size={18} className="text-ui-muted mt-0.5 shrink-0" />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex flex-wrap gap-2 justify-between items-start">
                                                <p className="text-sm text-ui-muted font-medium mb-1">Deliver to</p>
                                                </div>
                                            <p className="text-sm font-medium break-words">{order.delivery_location || 'No location provided'}</p>
                                            {order.delivery_directions && (
                                                <p className="text-sm text-ui-muted mt-1.5 leading-normal">
                                                    Directions: {order.delivery_directions}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-3">
                                        <Phone size={18} className="text-ui-muted mt-0.5 shrink-0" />
                                        <div>
                                            <p className="text-sm text-ui-muted font-medium mb-1">Customer phone</p>
                                            {order.customer_phone
                                                ? <a href={`tel:${order.customer_phone}`} className="text-sm font-medium text-ui-text hover:underline">{order.customer_phone}</a>
                                                : <span className="text-sm text-ui-muted">No phone provided</span>}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    {order.items?.length > 0 && <>
                                    <p className="text-sm text-ui-muted font-medium mb-2">Order items</p>
                                    <div className="text-sm text-ui-text space-y-1">
                                        {(Array.isArray(order.items) ? order.items : []).map(item => (
                                            <div key={item.id} className="pb-1">
                                                <span>{item.quantity}× {orderItemName(item)}</span>
                                                <OrderOptions summary={item.option_summary} className="text-ui-muted" />
                                            </div>
                                        ))}
                                    </div>
                                </>}
                                </div>
                            </div>

                            {(order.delivery_location || (order.delivery_latitude && order.delivery_longitude)) && (
                                <a
                                    href={
                                        order.delivery_latitude && order.delivery_longitude
                                            ? `https://www.google.com/maps/dir/?api=1&destination=${order.delivery_latitude},${order.delivery_longitude}`
                                            : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.delivery_location || '')}`
                                    }
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full py-3 mb-3 rounded-full font-semibold flex items-center justify-center gap-2 transition-all bg-ui-info-bg hover:opacity-90 text-ui-info-text text-sm cursor-pointer"
                                >
                                    <Navigation size={16} /> Directions
                                </a>
                            )}

                            {order.state === 'READY' ? (
                                <button
                                    disabled={dispatching !== null} onClick={() => handleStartDelivery(order.id)}
                                    className="w-full py-3 rounded-full font-semibold flex items-center justify-center gap-2 transition-all bg-ui-primary hover:opacity-90 text-ui-on-primary text-sm"
                                >
                                    <Truck size={20} /> {dispatching === order.id ? 'Starting…' : 'Start delivery'}
                                </button>
                            ) : order.state === 'OUT_FOR_DELIVERY' ? (
                                <button
                                    onClick={() => { setPinError(''); setSelectedOrderForPin(order.id); }}
                                    className="w-full py-3 rounded-full font-semibold flex items-center justify-center gap-2 transition-all bg-emerald-700 hover:bg-emerald-800 text-white text-sm"
                                >
                                    <CheckCircle size={20} /> Confirm delivery
                                </button>
                            ) : (
                                <button
                                    disabled
                                    className="w-full py-3 rounded-full font-semibold flex items-center justify-center gap-2 transition-all bg-ui-inset text-ui-muted cursor-not-allowed"
                                >
                                    <Clock size={20} /> Preparing order
                                </button>
                            )}
                        </article>
                    ))}
                </div>
            )}

            {/* PIN Entry Modal */}
            {selectedOrderForPin && (
                <dialog ref={dialog} aria-labelledby="handoff-title"
                    className="m-auto w-[min(24rem,92vw)] max-h-[90dvh] overflow-y-auto rounded-2xl bg-ui-panel text-ui-text p-6 backdrop:bg-black/55"
                    onCancel={event => { if (confirmingPin) event.preventDefault(); }}
                    onClose={() => { setSelectedOrderForPin(null); setPin(''); }}>
                            <button
                                aria-label="Close" disabled={confirmingPin} onClick={() => dialog.current.close()}
                                className="absolute top-2 right-2 p-3 bg-ui-inset hover:bg-ui-border rounded-full text-ui-muted hover:text-ui-text transition-colors"
                            >
                                <X size={18} />
                            </button>

                            <h3 id="handoff-title" className="text-xl font-bold text-ui-text mb-2 text-center">Confirm delivery</h3>
                            <p className="text-sm text-ui-muted text-center mb-6">
                                Enter the 6-digit confirmation code provided by the customer for Order {orders.find(row => row.id === selectedOrderForPin)?.code ?? selectedOrderForPin}.
                            </p>

                            <div className="flex justify-center mb-6">
                                <input
                                    type="text"
                                    aria-label="Delivery code" autoComplete="one-time-code" disabled={confirmingPin} inputMode="numeric" maxLength={6}
                                    value={pin}
                                    onChange={(e) => {
                                        const val = e.target.value.replace(/\D/g, '');
                                        setPinError('');
                                        setPin(val);
                                    }}
                                    placeholder="000000"
                                    className="bg-ui-canvas rounded-xl px-4 py-3 text-center text-3xl font-black font-mono tracking-widest text-ui-text focus:outline-none focus:border-ui-focus w-48 transition-all"
                                    autoFocus
                                />
                            </div>

                            {pinError && <p role="alert" className="mb-4 text-sm text-ui-error-text">{pinError}</p>}
                            <button
                                onClick={handleConfirmDeliveryCode}
                                disabled={confirmingPin || pin.length !== 6}
                                className="w-full bg-ui-primary hover:opacity-90 disabled:opacity-50 text-ui-on-primary font-semibold py-3 rounded-full transition-all"
                            >
                                {confirmingPin ? 'Verifying...' : 'Verify & Complete'}
                            </button>
                </dialog>
            )}
        </div>
    );
}
