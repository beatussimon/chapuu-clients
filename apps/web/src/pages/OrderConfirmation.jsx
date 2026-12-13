import { useCanonicalOrder } from '../hooks/useCanonicalOrder';
import { OrderArt } from '../components/OrderMotion';
import { useState, useEffect } from 'react';
import { useParams, Link, Navigate, useLocation } from 'react-router-dom';
import apiClient from '../api/client';
import { Copy, ArrowRight, Send } from 'lucide-react';
import { useCurrency } from '../utils/useCurrency';
import { orderItemName, orderOptionLines } from '../utils/orderItems';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';

export default function OrderConfirmation() {
    const { id } = useParams();
    const { state } = useLocation();
    const received = String(state?.received) === id;
    const landing = received ? state.landing : null;
    const [order, setOrder] = useState(null);
    useCanonicalOrder(id, order);
    const [loading, setLoading] = useState(true);
    const { formatPrice } = useCurrency('base');

    useEffect(() => {
        let request;
        function load() {
            request?.abort();
            const controller = request = new AbortController();
            apiClient.get('/orders/' + id + '/', { signal: controller.signal })
                .then(res => {
                    if (!controller.signal.aborted) setOrder(res.data);
                })
                .catch(() => {
                    if (!controller.signal.aborted) toast.error('Failed to refresh order details');
                })
                .finally(() => {
                    if (!controller.signal.aborted) setLoading(false);
                });
        }
        load();
        window.addEventListener('chapuu:orders', load);
        return () => {
            request.abort();
            window.removeEventListener('chapuu:orders', load);
        };
    }, [id]);

    if (!order || (String(order.id) !== id && order.public_id !== id)) {
        return <section role="status" className="mx-auto flex max-w-md flex-col items-center py-8 text-center text-ui-text sm:py-14">
            {received && <OrderArt kind="done" landing={landing} />}
            <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
                {received ? 'Order received' : loading ? 'Loading order…' : 'Order unavailable'}
            </h1>
            {received && state?.code && <p className="mt-2 text-sm">Order {state.code}</p>}
            {!loading && <Link className="mt-4 underline" to="/orders">View your orders</Link>}
        </section>;
    }

    if (['COMPLETED', 'CANCELLED', 'EXPIRED', 'REFUNDED'].includes(order.state)) {
        return <Navigate replace to={'/order/details/' + (order.public_id ?? order.id)} />;
    }
    const pending = !order.is_instant_payment && ['CREATED', 'AWAITING_PAYMENT'].includes(order.state);
    const itemsText = (Array.isArray(order.items) ? order.items : []).map(item => {
        const options = orderOptionLines(item.option_summary);
        const name = `${item.quantity}× ${orderItemName(item)}`;
        return options.length ? `${name} (${options.join(' / ')})` : name;
    }).join(', ');

    const getConfirmationMessage = () => {
        let msg = `Hello, I just placed Order ${order.code ?? order.id} on Chapuu for ${formatPrice(order.total_amount)}.\n\nItems: ${itemsText}\n`;

        if (order.fulfillment_mode === 'RESERVATION') {
            const formattedResTime = order.reservation_time
                ? new Date(order.reservation_time).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                : 'TBD';
            msg += `Fulfillment: TABLE RESERVATION\nTable: ${order.table_number || 'TBD'}\nGuests: ${order.reservation_guest_count || 1}\nTime: ${formattedResTime}\n`;
        } else if (order.scheduled_time) {
            const formattedSchedTime = new Date(order.scheduled_time).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            msg += `Fulfillment: SCHEDULED ${order.fulfillment_mode}\nExpected Time: ${formattedSchedTime}\n`;
        } else {
            msg += `Fulfillment: STANDARD ${order.fulfillment_mode}\n`;
        }
        if (order.payment_message) {
            msg += `\nPayment reference: ${order.payment_message}`;
        } else {
            msg += `\nMy receipt is attached to the order.`;
        }
        return msg;
    };

    const confirmationMessage = getConfirmationMessage();


    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(confirmationMessage);
            toast.success('Message copied');
        } catch {
            toast.error('Select the message to copy it manually.');
        }
    };

    const handleSendSMS = () => {
        triggerHaptic(hapticPatterns.medium);

        // 1. Sanitize phone number (remove spaces, dashes, etc., keep +)
        const rawPhone = order.store_phone || '';
        const sanitizedPhone = rawPhone.replace(/[^\d+]/g, '');

        if (!sanitizedPhone) {
            toast.error("Seller phone number not found.");
            return;
        }

        // 2. Detect platform for correct body separator
        // iOS uses &body= while Android/Desktop use ?body=
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const separator = isIOS ? '&' : '?';

        const smsUri = `sms:${sanitizedPhone}${separator}body=${encodeURIComponent(confirmationMessage)}`;

        // 3. Trigger redirect
        window.location.href = smsUri;
    };

    return (
        <section className="om-ready no-print mx-auto flex w-full max-w-md flex-col items-center py-8 text-center text-ui-text sm:py-14">
            <OrderArt kind="done" landing={landing} />
            <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Order received</h1>
            <p className="mt-2 text-ui-muted">
                Order <strong className="text-ui-text">{order.code ?? order.id}</strong> · {formatPrice(order.total_amount)}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ui-muted">
                {order.is_instant_payment ? 'Paid in person.' : pending
                    ? 'Your receipt was sent to the store. Payment confirmation is pending.'
                    : 'The store has confirmed your payment.'}
            </p>
            <Link to={'/order/track/' + (order.public_id ?? order.id)} className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ui-primary font-semibold text-ui-on-primary">
                Track order <ArrowRight size={18} />
            </Link>
            {pending && <>
                {order.store_phone && <button onClick={handleSendSMS} className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-ui-inset font-semibold">
                    <Send size={17} /> Send SMS confirmation
                </button>}
                <details className="mt-2 w-full text-sm">
                    <summary className="cursor-pointer py-3 font-medium text-ui-muted">View payment message</summary>
                    <p className="whitespace-pre-wrap text-left leading-relaxed [overflow-wrap:anywhere]">{confirmationMessage}</p>
                    <button onClick={handleCopy} className="mx-auto mt-2 flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold hover:bg-ui-inset">
                        <Copy size={16} /> Copy message
                    </button>
                </details>
            </>}
            <Link to="/" className="mt-2 rounded-full px-5 py-3 text-sm font-semibold hover:bg-ui-inset">Keep browsing</Link>
        </section>
    );
}
