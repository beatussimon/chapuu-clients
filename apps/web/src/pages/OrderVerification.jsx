import { useCanonicalOrder } from '../hooks/useCanonicalOrder';
import { StoreName } from '../components/SellerBadge';
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Shield, CheckCircle2, Clock, XCircle, AlertTriangle, ShieldCheck, User, ArrowLeft, Loader2, Key } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import OrderOptions from '../components/OrderOptions';
import { useCurrency } from '../utils/useCurrency';
import { orderItemName, orderItemPrice } from '../utils/orderItems';

export default function OrderVerification() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { token, userRole } = useAppStore();
    const { formatPrice } = useCurrency('base');

    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const currentResult = result && result.id === id && result.token === token && result.attempt === attempt ? result : null;
    const order = currentResult?.order;
    useCanonicalOrder(id, order);
    const error = currentResult?.error;
    const loading = currentResult === null;
    
    const [pin, setPin] = useState('');
    const [verifying, setVerifying] = useState(false);

    const isStaff = token && ['SELLER', 'ADMIN', 'SUPERUSER', 'CHEF', 'DELIVERY', 'ACCOUNTANT'].includes(userRole);

    const fetchOrderDetails = () => setAttempt(current => current + 1);

    useEffect(() => {
        const request = new AbortController();
        apiClient.get(userRole === 'SELLER' ? `/orders/${id}/merchant_receipt/` : `/orders/${id}/`, { signal: request.signal })
            .then(({ data }) => {
                if (!request.signal.aborted) setResult({ id, token, attempt, order: data });
            })
            .catch(err => {
                if (request.signal.aborted) return;
                console.error("Verification fetch error", err);
                setResult({ id, token, attempt, error: err.response?.data?.detail || "Order not found or access denied." });
            });

        return () => request.abort();
    }, [id, token, attempt, userRole]);

    const handleConfirmPin = (e) => {
        e.preventDefault();
        if (pin.length !== 6) {
            toast.error("Please enter a valid 6-digit delivery/pickup PIN.");
            return;
        }
        setVerifying(true);
        const tid = toast.loading("Verifying PIN...");
        apiClient.post(`/orders/${id}/confirm_delivery/`, { code: pin })
            .then(() => {
                toast.success("Order verified and handed off!", { id: tid });
                setPin('');
                fetchOrderDetails();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Invalid verification code.";
                toast.error(msg, { id: tid });
            })
            .finally(() => setVerifying(false));
    };

    const handleManualOverride = () => {
        if (!confirm("Perform manual handoff override? This will bypass the PIN code check.")) return;
        setVerifying(true);
        const tid = toast.loading("Performing override...");
        apiClient.post(`/orders/${id}/staff_manual_verify/`)
            .then(() => {
                toast.success("Manual handoff override completed successfully!", { id: tid });
                fetchOrderDetails();
            })
            .catch(err => {
                const msg = err.response?.data?.error || "Override failed.";
                toast.error(msg, { id: tid });
            })
            .finally(() => setVerifying(false));
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center [overflow-wrap:anywhere]">
                <Loader2 className="w-10 h-10 animate-spin text-ui-info-text" />
                <p className="text-sm text-ui-muted">Loading order verification…</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="max-w-md mx-auto my-8 p-4 sm:p-6 bg-ui-panel [overflow-wrap:anywhere] rounded-3xl text-center space-y-6">
                <div className="w-16 h-16 mx-auto rounded-full bg-ui-error-bg flex items-center justify-center text-ui-error-text">
                    <XCircle size={32} />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-ui-text uppercase tracking-tight">Verification Failed</h2>
                    <p className="text-sm text-ui-muted mt-2">{error}</p>
                </div>
                <div className="flex flex-col gap-3">
                    <button onClick={fetchOrderDetails} className="w-full bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 font-semibold py-3 rounded-xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus">
                        Retry Lookup
                    </button>
                    <Link to="/" className="text-sm text-ui-info-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus">
                        Return to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    // Determine states
    const isReady = order.state === 'READY';
    const isCompleted = order.state === 'COMPLETED';

    return (
        <div className="w-full max-w-lg mx-auto my-4 p-3 sm:p-6 text-ui-text [overflow-wrap:anywhere] min-h-[80vh] flex flex-col justify-between">
            <div className="space-y-6">
                {/* Header navbar */}
                <div className="flex items-center flex-wrap justify-between gap-3 pb-4 border-b border-ui-border">
                    <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 min-h-11 px-2 rounded-xl text-sm text-ui-text hover:bg-ui-inset cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus">
                        <ArrowLeft size={14} /> Back
                    </button>
                    <div className="flex items-center gap-1 text-sm font-medium text-ui-muted">
                        <ShieldCheck size={16} className="text-ui-info-text shrink-0" /> Chapuu secure QR scan
                    </div>
                </div>

                {/* Main Card */}
                <div className="bg-ui-panel rounded-3xl p-4 sm:p-6">

                    {/* Store Title */}
                    <div className="text-center pb-4 border-b border-ui-border">
                        <span className="text-sm font-semibold text-ui-muted">Order Verification</span>
                        <h1 className="text-2xl font-bold text-ui-text mt-1"><StoreName business={order.store_is_business}>{order.store_name || `Store #${order.store}`}</StoreName></h1>
                        <p className="text-sm text-ui-muted mt-1">Order Ref: <span className="text-ui-text font-bold tabular-nums">{order.code ?? order.id}</span></p>
                    </div>

                    {/* Status Badge */}
                    <div className="my-6 flex flex-col items-center justify-center gap-2">
                        {isCompleted ? (
                            <div className="flex flex-col items-center gap-2 min-w-0 max-w-full">
                                <div className="w-16 h-16 rounded-full bg-ui-inset flex items-center justify-center text-ui-muted">
                                    <CheckCircle2 size={32} />
                                </div>
                                <span className="px-3 py-1 bg-ui-inset text-ui-text rounded-full text-center text-sm font-semibold">
                                    Already Collected / Completed
                                </span>
                            </div>
                        ) : isReady ? (
                            <div className="flex flex-col items-center gap-2 min-w-0 max-w-full">
                                <div className="w-16 h-16 rounded-full bg-ui-success-bg flex items-center justify-center text-ui-success-text">
                                    <ShieldCheck size={32} />
                                </div>
                                <span className="px-3 py-1 bg-ui-success-bg text-ui-success-text rounded-full text-center text-sm font-semibold">
                                    READY — VERIFY HANDOFF
                                </span>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-2 min-w-0 max-w-full">
                                <div className="w-16 h-16 rounded-full bg-ui-warning-bg flex items-center justify-center text-ui-warning-text">
                                    <Clock size={32} />
                                </div>
                                <span className="px-3 py-1 bg-ui-warning-bg text-ui-warning-text rounded-full text-center text-sm font-semibold">
                                    Status: {order.state}
                                </span>
                            </div>
                        )}
                    </div>

                    {/* Order details */}
                    <div className="space-y-4 pt-4 border-t border-ui-border text-base">
                        <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-3">
                            <dt className="text-ui-muted">Customer</dt>
                            <dd className="text-right font-semibold">{order.customer_display_name || order.customer_name || "Anonymous / Walk-in"}</dd>

                            <dt className="text-ui-muted">Fulfillment</dt>
                            <dd className="text-right font-semibold">{order.fulfillment_mode}</dd>

                            <dt className="text-ui-muted">Placed at</dt>
                            <dd className="text-right">{new Date(order.created_at).toLocaleString()}</dd>

                            {order.total_amount && (
                                <>
                                    <dt className="text-ui-muted">Total price</dt>
                                    <dd className="text-right tabular-nums font-bold">{formatPrice(order.total_amount)}</dd>
                                </>
                            )}
                        </dl>

                        {/* Items list */}
                        {Array.isArray(order.items) && order.items.length > 0 ? (
                            <div className="mt-4 bg-ui-inset rounded-2xl p-4 space-y-2">
                                <span className="block text-sm font-black uppercase text-ui-muted tracking-wider">Item Summary</span>
                                {order.items.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-baseline gap-3 flex-wrap text-ui-text font-medium">
                                        <div className="min-w-0">
                                            <span>{item.quantity}× {orderItemName(item)}</span>
                                            <OrderOptions summary={item.option_summary} className="text-ui-muted" />
                                        </div>
                                        {orderItemPrice(item) != null && <span className="tabular-nums text-ui-muted">{formatPrice(orderItemPrice(item) * item.quantity)}</span>}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="text-center p-3 text-ui-muted bg-ui-inset rounded-xl text-sm">
                                Secure View — Item details masked.
                            </div>
                        )}
                    </div>
                </div>

                {/* Hand-off validation triggers */}
                {isReady && (
                    <div className="space-y-4 animate-fadeIn">
                        {isStaff ? (
                            <div className="bg-ui-panel rounded-3xl p-4 sm:p-6 space-y-4">
                                <h3 className="text-sm font-bold text-ui-text uppercase tracking-wider flex items-center gap-1.5">
                                    <Key size={14} className="text-ui-info-text shrink-0" /> Enter Hand-off PIN Code
                                </h3>
                                <p className="text-sm text-ui-muted leading-relaxed">
                                    Ask the customer for the 6-digit confirmation code shown on their order tracker page.
                                </p>
                                <form onSubmit={handleConfirmPin} className="flex flex-wrap gap-2">
                                    <input 
                                        type="text" 
                                        aria-label="Six-digit handoff PIN"
                                        inputMode="numeric"
                                        maxLength={6} 
                                        required 
                                        placeholder="6-digit PIN" 
                                        value={pin}
                                        onChange={e => setPin(e.target.value.replace(/\D/g, ''))}
                                        className="flex-1 basis-36 min-w-0 bg-ui-inset rounded-xl px-3 py-3 text-center text-base text-ui-text placeholder:text-ui-muted tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                    />
                                    <button 
                                        type="submit" 
                                        disabled={verifying || pin.length !== 6}
                                        className="bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 disabled:bg-ui-inset disabled:text-ui-muted disabled:cursor-not-allowed font-semibold py-3 px-4 rounded-xl cursor-pointer text-base flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                    >
                                        {verifying ? <Loader2 className="w-5 h-5 animate-spin" /> : "Verify"}
                                    </button>
                                </form>

                                <div className="relative flex py-2 items-center">
                                    <div className="flex-grow border-t border-ui-border"></div>
                                    <span className="min-w-0 mx-3 text-sm text-ui-muted font-medium">Or override</span>
                                    <div className="flex-grow border-t border-ui-border"></div>
                                </div>

                                <button 
                                    onClick={handleManualOverride}
                                    disabled={verifying}
                                    className="w-full bg-ui-error-bg hover:underline text-ui-error-text font-semibold py-3 rounded-xl cursor-pointer disabled:cursor-not-allowed text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                >
                                    Administrative Override
                                </button>
                            </div>
                        ) : (
                            <div className="p-5 bg-ui-success-bg text-ui-success-text rounded-2xl text-center flex items-center gap-3">
                                <CheckCircle2 className="shrink-0" size={24} />
                                <div className="text-left text-sm font-medium leading-normal">
                                    <span className="font-bold text-ui-text block mb-0.5">Order Verified Successfully ✅</span>
                                    Show this screen to the cashier or waiter to collect your food items. Provide them with your 6-digit pin code if requested.
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* If already completed */}
                {isCompleted && (
                    <div className="p-4 bg-ui-inset text-ui-muted rounded-2xl text-center flex items-center gap-3">
                        <CheckCircle2 className="shrink-0 text-ui-muted" size={24} />
                        <div className="text-left text-sm font-medium leading-normal">
                            <span className="font-bold text-ui-text block mb-0.5">Order Handed Off</span>
                            This order is fully complete and has already been verified and collected. No further actions needed.
                        </div>
                    </div>
                )}
            </div>

            {/* Auth call to action */}
            {!token && (
                <div className="mt-8 p-4 bg-ui-warning-bg rounded-2xl flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-0.5">
                        <span className="block text-sm font-bold text-ui-text">Chapuu Staff Member?</span>
                        <span className="block text-sm text-ui-muted">Log in to process confirmation handoffs.</span>
                    </div>
                    <Link 
                        to="/login" 
                        state={{ from: `/verify/order/${id}` }}
                        className="bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 font-semibold px-4 py-3 rounded-xl text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                    >
                        Sign In
                    </Link>
                </div>
            )}
        </div>
    );
}
