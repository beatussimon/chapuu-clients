import { StoreName } from '../components/SellerBadge';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, Calendar, Check, CheckCircle2, ChefHat, Clock, ListOrdered, MapPin, Power, Printer, X } from 'lucide-react';
import { formatPriceStatic } from '../utils/useCurrency';
import OrderOptions from '../components/OrderOptions';
import { orderItemName } from '../utils/orderItems';
import './SellerKitchen.css';

const orderStates = {
    PAID: ['Paid', 'info'],
    QUEUED: ['Queued', 'info'],
    PREPARING: ['Preparing', 'warning'],
    READY: ['Ready', 'success'],
};

const fulfillmentLabels = {
    DELIVERY: 'Delivery',
    DINE_IN: 'Dine-in',
    PICKUP: 'Pickup',
    RESERVATION: 'Reservation',
    TAKEAWAY: 'Takeaway',
};

const formatTime = (time) => new Date(time).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
});

function OrderAge({ createdAt, now }) {
    const time = Date.parse(createdAt);
    if (!Number.isFinite(time)) return null;

    const minutes = Math.max(0, Math.floor((now - time) / 60000));
    let label = 'Just now';
    if (minutes >= 1440) label = `${Math.floor(minutes / 1440)}d ago`;
    else if (minutes >= 60) label = `${Math.floor(minutes / 60)}h ${minutes % 60}m ago`;
    else if (minutes > 0) label = `${minutes}m ago`;

    return <time dateTime={createdAt} title={formatTime(createdAt)}>{label}</time>;
}

function Status({ children, tone = 'neutral' }) {
    return <span className={`kitchen-status kitchen-tone-${tone}`}>{children}</span>;
}

export function CountdownTimer({ targetTime }) {
    const [timeLeft, setTimeLeft] = useState('');

    useEffect(() => {
        const updateTimer = () => {
            const diff = new Date(targetTime) - new Date();
            if (diff <= 0) {
                setTimeLeft('Start prep now');
                return;
            }
            const hours = Math.floor(diff / 3600000);
            const minutes = Math.floor((diff % 3600000) / 60000);
            const seconds = Math.floor((diff % 60000) / 1000);
            const hoursLabel = hours > 0 ? `${hours}h ` : '';
            const minutesLabel = minutes > 0 || hours > 0 ? `${minutes}m ` : '';
            setTimeLeft(`${hoursLabel}${minutesLabel}${seconds}s`);
        };

        updateTimer();
        const timer = setInterval(updateTimer, 1000);
        return () => clearInterval(timer);
    }, [targetTime]);

    return <span>{timeLeft}</span>;
}

export function OrderAllergy({ order }) {
    if (!order.allergy_note) return null;
    return (
        <div role="note" className="kitchen-alert kitchen-tone-warning print:hidden">
            <AlertTriangle size={16} aria-hidden="true" />
            <div className="min-w-0 [overflow-wrap:anywhere]">
                <strong className="block">Customer allergy</strong>
                <bdi>{order.allergy_note}</bdi>
            </div>
        </div>
    );
}

function OrderItems({ order, onItemReady }) {
    const items = Array.isArray(order.items) ? order.items : [];
    const customItems = Array.isArray(order.pos_custom_items) ? order.pos_custom_items : [];
    if (!items.length && !customItems.length) return null;

    return (
        <ul className="kitchen-items" aria-label="Order items">
            {items.map(item => (
                <li key={item.id}>
                    <span className="kitchen-item-quantity">{item.quantity}×</span>
                    <div className="min-w-0">
                        <span className={item.is_ready ? 'kitchen-item-ready' : undefined}>{orderItemName(item)}</span>
                        <OrderOptions summary={item.option_summary} className="text-ui-muted" />
                    </div>
                    {onItemReady && !item.is_ready && (
                        <button type="button" className="kitchen-button kitchen-item-action" onClick={() => onItemReady(order.id, item.id)}
                            aria-label={`Mark ${orderItemName(item)} ready`}>
                            Ready
                        </button>
                    )}
                </li>
            ))}
            {customItems.map((item, index) => (
                <li key={`custom-${index}`}>
                    <span className="kitchen-item-quantity">{item.quantity}×</span>
                    <span>{item.name} <small>POS item</small></span>
                </li>
            ))}
        </ul>
    );
}

export function OrderPrintCustomer({ order }) {
    const name = order.customer_display_name || order.customer_name;
    const phone = order.customer_phone || order.customer_contact;
    if (!name && !phone) return null;

    return (
        <div className="order-print-customer">
            {name && <strong>{name}</strong>}
            {phone && <span>{phone}</span>}
        </div>
    );
}

