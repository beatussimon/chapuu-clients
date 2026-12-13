import { RowsSkeleton } from '../components/LoadingSkeleton';
import { storePath } from '../utils/publicLinks';
import { StoreName } from '../components/SellerBadge';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '../api/client';
import { ShoppingBag, ArrowRight, ArrowLeft, Calendar, Phone, RotateCcw, ChevronRight, HelpCircle, Utensils, Receipt } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useCurrency } from '../utils/useCurrency';
import toast from 'react-hot-toast';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { useAppStore } from '../store/useStore';
import OrderOptions from '../components/OrderOptions';
import OptimizedImage from '../components/OptimizedImage';
import { Order, OrderItem, Product } from '../types';
import { orderItemName } from '../utils/orderItems';
import { mergeCart, validOptions } from '../utils/productOptions';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import { remainingProducts, ReviewProduct } from '../components/ReviewProduct';
import { ReviewRatingPicker, ReviewStar } from '../components/ReviewStars';
import './CustomerOrderPages.css';

function statusTone(state: string) {
    if (['CANCELLED', 'REJECTED', 'EXPIRED', 'REFUNDED'].includes(state)) return 'text-ui-error-text';
    if (['AWAITING_PAYMENT', 'PENDING'].includes(state)) return 'text-ui-warning-text';
    if (['READY', 'COMPLETED', 'DELIVERED', 'CONFIRMED'].includes(state)) return 'text-ui-success-text';
    return 'text-ui-muted';
}

function getStatusLabel(state: string) {
    switch (state) {
        case 'AWAITING_PAYMENT': return 'Payment verification';
        case 'QUEUED': return 'In queue';
        case 'CREATED':
        case 'PENDING': return 'Order received';
        case 'CONFIRMED': return 'Confirmed';
        case 'PREPARING': return 'Preparing';
        case 'OUT_FOR_DELIVERY':
        case 'IN_DELIVERY': return 'Out for delivery';
        default: return state ? state[0] + state.slice(1).toLowerCase().replace(/_/g, ' ') : 'Active';
    }
}

function OrderItems({ items, fallback }: { items?: OrderItem[]; fallback: string }) {
    if (!Array.isArray(items) || !items.length) return <p className="text-sm text-ui-muted">{fallback}</p>;

    return (
        <ul className="space-y-1 text-sm text-ui-muted [overflow-wrap:anywhere]">
            {items.map(item => (
                <li key={item.id}>
                    {item.quantity}× {orderItemName(item)}
                    <OrderOptions summary={item.option_summary} />
                </li>
            ))}
        </ul>
    );
}

function StoreAvatar({ order }: { order: Order }) {
    const store = typeof order.store === 'object' ? order.store : undefined;
    const image = order.store_image || store?.image_url || store?.image;
    return (
        <div className="customer-order-icon size-11" aria-hidden="true">
            {image
                ? <OptimizedImage src={image} alt="" wrapperClassName="size-full" className="size-full object-cover" placeholderType="store" />
                : <Utensils size={19} />}
        </div>
    );
}

function OrderStatus({ state }: { state: string }) {
    return (
        <span className={'customer-order-status ' + statusTone(state)}>
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
            {getStatusLabel(state)}
        </span>
    );
}

const tabs = [
    { id: 'ACTIVE', label: 'Active' },
    { id: 'PAST', label: 'Past' },
    { id: 'RESERVATIONS', label: 'Reservations' },
] as const;

function EmptyOrders({ icon: Icon, title, action }: { icon: LucideIcon; title: string; action?: React.ReactNode }) {
    return (
        <section className="flex min-h-56 flex-col items-center justify-center gap-3 text-center">
            <span className="text-ui-muted" aria-hidden="true"><Icon size={28} /></span>
            <h2 className="customer-order-heading">{title}</h2>
            {action}
        </section>
    );
}

