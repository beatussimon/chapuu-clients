import { disposeSocket } from '../utils/liveSocket';
import { StoreName } from './SellerBadge';
import { FloatingOrder } from './OrderMotion';
import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { Bell, Check, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient, { getWebSocketURL } from '../api/client';

const chime = new Audio('/media/sounds/chapuunotification.mp3');
chime.preload = 'auto';
chime.volume = 0.2;

function announce(key, event, notice) {
    // One audible alert per burst, including when two tabs receive the same signal.
    const play = async () => {
        const saved = JSON.parse(localStorage.getItem(key + ':sound') || '{}');
        if (event <= (saved.event || 0) && notice <= (saved.notice || 0)) return;
        chime.currentTime = 0;
        try {
            await chime.play();
        } catch {
            // Leave the alert available to another tab if autoplay is blocked here.
            return;
        }
        localStorage.setItem(key + ':sound', JSON.stringify({
            event: Math.max(event, saved.event || 0), notice: Math.max(notice, saved.notice || 0),
        }));
    };
    if (navigator.locks) navigator.locks.request(key, play);
    else play();
}

const labels = {
    AWAITING_PAYMENT: 'Awaiting payment', PAID: 'Payment confirmed', QUEUED: 'In the queue',
    PREPARING: 'In preparation', READY: 'Ready', OUT_FOR_DELIVERY: 'Out for delivery',
    COMPLETED: 'Completed', CANCELLED: 'Cancelled', EXPIRED: 'Expired', REFUNDED: 'Refunded',
};
const closed = ['COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUNDED'];
const notify = name => window.dispatchEvent(new Event('chapuu:' + name));

function merchantLink(row) {
    const section = ['CREATED', 'AWAITING_PAYMENT'].includes(row.new_state) ? 'ACCOUNTING'
        : row.order__fulfillment_mode === 'DELIVERY' && ['READY', 'OUT_FOR_DELIVERY'].includes(row.new_state)
            ? 'DELIVERY' : 'KITCHEN';
    return '/seller?section=' + section;
}

export default function NotificationCenter({ accountId, bellHost, workspace, merchant, setLiveOrderAccount }) {
    const { pathname } = useLocation();
    const key = 'chapuu:inbox:' + accountId;
    const noticesOnly = workspace === '/admin' || workspace === '/staff-portal';
    const [seen, setSeen] = useState(() => Number(localStorage.getItem(key)));
    const [feed, setFeed] = useState({ notices: [], events: [] });
    const dialog = useRef(null);
    const [saving, setSaving] = useState(false);
    const latest = feed.events[0]?.id || 0;
    const count = feed.notices.length + feed.events.filter(e => !e.own_action && e.id > seen).length;

    useEffect(() => {
        let stopped = false, socket, retry, timer, request, previous, noticeIds, highestNotice;
        async function refresh() {
            if (stopped) return;
            request?.abort();
            const current = request = new AbortController();
            try {
                const { data } = await apiClient.get('/notices/inbox/', { signal: current.signal });
                if (current.signal.aborted) return;
                if (noticesOnly) data.events = [];
                setLiveOrderAccount(data.has_live_order ? accountId : null);
                const newest = data.events[0]?.id || 0;
                // Start at the current position on a new device instead of alerting for old orders.
                if (localStorage.getItem(key) === null) {
                    localStorage.setItem(key, String(newest));
                    setSeen(newest);
                }
                const lastOrder = previous;
                previous = newest;
                if (workspace !== '/delivery' && lastOrder !== undefined && lastOrder !== newest) notify('orders');
                const ids = data.notices.map(n => n.id).join(',');
                if (noticeIds !== undefined && noticeIds !== ids) notify('notices');
                noticeIds = ids;
                // Keep only the latest state per order, even after a burst of kitchen updates.
                const orders = new Set();
                data.events = data.events.filter(event => {
                    if (orders.has(event.order_id)) return false;
                    orders.add(event.order_id);
                    return true;
                });
                const notice = Math.max(0, ...data.notices.map(n => n.id));
                const event = data.events.find(e => !e.own_action && e.id > lastOrder);
                if (lastOrder !== undefined && (event || notice > highestNotice)) {
                    announce(key, event?.id || 0, notice > highestNotice ? notice : 0);
                }
                highestNotice = Math.max(highestNotice || 0, notice);
                setFeed(data);
            } catch (error) {
                if (!current.signal.aborted) console.warn('Inbox refresh failed', error.message);
            }
        }
        function schedule() {
            clearTimeout(timer);
            timer = setTimeout(refresh, 180);
        }
        function connect() {
            if (stopped) return;
            socket = new WebSocket(getWebSocketURL('/ws/inbox/'));
            socket.onmessage = event => {
                const { type } = JSON.parse(event.data);
                if (type === 'reservations') notify('reservations');
                if (type === 'orders' && workspace === '/delivery') notify('orders');
                schedule();
            };
            socket.onopen = schedule;
            socket.onclose = () => { if (!stopped) retry = setTimeout(connect, 10000); };
        }
        function sync(event) {
            if (event.key === key) setSeen(Number(event.newValue));
        }
        refresh();
        retry = setTimeout(connect, 0);
        const poll = setInterval(refresh, 30000);
        window.addEventListener('storage', sync);
        window.addEventListener('chapuu:inbox', schedule);
        document.addEventListener('visibilitychange', schedule);
        return () => {
            stopped = true;
            request?.abort();
            clearTimeout(retry);
            clearTimeout(timer);
            clearInterval(poll);
            disposeSocket(socket);
            window.removeEventListener('storage', sync);
            window.removeEventListener('chapuu:inbox', schedule);
            document.removeEventListener('visibilitychange', schedule);
        };
    }, [accountId, key, setLiveOrderAccount, workspace, noticesOnly]);

    function readOrders() {
        if (latest <= seen) return;
        localStorage.setItem(key, String(latest));
        setSeen(latest);
    }

    async function markRead(id) {
        setSaving(true);
        try {
            await apiClient.post('/notices/' + id + '/mark_as_read/');
            setFeed(prev => ({ ...prev, notices: prev.notices.filter(n => n.id !== id) }));
            notify('notices');
            notify('inbox');
        } catch {
            toast.error('Could not mark notification as read. Try again.');
        } finally {
            setSaving(false);
        }
    }

    const groups = [
        { title: 'Notices', rows: feed.notices },
        { title: workspace === '/delivery' ? 'Delivery queue' : 'Order updates', rows: feed.events },
    ];
    const open = () => { dialog.current.showModal(); readOrders(); };
    return <>
        {bellHost && createPortal(
            <button type="button" data-unread={count > 0} className="relative grid size-10 place-items-center rounded-full text-ui-text hover:bg-ui-inset"
                aria-label={count ? 'Notifications, ' + count + ' unread' : 'Notifications'}
                aria-haspopup="dialog" onClick={open}>
                <Bell size={20} />
                {count > 0 && <span className="absolute -right-1 -top-0.5 min-w-4 rounded-full bg-emerald-700 px-1 text-xs font-bold leading-4 text-white">{count > 99 ? '99+' : count}</span>}
            </button>, bellHost)}
        {!workspace && !merchant && Array.isArray(feed.live_orders) && feed.live_orders.length > 0 &&
            (['/', '/favorites', '/search', '/menu'].includes(pathname) || pathname.startsWith('/collections/')) &&
            <FloatingOrder orders={feed.live_orders} more={feed.more_live_orders} />}
        {!workspace && !(merchant && bellHost) && count > 0 && !pathname.startsWith('/products/') &&
            <button type="button" className="inbox-bubble no-print" aria-label={'Notifications, ' + count + ' unread'}
                aria-haspopup="dialog" onClick={open}>
                <Bell size={22} /><span>{count > 99 ? '99+' : count}</span>
            </button>}
        <dialog ref={dialog} aria-labelledby="inbox-heading" className="inbox-list bg-ui-panel text-ui-text"
            onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
            <div className="px-5 pb-5">
                <div className="sticky top-0 flex items-center justify-between bg-ui-panel py-2">
                    <h2 id="inbox-heading" className="text-lg font-bold">Notifications</h2>
                    <button type="button" aria-label="Close notifications" className="grid size-11 place-items-center rounded-full hover:bg-ui-inset" onClick={() => dialog.current.close()}><X size={20} /></button>
                </div>
                {!feed.notices.length && !feed.events.length && <p className="py-4 text-ui-muted">You're all caught up.</p>}
                {groups.map(({ title, rows }) => rows.length > 0 && <section key={title} className="mb-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-ui-muted">{title}</h3>
                    {rows.map(row => {
                    const date = <time className="text-xs text-ui-muted" dateTime={row.created_at}>{new Date(row.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>;
                    return row.order_id ?
                        <Link key={'order-' + row.id} to={merchant ? merchantLink(row) : workspace || '/order/' + (closed.includes(row.new_state) ? 'details/' : 'track/') + (row.order_public_id ?? row.order_id)}
                            onClick={() => dialog.current.close()} className="block py-2.5 text-sm hover:underline">
                            <div className="flex flex-wrap items-center justify-between gap-1"><strong>Order {row.order_code ?? row.order_id}</strong>
                                <span className={'text-xs font-semibold ' + (['READY','COMPLETED','PAID'].includes(row.new_state) ? 'text-ui-success-text' : ['CANCELLED','EXPIRED'].includes(row.new_state) ? 'text-ui-error-text' : 'text-ui-muted')}>{labels[row.new_state] || row.new_state}</span></div>
                            <p className="text-ui-muted"><StoreName business={row.store_is_business}>{row.order__store__name}</StoreName></p>{date}
                        </Link> :
                        <article key={row.id} className="py-3 text-sm">
                            <strong>{row.title}</strong>
                            <p className="mt-1 whitespace-pre-wrap">{row.message}</p>
                            <div className="flex items-center justify-between gap-2">{date}
                                <button type="button" disabled={saving} onClick={() => markRead(row.id)} className="flex min-h-11 items-center gap-1 rounded-full font-semibold"><Check size={16} />Mark read</button>
                            </div>
                        </article>;
                    })}
                </section>)}
            </div>
        </dialog>
    </>;
}
