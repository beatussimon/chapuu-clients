import { RowsSkeleton } from '../components/LoadingSkeleton';
import { disposeSocket } from '../utils/liveSocket';
import { useCanonicalOrder } from '../hooks/useCanonicalOrder';
import { StoreName } from '../components/SellerBadge';
import { OrderArt } from '../components/OrderMotion';
import { phase } from '../utils/orderPhase';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import apiClient, { getWebSocketURL } from '../api/client';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { ChefHat, Check, Clock, CreditCard, ShoppingBag, ArrowLeft, RefreshCw, Truck, Package, X, Calendar, Navigation, Phone } from 'lucide-react';
import toast from 'react-hot-toast';
import OrderOptions from '../components/OrderOptions';
import { useCurrency } from '../utils/useCurrency';
import { orderItemName, orderItemPrice } from '../utils/orderItems';
import { remainingProducts, ReviewProduct } from '../components/ReviewProduct';
import { ReviewRatingPicker, ReviewStar } from '../components/ReviewStars';
import './CustomerOrderPages.css';

const reservationInstructions = {
    PENDING: 'The restaurant is verifying your deposit.',
    CONFIRMED: 'Show this booking at reception when you arrive.',
    ACTIVE: 'Your dining session is active. Ask the restaurant staff if you need anything.',
    COMPLETED: 'Your dining session is complete.',
    CANCELLED: 'Contact the restaurant if you have questions about your deposit.',
};

function TrackingStatus({ state }) {
    const status = state || 'PENDING';
    let tone = 'text-ui-muted';
    if (['CONFIRMED', 'AGREED', 'APPROVED', 'COMPLETED', 'DELIVERED'].includes(status)) tone = 'text-ui-success-text';
    if (['PENDING', 'RENEGOTIATE'].includes(status)) tone = 'text-ui-warning-text';
    if (['CANCELLED', 'REJECTED', 'REFUNDED', 'EXPIRED'].includes(status)) tone = 'text-ui-error-text';

    return (
        <span className={'customer-order-status capitalize ' + tone}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            {status === 'RENEGOTIATE' ? 'Renegotiating' : status.toLowerCase().replaceAll('_', ' ')}
        </span>
    );
}