export function KitchenOrderCard({ order, action, now, isSelected, onSelect, onItemReady, onEditFee, onPrint }) {
    const [status, tone] = orderStates[order.state] ?? [order.state, 'neutral'];
    const directionsDestination = order.delivery_latitude && order.delivery_longitude
        ? `${order.delivery_latitude},${order.delivery_longitude}`
        : order.delivery_location || '';

    return (
        <article className="kitchen-ticket" data-selected={isSelected || undefined} aria-label={`Order ${order.code ?? order.id}`}>
            <header className="kitchen-ticket-header">
                <div className="kitchen-ticket-heading">
                    <h4>{order.code ?? order.id}</h4>
                    <div className="kitchen-ticket-meta">
                        <OrderAge createdAt={order.created_at} now={now} />
                        <Status tone={tone}>{status}</Status>
                    </div>
                </div>
                <label className="kitchen-select">
                    <input type="checkbox" checked={isSelected} onChange={onSelect} aria-label={`Select order ${order.code ?? order.id}`} />
                    <span aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
                </label>
            </header>
            {order.is_locked && (
                <div className="kitchen-alert kitchen-tone-error"><AlertTriangle size={16} /> Locked after 5 failed PIN attempts</div>
            )}
            {order.delivery_fee_status === 'RENEGOTIATE' && (
                <div className="kitchen-alert kitchen-tone-warning"><AlertTriangle size={16} /> Customer requested a different delivery fee</div>
            )}
            <div className="kitchen-ticket-summary">
                {order.fulfillment_mode && <span>{fulfillmentLabels[order.fulfillment_mode] ?? order.fulfillment_mode}</span>}
                <strong>{formatPriceStatic(order.total_amount)}</strong>
                {order.store_name && <span className="kitchen-store-name"><StoreName business={order.store_is_business}>{order.store_name}</StoreName></span>}
                {order.delivery_fee > 0 && <span className="kitchen-fee">Delivery fee {formatPriceStatic(order.delivery_fee)}</span>}
            </div>
            {order.reservation_time && (
                <div className="kitchen-alert kitchen-tone-info">
                    <Calendar size={16} />
                    <span>Reserved {formatTime(order.reservation_time)} · <CountdownTimer targetTime={order.reservation_time} /></span>
                </div>
            )}
            {order.scheduled_time && (
                <div className="kitchen-alert kitchen-tone-info"><Clock size={16} /> Scheduled for {formatTime(order.scheduled_time)}</div>
            )}
            <OrderAllergy order={order} />
            <OrderItems order={order} onItemReady={onItemReady} />
            {order.delivery_location && (
                <div className="kitchen-delivery">
                    <div><MapPin size={15} /> {order.delivery_location}</div>
                    {order.delivery_directions && <p>{order.delivery_directions}</p>}
                    {!onPrint && order.customer_phone && <p>Phone {order.customer_phone}</p>}
                    <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(directionsDestination)}`}
                        target="_blank" rel="noopener noreferrer">Directions</a>
                </div>
            )}
            {onEditFee && <button type="button" className="kitchen-button" onClick={() => onEditFee(order)}>Edit delivery fee</button>}
            {(action || onPrint) && (
                <footer className="kitchen-ticket-footer">
                    {action && <button type="button" className="kitchen-button kitchen-primary" onClick={action.run}>{action.label}</button>}
                    {onPrint && (
                        <div className="kitchen-print-action">
                            <button type="button" className="kitchen-button kitchen-print" onClick={() => onPrint(order)}
                                aria-label={`Print packaging slip for order ${order.code ?? order.id}`} title="Print packaging slip">
                                <Printer size={18} aria-hidden="true" />
                            </button>
                            <OrderPrintCustomer order={order} />
                        </div>
                    )}
                </footer>
            )}
        </article>
    );
}

function ScheduledOrderCard({ order, isShop, now, onStartNow, onRespondReschedule }) {
    return (
        <article className="kitchen-ticket" aria-label={`Order ${order.code ?? order.id}`}>
            <header className="kitchen-ticket-header">
                <div className="kitchen-ticket-heading">
                    <h4>{order.code ?? order.id}</h4>
                    <div className="kitchen-ticket-meta">
                        <OrderAge createdAt={order.created_at} now={now} />
                        <Status tone="info">Scheduled</Status>
                    </div>
                </div>
            </header>
            {order.reschedule_status === 'PENDING' && (
                <div className="kitchen-reschedule kitchen-tone-warning">
                    <strong>Reschedule requested</strong>
                    <span>{formatTime(order.reschedule_requested_time)}</span>
                    <div className="kitchen-selection-actions">
                        <button type="button" className="kitchen-button" onClick={() => onRespondReschedule(order.id, false)}>Reject</button>
                        <button type="button" className="kitchen-button" onClick={() => onRespondReschedule(order.id, true)}>Approve</button>
                    </div>
                </div>
            )}
            <button type="button" className="kitchen-button kitchen-primary" onClick={() => onStartNow(order.id)}>
                {isShop ? 'Mark Ready Now' : 'Start Cooking Now'}
            </button>
            <div className="kitchen-ticket-summary">
                <span>{fulfillmentLabels[order.fulfillment_mode] ?? order.fulfillment_mode}</span>
                <span>{formatTime(order.scheduled_time)}</span>
                <span className="kitchen-store-name">Prep starts in <CountdownTimer targetTime={order.scheduled_start_time} /></span>
            </div>
            <OrderAllergy order={order} />
            <OrderItems order={order} />
        </article>
    );
}

export default function SellerKitchen({
    store, isShop, loading, syncFailed, onRetry, reservations, queued, preparing, ready, scheduled, renderOrder,
    manager, selectedCount, onClearSelection, onBulkAdvance, onToggleStore, onToggleKitchen, onStartNow, onRespondReschedule,
}) {
    const [filter, setFilter] = useState('all');
    const [now, setNow] = useState(Date.now);
    const boardRef = useRef(null);
    const selectionBarRef = useRef(null);
    const paused = store?.kitchen_settings?.is_kitchen_paused;

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(timer);
    }, []);

    const hasSelection = selectedCount > 0;
    useLayoutEffect(() => {
        const board = boardRef.current;
        const bar = selectionBarRef.current;
        if (!board || !bar) return;

        const resize = () => board.style.setProperty('--kitchen-selection-height', `${Math.ceil(bar.getBoundingClientRect().height)}px`);
        const observer = new ResizeObserver(resize);
        resize();
        observer.observe(bar);
        return () => {
            observer.disconnect();
            board.style.removeProperty('--kitchen-selection-height');
        };
    }, [hasSelection]);

    const stages = [
        { id: 'reservations', label: 'Reservations', icon: Calendar, orders: reservations, empty: 'No reservations' },
        ...(!isShop || queued.length ? [{ id: 'queued', label: 'Queue', icon: ListOrdered, orders: queued, empty: 'No queued orders' }] : []),
        { id: 'preparing', label: 'Preparing', icon: ChefHat, orders: preparing, empty: 'No orders in prep' },
        { id: 'ready', label: 'Ready to dispatch', icon: CheckCircle2, orders: ready, empty: 'No orders to dispatch' },
        { id: 'scheduled', label: 'Scheduled', icon: Clock, orders: scheduled, empty: 'No upcoming scheduled orders' },
    ];
    const selectedStage = stages.find(stage => stage.id === filter);
    const currentFilter = selectedStage?.id ?? 'all';
    const total = stages.reduce((count, stage) => count + stage.orders.length, 0);
    const activeStages = stages.filter(stage => stage.orders.length || loading);
    const visibleStages = selectedStage ? [selectedStage] : [
        ...activeStages.filter(stage => stage.id === 'scheduled'),
        ...activeStages.filter(stage => stage.id !== 'scheduled'),
    ];
    const boardEmpty = !loading && !(selectedStage ? selectedStage.orders.length : total);

    return (
        <section className="seller-kitchen" ref={boardRef} data-selection={hasSelection || undefined} data-shop={isShop || undefined}>
            {manager && store && (
                <section className="kitchen-operations" aria-label="Store controls">
                    <div className="kitchen-control">
                        <Status tone={store.is_open ? 'success' : 'error'}><span className="kitchen-status-dot" />{store.is_open ? 'Store open' : 'Store closed'}</Status>
                        <button type="button" className="kitchen-button" onClick={onToggleStore}><Power size={16} />{store.is_open ? 'Close store' : 'Open store'}</button>
                    </div>
                    {!isShop && (
                        <div className="kitchen-control">
                            <Status tone={paused ? 'warning' : 'success'}><span className="kitchen-status-dot" />{paused ? 'Kitchen paused' : 'Kitchen active'}</Status>
                            <button type="button" className="kitchen-button" onClick={onToggleKitchen}><Clock size={16} />{paused ? 'Resume kitchen' : 'Pause kitchen'}</button>
                        </div>
                    )}
                </section>
            )}
            <section className="kitchen-board" aria-labelledby="kitchen-board-title">
                <div className="kitchen-board-header">
                    <h2 id="kitchen-board-title">Order board</h2>
                    <select className="kitchen-stage-picker" aria-label="Filter orders by stage"
                        value={currentFilter} onChange={event => setFilter(event.target.value)}>
                        <option value="all">All stages</option>
                        {stages.map(stage => (
                            <option key={stage.id} value={stage.id}>
                                {stage.id === 'ready' ? 'Ready' : stage.label} {!loading && !syncFailed && `(${stage.orders.length})`}
                            </option>
                        ))}
                    </select>
                    <div className="kitchen-filters" role="group" aria-label="Filter orders by stage">
                        <button type="button" aria-pressed={currentFilter === 'all'} onClick={() => setFilter('all')}>All stages</button>
                        {stages.map(stage => (
                            <button key={stage.id} type="button" aria-pressed={currentFilter === stage.id} onClick={() => setFilter(stage.id)}>
                                {stage.id === 'ready' ? 'Ready' : stage.label}
                                {!loading && !syncFailed && <span aria-hidden="true"> {stage.orders.length}</span>}
                            </button>
                        ))}
                    </div>
                </div>
                {loading && <p className="sr-only" role="status">Loading orders</p>}
                {syncFailed && (
                    <div role="alert" className="kitchen-sync-error">
                        <span>{total ? 'Orders may be out of date.' : 'Could not load orders.'}</span>
                        <button type="button" className="kitchen-button" onClick={onRetry}>Retry</button>
                    </div>
                )}
                <div className="kitchen-grid" aria-busy={loading} data-filtered={visibleStages.length === 1 || undefined}>
                    {boardEmpty && !syncFailed && (
                        <div className="kitchen-board-empty" role="status">
                            <ListOrdered size={32} strokeWidth={1.5} aria-hidden="true" />
                            <h3>{selectedStage?.empty ?? 'No active orders'}</h3>
                            {selectedStage ? (
                                <button type="button" className="kitchen-button" onClick={() => setFilter('all')}>View all stages</button>
                            ) : (
                                <p>{store?.is_open === false ? 'The store is closed. Open it when you’re ready to take orders.' : 'New orders and reservations will appear here.'}</p>
                            )}
                        </div>
                    )}
                    {!boardEmpty && visibleStages.map(({ id, label, icon, orders }) => {
                        const Icon = icon;
                        return (
                            <section key={id} className="kitchen-lane" aria-labelledby={`kitchen-stage-${id}`}
                                data-scheduled={id === 'scheduled' || undefined}>
                                <header className="kitchen-lane-header">
                                    <Icon size={18} className="kitchen-lane-icon" aria-hidden="true" />
                                    <h3 id={`kitchen-stage-${id}`}>{label}</h3>
                                    {!loading && <span className="kitchen-lane-count" aria-label={`${orders.length} orders`}>{orders.length}</span>}
                                </header>
                                {loading ? (
                                    <div className="kitchen-skeleton" aria-hidden="true"><span /><span /><span /></div>
                                ) : (
                                    <div className="kitchen-lane-orders">
                                        {orders.map(order => id === 'scheduled'
                                            ? <ScheduledOrderCard key={order.id} order={order} now={now} isShop={isShop}
                                                onStartNow={onStartNow} onRespondReschedule={onRespondReschedule} />
                                            : renderOrder(order, now, id === 'preparing'))}
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </div>
            </section>
            {hasSelection && (
                <div className="kitchen-selection" ref={selectionBarRef} role="group" aria-label="Bulk order actions">
                    <strong role="status">{selectedCount} {selectedCount === 1 ? 'order' : 'orders'} selected</strong>
                    <button type="button" className="kitchen-button kitchen-clear" aria-label="Clear order selection" onClick={() => {
                        const board = boardRef.current;
                        const returnTarget = board?.querySelector('.kitchen-select input:checked')
                            ?? board?.querySelector('.kitchen-filters [aria-pressed="true"]');
                        onClearSelection();
                        returnTarget?.focus();
                    }}><X size={19} /></button>
                    <div className="kitchen-selection-actions">
                        {!isShop && <button type="button" className="kitchen-button" onClick={() => onBulkAdvance('PREPARING')}>Start Prep</button>}
                        <button type="button" className="kitchen-button kitchen-primary" onClick={() => onBulkAdvance('READY')}>Mark Ready</button>
                        {manager && <button type="button" className="kitchen-button" onClick={() => onBulkAdvance('COMPLETED')}>Complete All</button>}
                    </div>
                </div>
            )}
        </section>
    );
}
