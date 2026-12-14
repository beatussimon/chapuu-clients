import SalePrice, { useSaleClock } from '../components/SalePrice';
import { StoreName } from '../components/SellerBadge';
import { SendingOrder } from '../components/OrderMotion';
import { ReceiptField, useReceipt } from '../components/ReceiptField';
import { useAvailability } from '../hooks/useBillingLive';
import { currentCart, productIds } from '../utils/pricing/price';
import OfferSummary from '../components/OfferSummary';
import { lineKey, quoteCart, optionText, orderLine } from '../utils/productOptions';
import ProductDetailsModal from '../components/ProductDetailsModal';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useLanguage } from '../useLanguage';
import { allergyFields, allergyPreview } from '../utils/checkoutAllergies';
import { useAppStore } from '../store/useStore';
import { CreditCard, ShoppingCart, MapPin, Store, Utensils, ArrowLeft, Send, ShoppingBag, Clock, X } from 'lucide-react';
import { useCurrency } from '../utils/useCurrency';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import OptimizedImage from '../components/OptimizedImage';
import { resolveMediaUrl } from '../utils/imageUtils';
import { parseLocalPhoneNumber } from '../utils/phone';

const orderSuccessChime = new Audio('/media/sounds/chapuunotification.mp3');
orderSuccessChime.preload = 'auto';
orderSuccessChime.volume = 0.25; // Balanced notification volume for order success confirmation

function CheckoutSwitch({ icon, label, description, checked, onChange, controls }) {
    return <label className="flex min-h-12 cursor-pointer items-center gap-2 min-[360px]:gap-3">
        <span className="hidden shrink-0 text-ui-muted min-[360px]:block" aria-hidden="true">{icon}</span>
        <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold min-[360px]:text-[0.9375rem]">{label}</span>
            {description && <span className="mt-0.5 block text-sm leading-5 text-ui-muted">{description}</span>}
        </span>
        <span className="relative grid size-11 shrink-0 place-items-center">
            <input type="checkbox" role="switch" aria-label={label} aria-controls={controls}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0" checked={checked} onChange={onChange} />
            <span aria-hidden="true" className="pointer-events-none flex h-6 w-10 items-center rounded-full bg-ui-outline p-1 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ui-focus peer-checked:bg-emerald-700">
                <span className={'size-4 rounded-full bg-white transition-transform motion-reduce:transition-none ' + (checked ? 'translate-x-4' : '')} />
            </span>
        </span>
    </label>;
}