export default function CustomerOrders() {
    const [searchParams, setSearchParams] = useSearchParams();
    const selectedTab = tabs.find(({ id }) => id.toLowerCase() === searchParams.get('tab'))?.id ?? 'ACTIVE';
    const [ratingModalOrder, setRatingModalOrder] = useState<Order | null>(null);
    const [ratingScore, setRatingScore] = useState(0);
    const [ratingComment, setRatingComment] = useState<string>('');
    const [productId, setProductId] = useState(0);
    const [submitted, setSubmitted] = useState<Set<string>>(() => new Set());
    const [submittingRating, setSubmittingRating] = useState(false);

    const navigate = useNavigate();
    const { formatPrice } = useCurrency('base');
    const { addToCart } = useAppStore();

    const active = useInfiniteScroll('/orders/', { exclude_inactive: true });
    const past = useInfiniteScroll('/orders/', { history: true });
    const { refresh: refreshActive } = active;
    const { refresh: refreshPast } = past;
    useEffect(() => {
        const refreshOrders = () => {
            refreshActive();
            refreshPast();
        };
        window.addEventListener('chapuu:orders', refreshOrders);
        return () => window.removeEventListener('chapuu:orders', refreshOrders);
    }, [refreshActive, refreshPast]);

    const booking = useInfiniteScroll('/reservations/', { mine: 1 });
    const { items: reservations, refresh: refreshReservations } = booking;
    useEffect(() => {
        if (selectedTab !== 'RESERVATIONS') return;
        const reload = () => refreshReservations();
        window.addEventListener('chapuu:reservations', reload);
        const timer = setInterval(reload, 30000);
        return () => {
            window.removeEventListener('chapuu:reservations', reload);
            clearInterval(timer);
        };
    }, [selectedTab, refreshReservations]);
    const current = selectedTab === 'ACTIVE' ? active : selectedTab === 'PAST' ? past : booking;
    const [thisMonthOrdersCount, setThisMonthOrdersCount] = useState<number | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        apiClient.get('/orders/', { params: { this_month: true, page_size: 1 }, signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setThisMonthOrdersCount(data?.count ?? data?.length ?? null);
            })
            .catch(() => { /* Leave the optional summary hidden if unavailable. */ });
        return () => controller.abort();
    }, []);

    // Older order responses used status instead of state.
    const stateOf = (order: Order) => (order.state || order.status || '').toUpperCase();
    const isPast = (order: Order) => ['COMPLETED', 'DELIVERED', 'CANCELLED', 'REJECTED', 'EXPIRED', 'REFUNDED'].includes(stateOf(order));
    const orders = selectedTab === 'ACTIVE'
        ? active.items.filter(order => !isPast(order))
        : past.items.filter(isPast);

    const handleReorder = async (order: Order) => {
        if (!order.items || order.items.length === 0) {
            toast.error("No items available to reorder");
            return;
        }
        triggerHaptic(hapticPatterns.medium);
        const storeId = typeof order.store === 'object' ? order.store?.id : order.store ?? order.store_id;
        if (!storeId) return toast.error('Store details are unavailable.');
        const notice = toast.loading('Checking current menu…');
        try {
            // Order history only includes product IDs and names. Get current prices and inventory.
            const [store, menu] = await Promise.all([
                apiClient.get(`/stores/${storeId}/`),
                apiClient.get('/products/', { params: { store: storeId } }),
            ]);
            const products = menu.data?.results ?? menu.data;
            if (!Array.isArray(products)) throw new Error('Current menu is unavailable');
            const items = order.items.map(item => ({
                product: products.find((product: Product) => product.id === item.product?.id),
                quantity: item.quantity,
                selection: item.selected_options ?? {},
                hasSavedOptions: Boolean(item.option_summary?.length),
            }));
            if (items.some(({ product }) => !product || product.is_active === false || product.price == null ||
                (product.requires_inventory && product.stock_quantity === 0))) {
                toast.error('Some items are unavailable. Please review the current menu.', { id: notice });
                return;
            }
            if (items.some(({ product, selection, hasSavedOptions }) =>
                (!Object.keys(selection).length && hasSavedOptions) || !validOptions(product, selection)
            )) {
                toast.error('Some choices are unavailable. Please review the current menu.', { id: notice });
                return;
            }
            let availableCart = useAppStore.getState().cart;
            for (const { product, quantity, selection } of items) {
                const updated = mergeCart(availableCart, { product, quantity, selected_options: selection });
                if (!updated) {
                    toast.error('Some quantities are no longer in stock. Please review the current menu.', { id: notice });
                    return;
                }
                availableCart = updated;
            }
            items.forEach(({ product, quantity, selection }) => addToCart(product, quantity, store.data, selection));
            toast.success('Items added to cart!', { id: notice });
            navigate('/cart');
        } catch {
            toast.error('Could not load the current menu. Try again.', { id: notice });
        }
    };

    const handleOpenRating = (order: Order) => {
        triggerHaptic(hapticPatterns.light);
        setRatingModalOrder(order);
        setProductId(remainingProducts(order, submitted)[0][0]);
        setRatingScore(0);
        setRatingComment('');
    };

    const handleSubmitRating = async () => {
        if (!ratingModalOrder || submittingRating) return;
        if (ratingScore === 0) {
            toast.error('Please select a star rating.');
            return;
        }
        if (!ratingComment.trim()) {
            toast.error("Please add a comment to your review.");
            return;
        }
        setSubmittingRating(true);
        const toastId = toast.loading("Submitting your review...");
        try {
            await apiClient.post('/reviews/', {
                store: typeof ratingModalOrder.store === 'object' ? ratingModalOrder.store?.id : ratingModalOrder.store ?? ratingModalOrder.store_id,
                order: ratingModalOrder.id,
                product: productId,
                rating: ratingScore,
                comment: ratingComment.trim()
            });
            setSubmitted(previous => new Set(previous).add(ratingModalOrder.id + '/' + productId));
            triggerHaptic(hapticPatterns.success);
            toast.success(`Thank you for your product review!`, { id: toastId });
            setRatingModalOrder(null);
            setRatingComment("");
        } catch (err: any) {
            const errorMsg = err.response?.data?.detail || err.response?.data?.comment || "Failed to submit review";
            toast.error(typeof errorMsg === "string" ? errorMsg : "Failed to submit review", { id: toastId });
        } finally {
            setSubmittingRating(false);
        }
    };

    const handleCancelReservation = (id: number) => {
        if (!window.confirm("Are you sure you want to cancel this reservation?")) return;
        const tid = toast.loading("Cancelling reservation...");
        apiClient.post(`/reservations/${id}/cancel/`)
            .then(() => {
                toast.success("Reservation cancelled successfully.", { id: tid });
                refreshReservations();
            })
            .catch(err => {
                const msg = err.response?.data?.error || err.response?.data?.detail || "Could not cancel reservation.";
                toast.error(msg, { id: tid });
            });
    };

    return (
        <div className="customer-order-page space-y-4">
            <header className="flex items-start gap-2">
                <button type="button" onClick={() => navigate(-1)} aria-label="Go back" className="customer-order-button customer-order-button-quiet size-11 !p-0">
                    <ArrowLeft size={19} aria-hidden="true" />
                </button>
                <div className="min-w-0">
                    <h1 className="customer-order-title">Orders</h1>
                    {active.isLoading && active.count == null && thisMonthOrdersCount == null &&
                        <div className="mt-1 h-5 w-40 rounded-full bg-ui-inset motion-safe:animate-pulse" aria-hidden="true" />}
                    {(active.count != null || thisMonthOrdersCount != null) && (
                        <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-ui-muted">
                            {active.count != null && <span>{active.count} active</span>}
                            {thisMonthOrdersCount != null && <span>{thisMonthOrdersCount} this month</span>}
                        </p>
                    )}
                </div>
            </header>

            <div role="group" aria-label="Order categories" className="flex items-center gap-5 sm:gap-8">
                {tabs.map(({ id, label }) => (
                    <button key={id} type="button" aria-pressed={selectedTab === id}
                        onClick={() => {
                            triggerHaptic(hapticPatterns.light);
                            setSearchParams(previous => {
                                const next = new URLSearchParams(previous);
                                if (id === 'ACTIVE') next.delete('tab');
                                else next.set('tab', id.toLowerCase());
                                return next;
                            }, { replace: true });
                        }}
                        className="customer-order-tab"
                    >
                        {label}
                    </button>
                ))}
            </div>

            {current.isLoading && <RowsSkeleton cards label={selectedTab === "RESERVATIONS" ? "Loading reservations" : "Loading orders"} />}
            {current.error && (
                <div role="alert" className="customer-order-panel flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span>Could not load {selectedTab === 'RESERVATIONS' ? 'reservations' : 'orders'}.</span>
                    <button type="button" onClick={current.refresh} className="customer-order-button">Retry</button>
                </div>
            )}

            {!current.isLoading && (!current.error || current.items.length > 0) && (
                selectedTab === 'RESERVATIONS' ? (
                    reservations.length ? (
                        <div className="space-y-3">
                            {reservations.map(res => (
                                <article key={res.id} className="customer-order-panel space-y-4">
                                    <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
                                        <div className="flex min-w-0 gap-3">
                                            <span className="customer-order-icon size-11" aria-hidden="true"><Calendar size={19} /></span>
                                            <div className="min-w-0">
                                                <h2 className="customer-order-heading"><StoreName business={res.store_is_business ?? res.store?.is_business}>{res.store_name || res.store?.name || 'Restaurant table'}</StoreName></h2>
                                                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ui-muted">
                                                    <span>{res.reservation_date || new Date(res.reservation_time).toLocaleDateString()}</span>
                                                    <span>{res.reservation_date ? res.reservation_time : new Date(res.reservation_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                    <span>{res.guest_count ?? res.party_size} guests</span>
                                                </p>
                                            </div>
                                        </div>
                                        <span className={'customer-order-status capitalize ' + statusTone(res.status)}>
                                            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
                                            {res.status.toLowerCase().replace(/_/g, ' ')}
                                        </span>
                                    </div>

                                    {Boolean(res.linked_order?.items?.length) && (
                                        <div className="space-y-1">
                                            <p className="text-sm font-semibold">Meal preorder</p>
                                            <OrderItems items={res.linked_order?.items} fallback="Meal preorder" />
                                        </div>
                                    )}
                                    {res.deposit_amount > 0 && <div className="flex flex-wrap gap-2 [&>p]:w-full">
                                        <p>Table {res.table_number} · TSh {Number(res.deposit_amount).toLocaleString()} deposit</p>
                                        <p>{res.outcome?.toLowerCase().replace(/^./, (c:string) => c.toUpperCase()) || (res.status === 'PENDING' ? (res.reference ? 'Payment under review' : 'Awaiting deposit') :
                                            ['CANCELLED','NO_SHOW'].includes(res.status) ? (res.reference ? 'Awaiting deposit decision' : 'Hold released') : 'Deposit verified')}</p>
                                        {res.status === 'CONFIRMED' && res.verified_at && !res.linked_order && new Date(res.reservation_time).getTime() > Date.now() && (
                                            <Link className="customer-order-button customer-order-button-primary" to={storePath({handle:res.store_handle, id:res.store})}
                                                onClick={() => useAppStore.getState().setActiveReservation({id:res.id, store:res.store, arrival:res.reservation_time})}>
                                                Pre-order food
                                            </Link>
                                        )}
                                        {res.receipt_order && <Link className="customer-order-button" to={'/orders/'+(res.receipt_public_id ?? res.receipt_order)+'/receipt'}>View receipt</Link>}
                                        {res.outcome_note && <p>{res.outcome_note}</p>}
                                        {res.status === 'PENDING' && !res.reference && <Link className="customer-order-button customer-order-button-primary" to={'/reserve?store='+(res.store_public_id ?? res.store)+'&booking='+(res.public_id ?? res.id)}>Pay deposit</Link>}
                                        {res.can_modify && !res.linked_order && res.reference && <Link className="customer-order-button" to={'/reserve?store='+(res.store_public_id ?? res.store)+'&move='+(res.public_id ?? res.id)}>Reschedule</Link>}
                                    </div>}
                                    {res.can_modify && (
                                        <button type="button" onClick={() => handleCancelReservation(res.id)}
                                            className="customer-order-button customer-order-button-quiet !text-ui-error-text">
                                            Cancel reservation
                                        </button>
                                    )}
                                </article>
                            ))}
                        </div>
                    ) : (
                        <EmptyOrders icon={Calendar} title="No reservations yet" action={<Link to="/?view=restaurants" className="customer-order-button customer-order-button-primary">Find a restaurant</Link>} />
                    )
                ) : orders.length ? (
                    <div className="space-y-3">
                        {orders.map(order => {
                            const state = stateOf(order);
                            const phone = order.store_phone || order.store?.phone;
                            const date = order.created_at && new Date(order.created_at).toLocaleDateString(undefined, {
                                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                            });

                            return (
                                <article key={order.id} className="customer-order-panel space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex min-w-0 gap-3">
                                            <StoreAvatar order={order} />
                                            <div className="min-w-0">
                                                <h2 className="customer-order-heading"><StoreName business={order.store_is_business ?? order.store?.is_business}>{order.store_name || order.store?.name || 'Restaurant'}</StoreName></h2>
                                                <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ui-muted">
                                                    <span>Order {order.code ?? order.id}</span>
                                                    {date && <span>{date}</span>}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="max-w-[40%] shrink-0"><OrderStatus state={state} /></div>
                                    </div>

                                    <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-2">
                                        <OrderItems items={order.items} fallback="Custom order" />
                                        <p aria-label="Order total" className="text-base font-semibold tabular-nums">{formatPrice(order.total_amount)}</p>
                                    </div>

                                    <div className="customer-order-actions flex flex-wrap items-center gap-2">
                                        {selectedTab === 'ACTIVE' ? (
                                            <>
                                                <Link to={'/order/track/' + (order.public_id ?? order.id)} className="customer-order-button customer-order-button-primary">
                                                    Track order <ArrowRight size={16} aria-hidden="true" />
                                                </Link>
                                                {phone && <a href={'tel:' + phone} className="customer-order-button">
                                                    <Phone size={16} aria-hidden="true" /> Call store
                                                </a>}
                                                <Link to="/faq" aria-label="Get help" title="Get help" className="customer-order-button customer-order-button-quiet min-w-11">
                                                    <HelpCircle size={17} aria-hidden="true" /><span className="hidden sm:inline">Get help</span>
                                                </Link>
                                            </>
                                        ) : (
                                            <>
                                                <button type="button" onClick={() => handleReorder(order)} className="customer-order-button customer-order-button-primary">
                                                    <RotateCcw size={16} aria-hidden="true" /> Reorder
                                                </button>
                                                {state === 'COMPLETED' && remainingProducts(order, submitted).length > 0 && (
                                                    <button type="button" onClick={() => handleOpenRating(order)} className="customer-order-button">
                                                        <ReviewStar size={16} /> Rate
                                                    </button>
                                                )}
                                                <Link to={'/order/details/' + (order.public_id ?? order.id)} className="customer-order-button customer-order-button-quiet">
                                                    View details <ChevronRight size={16} aria-hidden="true" />
                                                </Link>
                                            </>
                                        )}
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                ) : selectedTab === 'ACTIVE' ? (
                    <EmptyOrders icon={ShoppingBag} title="No active orders" action={<Link to="/" className="customer-order-button customer-order-button-primary">Explore menus</Link>} />
                ) : (
                    <EmptyOrders icon={Receipt} title="No past orders yet" />
                )
            )}

            {current.hasMore && (
                <InfiniteScrollTrigger loadMore={current.loadMore} hasMore={current.hasMore}
                    isLoading={current.isLoading} isLoadingMore={current.isLoadingMore} />
            )}

            {ratingModalOrder && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
                    <div role="dialog" aria-modal="true" aria-labelledby="customer-order-rating-title"
                        className="customer-order-panel max-h-[calc(100dvh-2rem)] w-full max-w-sm space-y-4 overflow-y-auto">
                        <div>
                            <h2 id="customer-order-rating-title" className="customer-order-heading">Rate a product</h2>
                            <ReviewProduct products={remainingProducts(ratingModalOrder, submitted)} value={productId}
                                onChange={id => { setProductId(id); setRatingScore(0); setRatingComment(''); }} />
                        </div>
                        <ReviewRatingPicker value={ratingScore} onChange={score => {
                            triggerHaptic(hapticPatterns.light);
                            setRatingScore(score);
                        }} />
                        <textarea value={ratingComment} onChange={(e) => setRatingComment(e.target.value)}
                            aria-label="Review comment" placeholder="Add a comment"
                            className="customer-order-input" rows={3} />
                        <div className="customer-review-actions">
                            <button type="button" onClick={() => setRatingModalOrder(null)} className="customer-order-button">Cancel</button>
                            <button type="button" onClick={handleSubmitRating} disabled={submittingRating} className="customer-order-button customer-order-button-primary">Submit review</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