export default function OrderTracker({ historyView = false }) {
    const { id } = useParams();
    const ordersPath = historyView ? '/orders?tab=past' : '/orders';
    const [order, setOrder] = useState(null);
    useCanonicalOrder(id, order);
    const [loading, setLoading] = useState(true);
    const { formatPrice } = useCurrency('base');
    const [rescheduleMinimum, setRescheduleMinimum] = useState('');

    // Review State
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [productId, setProductId] = useState(0);
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState('');
    const [submittingReview, setSubmittingReview] = useState(false);

    const promptedOrder = useRef(null);
    const activeRequest = useRef(null);
    const fetchOrder = useCallback(() => {
        if (!id) return;
        activeRequest.current?.abort();
        const { signal } = activeRequest.current = new AbortController();
        apiClient.get(`/orders/${id}/`, { signal })
            .then(res => {
                if (signal.aborted) return;
                setOrder(res.data);
                setLoading(false);
                // Only show review modal if order is strictly COMPLETED and not already reviewed
                if (!historyView && res.data.state === 'COMPLETED' && remainingProducts(res.data).length && promptedOrder.current !== id) {
                    promptedOrder.current = id;
                    setProductId(remainingProducts(res.data)[0][0]);
                    setRating(0);
                    setComment('');
                    setShowReviewModal(true);
                }
            })
            .catch(err => {
                if (signal.aborted) return;
                console.error("Could not fetch order", err);
                setLoading(false);
            });
    }, [historyView, id]);

    const submitReview = () => {
        if (submittingReview) return;
        if (rating === 0) {
            toast.error('Please select a star rating.');
            return;
        }
        if (!comment.trim()) {
            toast.error("Please provide a comment for your review!");
            return;
        }
        setSubmittingReview(true);
        apiClient.post('/reviews/', {
            store: order.store,
            order: order.id,
            product: productId,
            rating: rating,
            comment: comment
        }).then(() => {
            toast.success("Review submitted!");
            setShowReviewModal(false);
            fetchOrder(); // Refresh to show review details
        }).catch(() => {
            toast.error("Could not submit review.");
        }).finally(() => setSubmittingReview(false));
    }

    const [isTabFocused, setIsTabFocused] = useState(true);

    // Track tab focus updates from native app
    useEffect(() => {
        const handleFocusMessage = (e) => {
            try {
                const data = JSON.parse(e.data);
                if (data.type === 'FOCUS_CHANGE') {
                    setIsTabFocused(data.payload.isFocused);
                }
            } catch {
                // Other integrations may post non-JSON messages.
                return;
            }
        };
        window.addEventListener('message', handleFocusMessage);
        document.addEventListener('message', handleFocusMessage);
        return () => {
            window.removeEventListener('message', handleFocusMessage);
            document.removeEventListener('message', handleFocusMessage);
        };
    }, []);

    useEffect(() => {
        if (!isTabFocused && !historyView) return;

        fetchOrder();
        if (historyView) return;
        const interval = setInterval(fetchOrder, 30000); // Polling fallback

        const wsUrl = getWebSocketURL(`/ws/order/${id}/`);

        let socket = null;
        let reconnectTimeout = null;
        let reconnecting = false;

        const connectWS = () => {
            socket = new WebSocket(wsUrl);

            socket.onopen = () => {
                if (reconnecting) fetchOrder();
            };

            socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.type === 'order_update') {
                        fetchOrder();
                    }
                } catch (e) { console.error("[WS] Error", e); }
            };
            socket.onclose = () => {
                reconnecting = true;
                reconnectTimeout = setTimeout(connectWS, 5000);
            };
            socket.onerror = () => {
                if (socket) socket.close();
            };
        };

        if (id) reconnectTimeout = setTimeout(connectWS, 0);

        return () => {
            activeRequest.current?.abort();
            clearInterval(interval);
            disposeSocket(socket);
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
        };
    }, [id, isTabFocused, fetchOrder, historyView]);

    // Track order status changes for notification emission
    const prevOrderStateRef = useRef(null);
    useEffect(() => {
        if (historyView || !order || !order.id) return;

        const prevState = prevOrderStateRef.current;
        if (prevState && prevState !== order.state) {
            if (window.ReactNativeWebView) {
                window.ReactNativeWebView.postMessage(JSON.stringify({
                    type: 'ORDER_STATUS_NOTIFICATION',
                    payload: {
                        orderId: order.public_id ?? order.id,
                        state: order.state,
                        storeName: order.store_name || `Store #${order.store}`,
                        fulfillmentMode: order.fulfillment_mode
                    }
                }));
            }
        }

        prevOrderStateRef.current = order.state;
    }, [historyView, order]);

    if (loading) return <div className="customer-order-page"><RowsSkeleton cards rows={2} label="Loading order" /></div>;
    if (!order) {
        return (
            <div className="customer-order-page">
                <section className="customer-order-panel flex min-h-56 flex-col items-center justify-center gap-4 text-center">
                    <p role="status" className="text-ui-muted">Order not found.</p>
                    <Link to={ordersPath} className="customer-order-button">Back to orders</Link>
                </section>
            </div>
        );
    }

    if (!historyView && ['CANCELLED', 'EXPIRED', 'REFUNDED', 'REJECTED'].includes(order.state)) {
        return (
            <div className="customer-order-page">
                <section className="customer-order-panel space-y-3">
                    <h1 className="customer-order-title">Order {order.state.toLowerCase()}</h1>
                    <p className="text-sm text-ui-muted">Live tracking has ended for this order.</p>
                    <Link to="/orders" className="customer-order-button">Back to orders</Link>
                </section>
            </div>
        );
    }

    const isDelivery = order.fulfillment_mode === 'DELIVERY';
    const steps = [
        { states: ['CREATED', 'PENDING'], title: 'Placed', Icon: ShoppingBag },
        { states: ['AWAITING_PAYMENT'], title: 'Payment', Icon: CreditCard },
        { states: ['PAID', 'QUEUED', 'CONFIRMED'], title: 'Confirmed', Icon: Clock },
        { states: ['PREPARING'], title: 'Preparing', Icon: ChefHat },
        { states: ['READY'], title: 'Ready', Icon: Package },
        ...(isDelivery ? [{ states: ['OUT_FOR_DELIVERY', 'IN_DELIVERY'], title: 'Out for delivery', Icon: Truck }] : []),
        { states: ['COMPLETED', 'DELIVERED'], title: 'Completed', Icon: ShoppingBag },
    ];
    const canReschedule = !historyView && ['PAID', 'QUEUED'].includes(order.state)
        && order.reschedule_status !== 'PENDING'
        && (order.reschedule_count || 0) < 1
        && (!order.scheduled_start_time || new Date(order.scheduled_start_time) > new Date());
    const currentStep = steps.findIndex(({ states }) => states.includes(order.state));
    const isComplete = ['COMPLETED', 'DELIVERED'].includes(order.state);

    const [art, currentLabel] = phase(order);

    return (
        <div className="customer-order-page no-print space-y-4">
            <header className="flex items-start gap-2">
                <Link to={ordersPath} aria-label="Back to orders" className="customer-order-button customer-order-button-quiet size-11 !p-0">
                    <ArrowLeft size={19} aria-hidden="true" />
                </Link>
                <div className="min-w-0 flex-1">
                    <h1 className="customer-order-title">Order {order.code ?? order.id}</h1>
                    <p className="mt-1 text-sm text-ui-muted"><StoreName business={order.store_is_business}>{order.store_name || 'Store #' + order.store}</StoreName></p>
                </div>
                {historyView
                    ? <TrackingStatus state={order.state} />
                    : <button type="button" onClick={fetchOrder} aria-label="Refresh order status" title="Refresh order status"
                        className="customer-order-button customer-order-button-quiet size-11 !p-0">
                        <RefreshCw size={19} aria-hidden="true" />
                    </button>}
            </header>

            {!historyView && <section aria-labelledby="order-live-status" className="customer-order-panel space-y-4">
                <div aria-live="polite" aria-atomic="true">
                    <OrderArt kind={art} />
                    <h2 id="order-live-status" className="om-heading">{currentLabel}</h2>
                    {art === 'proof' && <p className="mt-1 text-center text-sm text-ui-muted">
                        Your receipt is with the store. No need to pay again.
                    </p>}
                </div>
                <ol aria-label="Order progress" className="customer-order-steps">
                    {steps.map(({ title, Icon }, index) => {
                        const current = index === currentStep;
                        const done = index < currentStep || (current && isComplete);
                        const StepIcon = done ? Check : Icon;
                        return (
                            <li key={title} data-completed={index < currentStep} aria-current={current ? 'step' : undefined}
                                className={'flex min-w-0 items-start text-sm ' + (current ? 'font-semibold text-ui-text' : 'text-ui-muted')}>
                                <span aria-hidden="true" className={'customer-order-icon ' + (done ? 'customer-order-done' : current ? 'customer-order-current-step' : '')}>
                                    <StepIcon size={16} strokeWidth={done ? 3 : 2} />
                                </span>
                                <span className="customer-order-step-label">{title}<span className="sr-only">{done ? ', complete' : current ? ', in progress' : ', upcoming'}</span></span>
                            </li>
                        );
                    })}
                </ol>
                {currentStep >= 0 && <p className="om-next">
                    Step {currentStep + 1} of {steps.length}
                </p>}
            </section>}

            {!historyView && order.delivery_code && ((isDelivery && ['OUT_FOR_DELIVERY', 'IN_DELIVERY'].includes(order.state)) ||
              (['PICKUP', 'TAKEAWAY'].includes(order.fulfillment_mode) && order.state === 'READY')) && (
                <section className="customer-order-panel flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="customer-order-heading">Handoff code</h2>
                        <p className="mt-1 text-sm text-ui-muted">Give this code to the {isDelivery ? 'driver' : 'cashier'} when you receive your order.</p>
                    </div>
                    <p className="rounded-lg bg-ui-inset px-3 py-2 font-mono text-lg font-semibold tracking-wide tabular-nums">{order.delivery_code}</p>
                </section>
            )}

            {order.fulfillment_mode === 'RESERVATION' && (
                <section className="customer-order-panel">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="customer-order-heading">Table reservation</h2>
                        <TrackingStatus state={order.reservation_status} />
                    </div>

                    <dl className="mb-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-4 text-sm">
                        <div>
                            <dt className="text-ui-muted">Date and time</dt>
                            <dd className="mt-1 font-medium">
                                {order.reservation_time
                                    ? new Date(order.reservation_time).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                                    : 'Not scheduled'}
                            </dd>
                        </div>
                        <div>
                            <dt className="text-ui-muted">Guests</dt>
                            <dd className="mt-1 font-medium">{order.reservation_guest_count || 1}</dd>
                        </div>
                        <div>
                            <dt className="text-ui-muted">Table</dt>
                            <dd className="mt-1 font-medium">{order.table_number ? 'Table ' + order.table_number : 'Assigned on arrival'}</dd>
                        </div>
                    </dl>
                    {!historyView && <p className="text-sm text-ui-muted">
                        {reservationInstructions[order.reservation_status] || reservationInstructions.CONFIRMED}
                    </p>}
                </section>
            )}

            {order.scheduled_time && order.fulfillment_mode !== 'RESERVATION' && (
                <section className="customer-order-panel">
                    <h2 className="customer-order-heading mb-4">Scheduled preorder</h2>
                    <dl className="grid gap-4 text-sm sm:grid-cols-2">
                        <div>
                            <dt className="text-ui-muted">{isDelivery ? 'Scheduled delivery' : 'Scheduled pickup or service'}</dt>
                            <dd className="mt-1 font-medium">
                                {new Date(order.scheduled_time).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                            </dd>
                        </div>
                        {order.scheduled_start_time && ['QUEUED', 'PAID'].includes(order.state) && (
                            <div>
                                <dt className="text-ui-muted">Kitchen start time</dt>
                                <dd className="mt-1 font-medium">{new Date(order.scheduled_start_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</dd>
                            </div>
                        )}
                    </dl>

                    {(order.reschedule_status || canReschedule) && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            {order.reschedule_status && (
                                <div>
                                    <p className="text-sm text-ui-muted">Reschedule request</p>
                                    <TrackingStatus state={order.reschedule_status} />
                                    {order.reschedule_status === 'REJECTED' && order.reschedule_rejection_reason && (
                                        <p className="mt-1 text-sm text-ui-muted">{order.reschedule_rejection_reason}</p>
                                    )}
                                </div>
                            )}

                            {canReschedule && (
                                <button type="button" onClick={() => {
                                    const now = new Date();
                                    const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
                                    setRescheduleMinimum(localTime.toISOString().slice(0, 16));
                                }} className="customer-order-button">
                                    <Calendar size={16} aria-hidden="true" /> Reschedule order
                                </button>
                            )}
                        </div>
                    )}

                    {/* Reschedule Request History */}
                    {Array.isArray(order.reschedule_requests) && order.reschedule_requests.length > 0 && (
                        <div className="mt-4">
                            <h4 className="mb-2 text-sm font-semibold">Schedule Change History</h4>
                            <div className="space-y-2">
                                {order.reschedule_requests.map((req, idx) => (
                                    <div key={req.id || idx} className="flex flex-wrap items-start justify-between gap-x-3 text-sm">
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-ui-text">
                                                    {new Date(req.requested_time).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            {req.status === 'REJECTED' && req.rejection_reason && (
                                                <p className="mt-1 text-sm text-ui-muted">
                                                    {req.rejection_reason}
                                                </p>
                                            )}
                                        </div>
                                        <TrackingStatus state={req.status} />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </section>
            )}

            {/* Customer Navigation Directions */}
            {!historyView && ['TAKEAWAY', 'DINE_IN', 'PICKUP', 'RESERVATION'].includes(order.fulfillment_mode) && order.state === 'READY' && (
                <div className="customer-order-panel flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 basis-40">
                        <h2 className="customer-order-heading"><StoreName business={order.store_is_business}>{order.store_name || 'Store location'}</StoreName></h2>
                        {order.store_location && <p className="mt-1 text-sm text-ui-muted">{order.store_location}</p>}
                    </div>
                    <a
                        href={
                            order.store_latitude && order.store_longitude
                                ? `https://www.google.com/maps/dir/?api=1&destination=${order.store_latitude},${order.store_longitude}`
                                : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.store_location || order.store_name || '')}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="customer-order-button"
                    >
                        <Navigation size={16} aria-hidden="true" /> Open directions
                    </a>
                    {order.store_directions && (
                        <p className="mt-3 text-sm text-ui-muted italic">
                            {order.store_directions}
                        </p>
                    )}
                </div>
            )}

            {/* Delivery Fee & Address Negotiation */}
            {order.fulfillment_mode === 'DELIVERY' && (
                <div className="customer-order-panel">
                    <h2 className="customer-order-heading mb-4">Delivery details</h2>

                    <div className="space-y-4">
                        <div className="flex justify-between items-start text-base">
                            <div>
                                <span className="text-ui-muted block font-semibold">Delivery address</span>
                                <span className="text-ui-text mt-1 block leading-relaxed">{order.delivery_location || 'Not provided'}</span>
                                {order.delivery_directions && (
                                    <p className="mt-2 text-sm text-ui-muted italic">
                                        Note: {order.delivery_directions}
                                    </p>
                                )}
                            </div>
                        </div>

                        {!historyView && !isComplete && <>
                            <div>
                                <h4 className="mb-2 text-sm font-semibold">Payment breakdown</h4>
                                <div className="space-y-2.5">
                                    <div className="flex flex-wrap justify-between items-baseline gap-2 text-base">
                                        <span className="text-ui-muted">Food subtotal paid upfront</span>
                                        <span className="text-ui-text font-medium tabular-nums">{formatPrice(Number(order.total_amount || 0) - Number(order.delivery_fee || 0))}</span>
                                    </div>
                                    <div className="flex flex-wrap justify-between items-baseline gap-2 text-base">
                                        <span className="text-ui-muted">Delivery fee payable to the rider</span>
                                        <span className="text-ui-text font-semibold tabular-nums">{formatPrice(order.delivery_fee)}</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                <div>
                                    <p className="text-sm text-ui-muted">Delivery fee status</p>
                                    {['AGREED', 'RENEGOTIATE'].includes(order.delivery_fee_status)
                                        ? <TrackingStatus state={order.delivery_fee_status} />
                                        : <p className="text-sm font-semibold">Pending assignment</p>}
                                </div>

                                {order.delivery_fee_status === 'AGREED' && (
                                    <button
                                        onClick={() => {
                                            if (confirm("Are you sure you want to renegotiate the delivery fee? This will request renegotiation with the store staff.")) {
                                                const tid = toast.loading("Requesting renegotiation...");
                                                apiClient.post(`/orders/${order.public_id ?? order.id}/renegotiate_delivery_fee/`)
                                                    .then(() => {
                                                        toast.success("Renegotiation request sent. Please call the store to finalize.", { id: tid });
                                                        fetchOrder();
                                                    })
                                                    .catch(() => {
                                                        toast.error("Failed to request renegotiation.", { id: tid });
                                                    });
                                            }
                                        }}
                                        className="customer-order-button"
                                    >
                                        Renegotiate fee
                                    </button>
                                )}
                            </div>

                            {order.delivery_fee_status === 'RENEGOTIATE' && (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ui-inset p-3 text-sm">
                                    <div>
                                        <p className="text-ui-text">Please call the store to negotiate the delivery fee. The seller will update it in-app.</p>
                                    </div>
                                    {order.store_phone && (
                                        <a
                                            href={`tel:${order.store_phone}`}
                                            className="customer-order-button customer-order-button-primary"
                                        >
                                            <Phone size={16} aria-hidden="true" /> Call store
                                        </a>
                                    )}
                                </div>
                            )}
                        </>}
                    </div>
                </div>
            )}

            {/* Order Items summary */}
            <div className="customer-order-panel space-y-4">
                <h2 className="customer-order-heading">Order details</h2>
                {historyView && (
                    <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                        {order.created_at && <div>
                            <dt className="text-ui-muted">Order placed</dt>
                            <dd className="mt-1">{new Date(order.created_at).toLocaleString()}</dd>
                        </div>}
                        {order.fulfillment_mode && <div>
                            <dt className="text-ui-muted">Fulfillment</dt>
                            <dd className="mt-1 capitalize">{order.fulfillment_mode.toLowerCase().replaceAll('_', ' ')}</dd>
                        </div>}
                    </dl>
                )}
                <div className="space-y-3">
                    {(Array.isArray(order.items) ? order.items : []).map(item => (
                        <div key={item.id} className="customer-order-item">
                            <div className="flex min-w-0 items-baseline gap-2">
                                <span className="text-ui-muted shrink-0 tabular-nums">{item.quantity}×</span>
                                <div className="min-w-0">
                                    <span className="font-medium text-ui-text">{orderItemName(item)}</span>
                                    <OrderOptions summary={item.option_summary} className="text-ui-muted" />
                                </div>
                            </div>
                            <span className="text-right font-medium tabular-nums">{formatPrice((orderItemPrice(item) ?? 0) * item.quantity)}</span>
                        </div>
                    ))}
                    {(Array.isArray(order.pos_custom_items) ? order.pos_custom_items : []).map((item, idx) => (
                        <div key={`custom-${idx}`} className="customer-order-item">
                            <div className="flex min-w-0 items-baseline gap-2">
                                <span className="text-ui-muted shrink-0 tabular-nums">{item.quantity}×</span>
                                <span className="font-medium text-ui-text">{item.name}</span>
                            </div>
                            <span className="text-right font-medium tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                        </div>
                    ))}
                </div>

                {Number(order.discount_amount) > 0 && <div className="flex justify-between text-sm">
                    <span>Discount{order.discount_percent > 0 && ' · ' + order.discount_percent + '%'}</span>
                    <span>−{formatPrice(order.discount_amount)}</span>
                </div>}
                {order.delivery_fee > 0 && (
                    <div className="flex flex-wrap justify-between gap-2 items-baseline text-sm">
                        <span className="text-ui-muted">Delivery fee</span>
                        <span className="text-ui-text font-semibold tabular-nums">+{formatPrice(order.delivery_fee)}</span>
                    </div>
                )}

                <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-ui-inset px-3 py-2.5">
                    <span className="font-semibold">Order total</span>
                    <span className="text-lg font-semibold tabular-nums">{formatPrice(order.total_amount)}</span>
                </div>
            </div>

            {/* Display Review if it exists */}
            {(order.feedback ?? (order.review_details ? [order.review_details] : [])).map(review => (
                <div key={review.id} className="customer-order-panel space-y-3">
                    <h2 className="customer-order-heading">
                        {order.items?.find(item => item.product?.id === review.product)?.product?.name || 'Your feedback'}
                    </h2>
                    <div role="img" aria-label={review.rating + ' out of 5 stars'} className="flex gap-1">
                        {[1, 2, 3, 4, 5].map(star => (
                            <ReviewStar key={star} size={16} filled={review.rating >= star} />
                        ))}
                    </div>
                    {review.comment && (
                        <p className="text-ui-text text-sm italic leading-relaxed">
                            {review.comment}
                        </p>
                    )}
                    <p className="text-sm text-ui-muted">
                        Submitted on {new Date(review.created_at).toLocaleDateString()}
                    </p>
                </div>
            ))}

            {order.state === 'COMPLETED' && remainingProducts(order).length > 0 && (
                <button type="button" className="customer-order-button" onClick={() => {
                    setProductId(remainingProducts(order)[0][0]);
                    setRating(0);
                    setComment('');
                    setShowReviewModal(true);
                }}>Review a product</button>
            )}

            {/* Review Modal */}
            <AnimatePresence>
                {showReviewModal && !order.has_review && order.state === 'COMPLETED' && (
                    <Motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60"
                    >
                        <Motion.div
                            initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
                            role="dialog" aria-modal="true" aria-labelledby="tracking-review-title"
                            className="customer-order-panel w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto space-y-4"
                        >
                            <div>
                                <h2 id="tracking-review-title" className="customer-order-heading">Rate a product</h2>
                                <ReviewProduct products={remainingProducts(order)} value={productId}
                                    onChange={id => { setProductId(id); setRating(0); setComment(''); }} />
                            </div>
                            <ReviewRatingPicker value={rating} onChange={setRating} />
                            <textarea value={comment} onChange={event => setComment(event.target.value)}
                                placeholder="Add a comment" aria-label="Review comment" className="customer-order-input" rows={3} required />
                            <div className="customer-review-actions">
                                <button type="button" onClick={() => setShowReviewModal(false)} className="customer-order-button">Dismiss</button>
                                <button type="button" onClick={submitReview} disabled={submittingReview} className="customer-order-button customer-order-button-primary">Submit review</button>
                            </div>
                        </Motion.div>
                    </Motion.div>
                )}
            </AnimatePresence>

            {/* Preorder Reschedule Modal */}
            <AnimatePresence>
                {rescheduleMinimum && (
                    <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                            role="dialog" aria-modal="true" aria-labelledby="tracking-reschedule-title"
                            className="customer-order-panel w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto space-y-4"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <h2 id="tracking-reschedule-title" className="customer-order-heading">Reschedule preorder</h2>
                                <button type="button" aria-label="Close reschedule request" onClick={() => setRescheduleMinimum('')}
                                    className="customer-order-button customer-order-button-quiet size-11 !p-0">
                                    <X size={19} aria-hidden="true" />
                                </button>
                            </div>
                            <dl>
                                <dt className="text-sm text-ui-muted">Current scheduled time</dt>
                                <dd className="mt-1 text-sm font-medium">{new Date(order.scheduled_time).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</dd>
                            </dl>

                            <form onSubmit={(e) => {
                                e.preventDefault();
                                const newTime = new FormData(e.currentTarget).get('new_time');
                                if (!newTime) return toast.error("Please pick a new schedule time.");

                                const tid = toast.loading("Submitting reschedule request...");
                                apiClient.post(`/orders/${order.public_id ?? order.id}/request_reschedule/`, {
                                    scheduled_time: newTime
                                }).then(() => {
                                    toast.success("Reschedule request submitted successfully! Pending vendor approval.", { id: tid });
                                    setRescheduleMinimum('');
                                    fetchOrder();
                                }).catch(err => {
                                    const msg = err.response?.data?.error || "Rescheduling failed.";
                                    toast.error(msg, { id: tid });
                                });
                            }} className="space-y-4">
                                <div>
                                    <label htmlFor="order-new-time" className="block text-sm text-ui-text font-semibold mb-2">New scheduled time</label>
                                    <input
                                        type="datetime-local"
                                        name="new_time"
                                        id="order-new-time"
                                        required
                                        className="customer-order-input"
                                        min={rescheduleMinimum}
                                    />
                                </div>

                                <p className="text-sm text-ui-muted">The restaurant will review your request.</p>

                                <div className="flex flex-wrap justify-end gap-2">
                                    <button type="button" onClick={() => setRescheduleMinimum('')} className="customer-order-button">Cancel</button>
                                    <button type="submit" className="customer-order-button customer-order-button-primary">Request change</button>
                                </div>
                            </form>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