function localMinute(date) {
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const timeField = 'mt-1.5 block min-h-12 w-full min-w-0 max-w-full rounded-xl bg-ui-inset px-3 py-2 text-base font-normal text-ui-text';

export default function Checkout() {
    const [recommended, setRecommended] = useState(null);
    const { cart, selectedStore, clearStoreCart, activeReservation: booking, userRole, currentUser } = useAppStore();
    const navigate = useNavigate();
    const { formatPrice } = useCurrency('base');
    const displayCurrency = useCurrency();

    const selectedStoreId = selectedStore?.id;
    const savedItems = (Array.isArray(cart) ? cart : []).filter(item => item.store?.id === selectedStoreId);
    const pricing = productIds(savedItems);
    const activeReservation = booking?.store === selectedStoreId && booking?.id ? booking.id : null;
    const availability = useAvailability();
    const [unavailable, setUnavailable] = useState(null);
    const requestRef = useRef(null);
    const [paymentInfo, setPaymentInfo] = useState(null);
    const [paymentRetry, setPaymentRetry] = useState(0);
    const isShop = selectedStore?.store_type === 'SHOP';
    const defaultMode = isShop ? 'PICKUP' : (localStorage.getItem('scanned_table_id') ? 'DINE_IN' : 'TAKEAWAY');
    const [fulfillmentMode, setFulfillmentMode] = useState(defaultMode);
    const [tables, setTables] = useState([]);
    const [selectedTable, setSelectedTable] = useState(localStorage.getItem('scanned_table_id') || '');
    const [phoneEdit, setPhoneEdit] = useState(null);
    const [profilePhone, setProfilePhone] = useState(null);
    const customerPhone = phoneEdit ?? parseLocalPhoneNumber(profilePhone ?? currentUser?.phone_number).replace(/[^0-9]/g, '');
    const receipt = useReceipt();
    const { file: paymentReceipt, input: receiptInput, setError: setReceiptError } = receipt;
    const [deliveryLocation, setDeliveryLocation] = useState('');
    const [deliveryLatitude, setDeliveryLatitude] = useState('');
    const [deliveryLongitude, setDeliveryLongitude] = useState('');
    const [deliveryDirections, setDeliveryDirections] = useState('');
    const [isLocatingCustomer, setIsLocatingCustomer] = useState(false);
    const [paymentMessage, setPaymentMessage] = useState('');
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [isInstantPayment, setIsInstantPayment] = useState(false);
    const { text } = useLanguage();
    // Keep consent and the preview in this checkout only, outside the persisted store.
    const scope = userRole === 'CUSTOMER' && currentUser?.id && selectedStoreId && !isInstantPayment && savedItems.length
        ? JSON.stringify([currentUser.id, selectedStoreId, activeReservation]) : null;
    const [allergy, setAllergy] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const waitingForAllergy = !!scope && allergy?.scope !== scope;
    if (allergy && allergy.scope !== scope) setAllergy(null);
    useEffect(() => {
        if (!scope) return;
        const controller = new AbortController();
        apiClient.get('/auth/users/me/preferences/', { signal: controller.signal, timeout: 8000 })
            .then(({ data }) => {
                if (!controller.signal.aborted) setAllergy({ scope, note: allergyPreview(data), checked: false });
            })
            .catch(() => {
                if (!controller.signal.aborted) setAllergy({ scope, note: null, checked: false });
            });
        return () => controller.abort();
    }, [scope, attempt]);

    // Scheduling States
    const [isScheduled, setIsScheduled] = useState(false);
    const [scheduledTime, setScheduledTime] = useState('');
    const [prepTimeOption, setPrepTimeOption] = useState('DYNAMIC');
    const [scheduledStartTime, setScheduledStartTime] = useState('');

    // AI Recommendations
    const [recommendations, setRecommendations] = useState([]);

    useEffect(() => {
        const controller = new AbortController();
        apiClient.get('/auth/users/me/', { signal: controller.signal })
            .then(({ data }) => {
                if (!controller.signal.aborted) setProfilePhone(data.phone_number ?? '');
            })
            .catch(() => { /* The saved profile remains available while offline. */ });
        return () => controller.abort();
    }, []);

    const triggerGeolocation = () => {
        if (navigator.geolocation) {
            setIsLocatingCustomer(true);
            const toastId = toast.loading("Automatically fetching your delivery coordinates for GPS accuracy...");
            navigator.geolocation.getCurrentPosition(
                async (pos) => {
                    const { latitude, longitude } = pos.coords;
                    setDeliveryLatitude(latitude.toFixed(6));
                    setDeliveryLongitude(longitude.toFixed(6));
                    
                    try {
                        const res = await apiClient.get(`/orders/reverse_geocode/?lat=${latitude}&lon=${longitude}`);
                        if (res.data && res.data.display_name) {
                            const shortName = res.data.display_name.split(',').slice(0, 3).join(',');
                            setDeliveryLocation(shortName);
                            toast.dismiss(toastId);
                        } else {
                            setDeliveryLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
                            toast.success(`Located at your GPS coordinates`, { id: toastId });
                        }
                    } catch {
                        setDeliveryLocation(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
                        toast.success(`Coordinates fetched successfully!`, { id: toastId });
                    } finally {
                        setIsLocatingCustomer(false);
                    }
                },
                () => {
                    toast.error("Could not fetch location automatically. Please enable location permissions.", { id: toastId });
                    setIsLocatingCustomer(false);
                },
                { enableHighAccuracy: true, timeout: 10000 }
            );
        }
    };

    const handleFulfillmentMode = (mode) => {
        setFulfillmentMode(mode);
        if (mode === 'DELIVERY') setIsInstantPayment(false);
        if (mode === 'DELIVERY' && fulfillmentMode !== mode && !deliveryLocation) {
            triggerGeolocation();
        }
    };

    const handlePaymentMethod = (event) => {
        const instantPayment = event.target.checked;
        setIsInstantPayment(instantPayment);
        if (instantPayment && fulfillmentMode === 'DELIVERY') {
            setFulfillmentMode(isShop ? 'PICKUP' : 'TAKEAWAY');
        }
    };

    useEffect(() => {
        if (selectedStoreId) {
            apiClient.get(`/products/recommendations/?store=${selectedStoreId}`)
                .then(res => setRecommendations(Array.isArray(res.data) ? res.data : []))
                .catch(err => console.error("Could not fetch recommendations", err));
            apiClient.get(`/stores/${selectedStoreId}/tables/`)
                .then(res => setTables(Array.isArray(res.data) ? res.data : []))
                .catch(err => console.error("Could not fetch tables", err));
            
        }
    }, [selectedStoreId]);

    useEffect(() => {
        if (!selectedStoreId) return;
        let controller;
        const refresh = () => {
            controller?.abort();
            setPaymentInfo(null);
            if (document.hidden) return;
            controller = new AbortController();
            const { signal } = controller;
            apiClient.get(`/stores/${selectedStoreId}/`, { signal, params: { pricing } })
                .then(res => {
                    if (signal.aborted) return;
                    if (res.data?.id !== selectedStoreId) {
                        setPaymentInfo({ storeId: selectedStoreId, failed: true });
                        return;
                    }
                    const { checkout_prices, ...offer } = res.data;
                    setPaymentInfo({ storeId: selectedStoreId, pricing, checkout_prices, methods: offer.payment_methods, offer });
                    setUnavailable(null);
                    // Update global state if data differs
                    const store = useAppStore.getState();
                    if (store.selectedStore?.id === selectedStoreId) {
                        store.setSelectedStore(offer);
                    }
                })
                .catch(err => {
                    if (signal.aborted) return;
                    if (err.response?.status === 404) setUnavailable(selectedStoreId);
                    setPaymentInfo({ storeId: selectedStoreId, failed: true });
                });
        };
        refresh();
        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('online', refresh);
        return () => {
            controller?.abort();
            document.removeEventListener('visibilitychange', refresh);
            window.removeEventListener('online', refresh);
        };
    }, [selectedStoreId, availability, paymentRetry, pricing]);

    useSaleClock([paymentInfo?.offer, ...(paymentInfo?.checkout_prices ?? savedItems.map(item => item.product))]);
    if (isCheckingOut) return <SendingOrder />;

    if (selectedStoreId && unavailable === selectedStoreId) return (
        <section role="status" className="mx-auto max-w-md py-16 text-center text-ui-text">
            <h1 className="text-xl font-bold">This store is currently unavailable</h1>
            <p className="my-3 text-ui-muted">Your cart is saved. You can check out when the store returns.</p>
            <button onClick={() => navigate('/')} className="min-h-11 rounded-full bg-ui-primary px-5 text-ui-on-primary">Browse Chapuu</button>
        </section>
    );

    if (!selectedStore) {
        return <Navigate to="/?view=places" />;
    }

    const fresh = paymentInfo?.storeId === selectedStoreId && paymentInfo?.pricing === pricing;
    const storeCart = fresh ? currentCart(savedItems, paymentInfo) : savedItems;
    if (!storeCart) return (
        <section role="alert" className="mx-auto max-w-md py-16 text-center text-ui-text">
            <h1 className="text-xl font-bold">Review your cart before paying</h1>
            <p className="my-3 text-ui-muted">An item or its options changed. Re-add it from the menu. If you paid, contact the store before paying again.</p>
            <button onClick={() => navigate('/cart')} className="rounded-full bg-ui-primary px-5 py-3 text-ui-on-primary">Review cart</button>
        </section>
    );

    if (storeCart.length === 0) {
        return (
            <div className="w-full max-w-4xl mx-auto py-2 text-ui-text min-h-[60vh] flex flex-col items-center justify-center">
                <ShoppingCart size={64} className="text-ui-muted mb-6" />
                <h2 className="text-2xl font-bold mb-2">Your Cart for <StoreName business={selectedStore.is_business}>{selectedStore.name}</StoreName> is Empty</h2>
                <p className="text-ui-muted mb-6">Looks like you haven't added anything from this store yet.</p>
                {cart.length > 0 ? (
                    <button onClick={() => navigate('/cart')} className="bg-ui-primary text-ui-on-primary font-bold px-6 py-3 rounded-full transition-transform hover:-translate-y-1">
                        View Global Cart
                    </button>
                ) : (
                    <button onClick={() => navigate('/menu')} className="bg-ui-primary text-ui-on-primary font-bold px-6 py-3 rounded-full transition-transform hover:-translate-y-1">
                        Browse Menu
                    </button>
                )}
            </div>
        );
    }

    const verifiedStore = fresh && !paymentInfo.failed;
    const paymentMethods = verifiedStore && Array.isArray(paymentInfo.methods)
        ? paymentInfo.methods.filter(method => method.is_active) : [];
    const quote = quoteCart(storeCart, verifiedStore && !isInstantPayment ? paymentInfo.offer : null);
    const cartTotal = quote.total;

    const handleCheckout = async () => {
        if (isCheckingOut || waitingForAllergy || (!isInstantPayment && receipt.busy)) return;
        if (!isInstantPayment && !verifiedStore) {
            toast.error('Wait for the store payment details to load before submitting.');
            return;
        }
        if (!activeReservation && fulfillmentMode === 'DINE_IN' && !selectedTable) {
            const tableRequired = selectedStore?.requires_table_for_dine_in !== false;
            if (tableRequired) {
                toast.error("Please select a table to dine in.");
                return;
            }
        }

        if (fulfillmentMode === 'DELIVERY') {
            if (!customerPhone || customerPhone.length !== 9 || !deliveryLocation) {
                toast.error("Please provide a valid 9-digit phone number and delivery location.");
                return;
            }
        }

        if (!isInstantPayment && !paymentReceipt) {
            setReceiptError('Attach a receipt image before placing your order.');
            receiptInput.current?.focus();
            receiptInput.current?.scrollIntoView({ block: 'center' });
            return;
        }

        if (!isInstantPayment && !paymentMessage.trim()) {
            toast.error("Enter your transaction ID or payment message.");
            return;
        }

        if (isScheduled) {
            if (!scheduledTime) {
                toast.error("Please select a target completion time for scheduling.");
                return;
            }
            const targetDate = new Date(scheduledTime);
            if (!Number.isFinite(targetDate.getTime()) || targetDate <= new Date()) {
                toast.error("Scheduled time must be in the future.");
                return;
            }
            if (prepTimeOption === 'CUSTOM') {
                if (!scheduledStartTime) {
                    toast.error("Please select a preparation start time.");
                    return;
                }
                const startDate = new Date(scheduledStartTime);
                if (!Number.isFinite(startDate.getTime()) || startDate <= new Date()) {
                    toast.error("Preparation start time must be in the future.");
                    return;
                }
                if (startDate >= targetDate) {
                    toast.error("Preparation start time must be before the target delivery/pickup time.");
                    return;
                }
            }
        }

        toast.remove('checkout-submit');
        setIsCheckingOut(true);
        window.scrollTo({ top: 0, behavior: 'instant' });

        const isReservationOrder = !!activeReservation;

        const payload = {
            store: selectedStore.id,
            ...allergyFields(allergy, scope),
            fulfillment_mode: isReservationOrder ? 'RESERVATION' : fulfillmentMode,
            ...(fulfillmentMode === 'DINE_IN' && { table: selectedTable }),
            ...(fulfillmentMode === 'DELIVERY' && { 
                customer_phone: `+255${customerPhone}`, 
                delivery_location: deliveryLocation,
                ...(deliveryLatitude ? { delivery_latitude: deliveryLatitude } : {}),
                ...(deliveryLongitude ? { delivery_longitude: deliveryLongitude } : {}),
                ...(deliveryDirections ? { delivery_directions: deliveryDirections } : {})
            }),
            payment_message: isInstantPayment ? `Instant Payment (Walk-in)` : paymentMessage,
            is_instant_payment: isInstantPayment,
            expected_discount: quote.discount,
            items: storeCart.map(item => orderLine(item, quote)),
            ...(isScheduled && {
                scheduled_time: new Date(scheduledTime).toISOString(),
                prep_time_option: prepTimeOption,
                ...(prepTimeOption === 'CUSTOM' && { scheduled_start_time: new Date(scheduledStartTime).toISOString() })
            })
        }

        if (isReservationOrder) {
            payload.reservation = activeReservation;
        }

        // Submit proof with the order. A failed attachment must not leave a created order to retry.
        let body = payload;
        if (!isInstantPayment) {
            body = new FormData();
            body.append('order_payload', JSON.stringify(payload));
            body.append('payment_receipt', paymentReceipt);
        }
        // Reuse the checkout key across retries, including after a page refresh.
        // Only the fingerprint and a random identifier are stored in the tab.
        const slot = 'chapuu-order:' + currentUser?.id + ':' + selectedStore.id;
        let key;
        try {
            const input = new Blob([JSON.stringify(payload), isInstantPayment ? '' : paymentReceipt]);
            const digest = await crypto.subtle.digest('SHA-256', await input.arrayBuffer());
            const hash = Array.from(new Uint8Array(digest)).join('-');
            let previous = requestRef.current;
            try { previous = JSON.parse(sessionStorage.getItem(slot)) || previous; } catch { /* tab storage disabled */ }
            key = previous?.hash === hash ? previous.key : crypto.randomUUID();
            requestRef.current = {hash, key};
            try { sessionStorage.setItem(slot, JSON.stringify(requestRef.current)); } catch { /* in-memory retry */ }
        } catch {
            toast.error('Checkout needs a secure browser connection. Please reload.');
            setIsCheckingOut(false);
            return;
        }
        apiClient.post('/orders/?confirmation=uuid', body, { headers: {
            'Idempotency-Key': key,
            ...(body instanceof FormData ? { 'Content-Type': 'multipart/form-data' } : {})
        } })
            .then(res => {
                if (!res.data?.id) throw new Error('Missing confirmation');
                try {
                    // Trigger premium mobile haptic success vibration pattern (tactile double-pulse)
                    triggerHaptic(hapticPatterns.success);
                    
                    orderSuccessChime.currentTime = 0;
                    orderSuccessChime.play().catch(e => console.log("Audio play deferred until interaction", e));
                } catch (e) {
                    console.error("Audio/Haptic trigger failed", e);
                }

                requestRef.current = null;
                try { sessionStorage.removeItem(slot); } catch { /* tab storage disabled */ }
                setAllergy(null);
                clearStoreCart(selectedStore.id);
                try { localStorage.removeItem('scanned_table_id'); } catch { /* storage disabled */ }
                if (activeReservation) useAppStore.getState().clearActiveReservation();

                // One layout read at acknowledgment. Let the plane finish from
                // its actual position even when the server answers mid-flight.
                const plane = document.querySelector('.om-plane')?.getCTM?.();
                const landing = plane && [plane.a, plane.b, plane.c, plane.d, plane.e, plane.f];
                navigate(`/order/confirmation/${res.data.id}`, {
                    replace: true, state: { received: res.data.id, code: res.data.code, landing },
                });
            })
            .catch(err => {
                const data = err.response?.data;
                const messages = data && typeof data === 'object' ? Object.values(data).flat(3) : [];
                const errorMessage = messages.find(message => typeof message === 'string') || 'Review your cart and try again.';
                toast.error(err.response ? errorMessage : 'We could not confirm your order. Check Orders before retrying. You do not need to pay again.', { id: 'checkout-submit', duration: 7000 });
                setIsCheckingOut(false);
            });
    }

    return (
        <div className="w-full max-w-4xl mx-auto py-2 text-ui-text">
            <div className="flex items-center gap-4 mb-8">
                <button
                    onClick={() => navigate('/menu')}
                    className="grid size-11 shrink-0 place-items-center hover:bg-ui-inset rounded-full transition-colors text-ui-muted hover:text-ui-text"
                >
                    <ArrowLeft size={20} />
                </button>
                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold">Checkout</h1>
                    <p className="text-ui-muted text-sm mt-1">Review your order details</p>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Order Summary Form */}
                <div className="space-y-6">
                    <div className="bg-ui-panel rounded-2xl p-4 sm:p-6">
                        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <Store size={20} className="text-ui-text" /> Options
                        </h2>

                        <div className="space-y-4">
                            {!activeReservation && ['SELLER', 'ADMIN', 'SUPERUSER', 'ACCOUNTANT', 'CHEF'].includes(userRole) && (
                                <CheckoutSwitch icon={<CreditCard size={19} />} label="Pay on the spot"
                                    description="For walk-in customers who have paid in person."
                                    checked={isInstantPayment} onChange={handlePaymentMethod} />
                            )}
                            <div>
                                <label className="text-sm font-semibold mb-2 block">Order method</label>
                                {activeReservation ? (
                                    <div className="bg-ui-info-bg rounded-xl p-4 flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-ui-primary flex items-center justify-center text-ui-on-primary">
                                            <Utensils size={20} />
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-ui-text">Reservation Pre-order</p>
                                            <p className="text-sm text-ui-muted mt-0.5">Reservation #{activeReservation} · {new Date(booking.arrival).toLocaleString()}. Food is paid separately. The deposit is applied at the table.</p>
                                            <button type="button" className="mt-2 font-semibold" onClick={()=>useAppStore.getState().clearActiveReservation()}>Use regular checkout</button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className={isShop ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-3 gap-1.5 max-sm:[&_svg]:hidden'}>
                                        {isShop ? (
                                            /* Shop modes: Pickup & Delivery */
                                            <>
                                                <button
                                                    aria-pressed={fulfillmentMode === 'PICKUP'} onClick={() => handleFulfillmentMode('PICKUP')}
                                                    className={`min-h-11 rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${fulfillmentMode === 'PICKUP' ? 'bg-ui-primary text-ui-on-primary ' : 'bg-ui-inset text-ui-text hover:bg-ui-border'}`}
                                                >
                                                    <ShoppingBag size={18} /> Pickup
                                                </button>
                                                <button
                                                    aria-pressed={fulfillmentMode === 'DELIVERY'} onClick={() => handleFulfillmentMode('DELIVERY')}
                                                    className={`min-h-11 rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${fulfillmentMode === 'DELIVERY' ? 'bg-ui-primary text-ui-on-primary ' : 'bg-ui-inset text-ui-text hover:bg-ui-border'}`}
                                                >
                                                    <MapPin size={18} /> Delivery
                                                </button>
                                            </>
                                        ) : (
                                            /* Restaurant modes: Takeaway, Dine In, Delivery */
                                            <>
                                                <button
                                                    aria-pressed={fulfillmentMode === 'TAKEAWAY'} onClick={() => handleFulfillmentMode('TAKEAWAY')}
                                                    className={`min-h-11 rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${fulfillmentMode === 'TAKEAWAY' ? 'bg-ui-primary text-ui-on-primary ' : 'bg-ui-inset text-ui-text hover:bg-ui-border'}`}
                                                >
                                                    <ShoppingCart size={18} /> Takeaway
                                                </button>
                                                <button
                                                    aria-pressed={fulfillmentMode === 'DINE_IN'} onClick={() => handleFulfillmentMode('DINE_IN')}
                                                    className={`min-h-11 rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${fulfillmentMode === 'DINE_IN' ? 'bg-ui-primary text-ui-on-primary ' : 'bg-ui-inset text-ui-text hover:bg-ui-border'}`}
                                                >
                                                    <Utensils size={18} /> Dine In
                                                </button>
                                                <button
                                                    aria-pressed={fulfillmentMode === 'DELIVERY'} onClick={() => handleFulfillmentMode('DELIVERY')}
                                                    className={`min-h-11 rounded-full text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${fulfillmentMode === 'DELIVERY' ? 'bg-ui-primary text-ui-on-primary ' : 'bg-ui-inset text-ui-text hover:bg-ui-border'}`}
                                                >
                                                    <MapPin size={18} /> Delivery
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>

                            {!activeReservation && (
                                <div className="space-y-3">
                                    <CheckoutSwitch icon={<Clock size={19} />} label="Schedule order for later"
                                        controls="order-schedule" checked={isScheduled}
                                        onChange={e => setIsScheduled(e.target.checked)} />
                                    <div id="order-schedule" hidden={!isScheduled} className="space-y-4">
                                        <label className="block min-w-0 text-sm font-semibold">
                                            {fulfillmentMode === 'DELIVERY' ? 'Delivery time' : fulfillmentMode === 'DINE_IN' ? 'Dining time' : 'Pickup time'}
                                            <input type="datetime-local" className={timeField}
                                                min={localMinute(new Date())} value={scheduledTime}
                                                onChange={e => setScheduledTime(e.target.value)} required={isScheduled} />
                                        </label>
                                        <fieldset className="min-w-0">
                                            <legend className="mb-2 text-sm font-semibold">Preparation start</legend>
                                            <div className="grid grid-cols-2 gap-2">
                                                {['DYNAMIC', 'CUSTOM'].map(option => (
                                                    <button key={option} type="button" aria-pressed={prepTimeOption === option}
                                                        onClick={() => setPrepTimeOption(option)}
                                                        className="min-h-11 rounded-full bg-ui-inset px-2 text-sm font-semibold transition-colors aria-pressed:bg-ui-primary aria-pressed:text-ui-on-primary">
                                                        {option === 'DYNAMIC' ? 'Automatic' : 'Set a time'}
                                                    </button>
                                                ))}
                                            </div>
                                        </fieldset>
                                        {prepTimeOption === 'CUSTOM' ? (
                                            <label className="block min-w-0 text-sm font-semibold">Start preparing at
                                                <input type="datetime-local" className={timeField}
                                                    min={localMinute(new Date())} max={scheduledTime || undefined}
                                                    value={scheduledStartTime} required={isScheduled}
                                                    onChange={e => setScheduledStartTime(e.target.value)} />
                                            </label>
                                        ) : <p className="text-sm text-ui-muted">Preparation starts automatically based on the items in your order.</p>}
                                    </div>
                                </div>
                            )}

                            <AnimatePresence>
                                {!activeReservation && fulfillmentMode === 'DINE_IN' && (
                                    <Motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="space-y-2 overflow-hidden mt-4 pt-4 border-t border-ui-border"
                                    >
                                        <label htmlFor="checkout-table" className="text-sm font-medium text-ui-muted">
                                            {selectedStore.requires_table_for_dine_in !== false ? "Select Table" : "Select Table (Optional)"}
                                        </label>
                                        <select
                                            id="checkout-table"
                                            value={selectedTable}
                                            onChange={(e) => setSelectedTable(e.target.value)}
                                            className="w-full bg-ui-canvas rounded-xl px-4 py-3 text-sm text-ui-text focus:outline-none focus:border-ui-focus transition-all"
                                        >
                                            {selectedStore.requires_table_for_dine_in !== false ? (
                                                <option value="" disabled>Choose your table...</option>
                                            ) : (
                                                <option value="">Sit Anywhere / Free Seating</option>
                                            )}
                                            {tables.map(t => (
                                                <option key={t.id} value={t.id}>Table {t.number} ({t.capacity} seats)</option>
                                            ))}
                                        </select>
                                    </Motion.div>
                                )}

                                {fulfillmentMode === 'DELIVERY' && (
                                    <Motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="mt-4 space-y-4 overflow-hidden"
                                    >
                                        <div>
                                            <label htmlFor="delivery-phone" className="text-sm font-semibold">Phone number</label>
                                            <div className="mt-1.5 flex min-h-12 items-center gap-3 rounded-xl bg-ui-inset px-3 focus-within:outline-2 focus-within:outline-ui-text">
                                                <span className="text-sm font-medium text-ui-muted">+255</span>
                                                <input id="delivery-phone" type="tel" inputMode="tel" autoComplete="tel-national"
                                                    value={customerPhone} required
                                                    onChange={e => {
                                                        const digits = e.target.value.replace(/[^0-9]/g, '');
                                                        const local = digits.startsWith('0') || (digits.startsWith('255') && digits.length > 9)
                                                            ? parseLocalPhoneNumber(digits) : digits;
                                                        setPhoneEdit(local.slice(0, 9));
                                                    }}
                                                    placeholder="712 345 678"
                                                    className="min-w-0 flex-1 bg-transparent py-2 text-base tabular-nums focus:outline-none" />
                                            </div>
                                        </div>
                                        <div>
                                            <div className="flex flex-wrap justify-between items-center gap-1 mb-1">
                                                <label htmlFor="delivery-address" className="text-sm font-semibold">Delivery address</label>
                                                <button
                                                    type="button"
                                                    onClick={triggerGeolocation}
                                                    className="text-sm text-ui-text hover:underline font-bold bg-transparent border-0 cursor-pointer flex items-center gap-1.5"
                                                    disabled={isLocatingCustomer}
                                                >
                                                    {isLocatingCustomer ? (
                                                        <span>Locating...</span>
                                                    ) : (
                                                        <>
                                                            <MapPin size={12} className="text-ui-text shrink-0" />
                                                            <span>Refresh GPS</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                            <textarea
                                                id="delivery-address" value={deliveryLocation}
                                                readOnly={true}
                                                placeholder={isLocatingCustomer ? "Auto-detecting your coordinates..." : "GPS coordinates required for delivery..."}
                                                rows="2"
                                                className="w-full resize-none rounded-xl bg-ui-inset px-3 py-3 text-sm text-ui-muted"
                                            ></textarea>

                                        </div>
                                        <div>
                                            <label htmlFor="delivery-notes" className="text-sm font-semibold">Directions <span className="font-normal text-ui-muted">(optional)</span></label>
                                            <textarea
                                                id="delivery-notes" value={deliveryDirections}
                                                onChange={(e) => setDeliveryDirections(e.target.value)}
                                                placeholder="e.g. Opposite the main market, green gate, 2nd floor"
                                                rows="2"
                                                className="mt-1.5 w-full resize-none rounded-xl bg-ui-inset px-3 py-3 text-base text-ui-text focus-visible:outline-2 focus-visible:outline-ui-text"
                                            ></textarea>
                                        </div>
                                    </Motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>

                {/* Vertical Cart Items list & Summary */}
                <div>
                    <div className="bg-ui-panel rounded-2xl p-4 sm:p-6 lg:sticky lg:top-28">
                        <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                            <ShoppingCart size={20} className="text-ui-text" /> Order summary
                        </h2>

                        <div className="mb-4 max-h-[300px] space-y-3 overflow-y-auto">
                            {storeCart.map((item) => (
                                <div key={lineKey(item)} className="flex items-baseline justify-between gap-3 text-sm">
                                    <div className="flex min-w-0 items-baseline gap-2">
                                        <span className="shrink-0 font-medium text-ui-muted">{item.quantity}×</span>
                                        <span className="min-w-0 text-ui-text [overflow-wrap:anywhere]">{item.product.name}
                                            {optionText(item) && <span className="block text-sm text-ui-muted">{optionText(item)}</span>}
                                        </span>
                                    </div>
                                    <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-ui-text">{formatPrice(quote.unitPrice(item) * item.quantity)}</span>
                                </div>
                            ))}
                        </div>

                        {waitingForAllergy && <p role="status" className="mb-4 text-sm text-ui-muted">
                            {text('Checking allergy preferences…', 'Tunakagua taarifa za mzio…', '正在查看过敏信息…')}
                        </p>}
                        {scope && allergy?.scope === scope && allergy.note !== '' && (
                            <section className="mb-5 rounded-2xl bg-ui-inset px-4 py-3 text-sm">
                                {allergy.note ? <>
                                    <CheckoutSwitch
                                        label={text('Share allergies with this store for this order', 'Mjulishe muuzaji kuhusu mzio wangu kwa oda hii', '仅为本次订单向商家提供过敏信息')}
                                        checked={allergy.checked} controls="allergy-preview"
                                        onChange={event => setAllergy({ ...allergy, checked: event.target.checked })} />
                                    <p id="allergy-preview" lang="en" className="mb-2 break-words font-medium">{allergy.note}</p>
                                </> : <div role="status">
                                    {text('Unable to load allergies. No note will be sent.', 'Imeshindikana kupata taarifa za mzio. Hakuna ujumbe utakaotumwa.', '无法加载过敏信息。本次不会发送备注。')}
                                    <button className="ml-2 min-h-11 font-semibold underline" type="button"
                                        onClick={() => { setAllergy(null); setAttempt(value => value + 1); }}>
                                        {text('Retry', 'Jaribu tena', '重试')}
                                    </button>
                                </div>}
                                <p className="leading-5 text-ui-muted">{text(
                                    'If you have an allergy, confirm directly with the store before ordering.',
                                    'Ikiwa una mzio, wasiliana moja kwa moja na muuzaji kabla ya kuagiza.',
                                    '如有过敏情况，请在下单前直接与商家确认。'
                                )}</p>
                            </section>
                        )}

                        <OfferSummary quote={quote} formatPrice={formatPrice} />
                        <div className="mb-6 border-t border-ui-border pt-4">
                            <div className="flex items-center justify-between gap-2 text-xl font-bold text-ui-text">
                                <span>Total</span>
                                <span>{verifiedStore || isInstantPayment ? formatPrice(cartTotal) : 'Checking…'}</span>
                            </div>
                            {verifiedStore && displayCurrency.defaultCurrency.code !== 'TZS' && <p className="mt-1 text-right text-sm text-ui-muted">
                                ≈ {displayCurrency.formatPrice(cartTotal)} · Pay in TZS
                            </p>}
                            {fulfillmentMode === 'DELIVERY' && <p className="mt-1 text-sm text-ui-muted">The store confirms the delivery fee separately.</p>}
                        </div>

                        <div className="mb-6">
                            {isInstantPayment ? (
                                <div className="p-4 bg-ui-success-bg rounded-2xl flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-emerald-700 flex items-center justify-center text-white">
                                        <CreditCard size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-ui-success-text">Paid in Person</p>
                                        <p className="text-sm text-ui-muted">This order will be marked as PAID immediately.</p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <h3 className="text-base font-bold mb-3 text-ui-text">Proof of payment</h3>
                                    
                                    {!verifiedStore ? (
                                        <div className="mb-4 text-sm" role="status">
                                            {paymentInfo?.failed ? (
                                                <>
                                                    <p>Could not verify payment details. Wait before sending money.</p>
                                                    <button type="button" className="font-semibold underline" onClick={() => setPaymentRetry(n => n + 1)}>
                                                        Retry
                                                    </button>
                                                </>
                                            ) : 'Checking current payment details…'}
                                        </div>
                                    ) : paymentMethods.length > 0 ? (
                                        <div className="mb-5 space-y-4">
                                            <p className="text-sm text-ui-muted">Pay using one of these methods, then attach your receipt.</p>
                                            {paymentMethods.map(pm => (
                                                <div key={pm.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm [overflow-wrap:anywhere]">
                                                    {(pm.image_url || pm.image) && (
                                                        <a href={resolveMediaUrl(pm.image_url || pm.image)} target="_blank" rel="noopener noreferrer"
                                                            aria-label={'View ' + pm.provider + ' payment image'}
                                                            className="shrink-0 rounded-lg">
                                                            <img src={resolveMediaUrl(pm.image_url || pm.image)} alt=""
                                                                onError={e => { e.currentTarget.parentElement.hidden = true; }}
                                                                className="size-11 rounded-lg bg-white object-contain p-1" />
                                                        </a>
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <h4 className="font-semibold">{pm.provider}</h4>
                                                        {pm.account_name && <p className="text-ui-muted">{pm.account_name}</p>}
                                                    </div>
                                                    {pm.account_number && (
                                                        <div className="ml-auto max-w-full text-right">
                                                            <p className="text-xs text-ui-muted">Lipa number</p>
                                                            <p className="select-all text-base font-semibold tabular-nums">{pm.account_number}</p>
                                                        </div>
                                                    )}
                                                    {pm.instructions && <p className="w-full text-ui-muted">{pm.instructions}</p>}
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="mb-4 text-sm text-ui-muted">Pay the store directly, then enter the payment reference and attach your receipt.</p>
                                    )}

                                    <label htmlFor="payment-reference" className="mb-1.5 mt-2 block text-sm font-semibold">Transaction ID or message</label>
                                    <textarea
                                        id="payment-reference" required value={paymentMessage}
                                        onChange={(e) => setPaymentMessage(e.target.value)}
                                        placeholder="e.g. Paid via M-Pesa. Ref: ABCD123456"
                                        rows="2"
                                        className="mb-3 w-full resize-none rounded-xl bg-ui-inset px-3 py-3 text-base text-ui-text focus-visible:outline-2 focus-visible:outline-ui-text"
                                    ></textarea>

                                    <ReceiptField receipt={receipt} disabled={isCheckingOut} label="Payment receipt" />
                                </>
                            )}
                        </div>

                        {/* AI Recommendations Section */}
                        {recommendations.length > 0 && (
                            <div className="mb-6 pt-4 border-t border-ui-border">
                                <h3 className="text-sm font-bold mb-3 text-ui-text flex items-center gap-2">
                                    <Utensils size={16} /> Frequently bought together
                                </h3>
                                <div className="space-y-3">
                                    {recommendations.map(rec => (
                                        <div key={rec.id} className="flex justify-between items-center gap-3">
                                            <div className="flex min-w-0 items-center gap-3">
                                                {rec.image_url ? (
                                                    <OptimizedImage src={rec.image_url} alt={rec.name} className="w-10 h-10 rounded-lg object-cover" wrapperClassName="size-10 shrink-0 rounded-lg" eager />
                                                ) : (
                                                    <div className="size-10 shrink-0 rounded-lg bg-ui-inset flex items-center justify-center">
                                                        <Utensils size={16} className="text-ui-muted" />
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <p className="text-sm text-ui-text font-medium line-clamp-2">{rec.name}</p>
                                                    <p className="text-sm text-ui-text font-bold"><SalePrice product={rec} formatPrice={formatPrice} /></p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    triggerHaptic(hapticPatterns.light);
                                                    apiClient.get(`/products/${rec.public_id ?? rec.id}/`).then(res => { // fetch full product if needed
                                                        if (res.data.options?.length) return setRecommended(res.data);
                                                        if (!useAppStore.getState().addToCart(res.data, 1, selectedStore)) return;
                                                        toast.success(`Added ${res.data.name} to cart`);
                                                    }).catch(() => toast.error('Could not load this product. Try again.'));
                                                }}
                                                className="min-h-10 shrink-0 whitespace-nowrap px-4 text-sm font-semibold bg-ui-inset hover:bg-ui-primary hover:text-ui-on-primary text-ui-text rounded-full transition-colors"
                                            >
                                                Add
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <button
                            onClick={() => {
                                triggerHaptic(hapticPatterns.medium);
                                handleCheckout();
                            }}
                            disabled={isCheckingOut || waitingForAllergy || (!isInstantPayment && receipt.busy)}
                            className="w-full bg-ui-primary hover:opacity-90 text-ui-on-primary font-bold py-4 px-6 rounded-full flex items-center justify-center gap-2 transition-all hover:shadow-xl hover:shadow-primary-500/20 disabled:opacity-50 transform hover:-translate-y-0.5 active:translate-y-0"
                        >
                            <Send size={20} /> Place Order
                        </button>
                        <p className="mt-4 text-center text-sm text-ui-muted">
                            You can track this order and its payment status in Orders.
                        </p>
                    </div>
                </div>
            </div>
            {recommended && <ProductDetailsModal product={recommended} store={selectedStore}
                onRelated={setRecommended} onClose={() => setRecommended(null)} formatPrice={formatPrice} />}
        </div>
    );
}
