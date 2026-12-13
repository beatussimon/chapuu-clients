import SalePrice, { useSaleClock } from '../../components/SalePrice';
import { activePercent } from '../../utils/pricing/price';
import { PosSkeleton } from '../../components/LoadingSkeleton';
import { StoreName } from '../../components/SellerBadge';
import loadDashboardList from '../../api/loadDashboardList';
import { CategoryScroller } from '../../components/CategoryScroller';
import BrandMark from '../../components/BrandMark';
import '../SellerTools.css';
import './PointOfSale.css';
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    ShoppingBag, ShoppingCart, Plus, Minus, X, Trash2,
    ArrowLeft, Search, Tag, Printer, CheckCircle2,
    Clock, Coffee, UtensilsCrossed, CreditCard, History
} from 'lucide-react';
import toast from 'react-hot-toast';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import apiClient from '../../api/client';
import { useAppStore } from '../../store/useStore';
import { useCurrency } from '../../utils/useCurrency';
import PrintOrderSlip from '../../components/PackagingSlip';
import PosSalesHistory from './PosSalesHistory';
import CatalogImage from '../../components/CatalogImage';
import ProductDetailsModal from '../../components/ProductDetailsModal';
import { lineKey, mergeCart, optionText, orderLine, quoteCart } from '../../utils/productOptions';

function firstValidationMessage(value) {
    if (typeof value === 'string') return value.trim();
    if (!value || typeof value !== 'object') return '';
    for (const detail of Object.values(value)) {
        const message = firstValidationMessage(detail);
        if (message) return message;
    }
    return '';
}

function SaleDiscounts({ cart, amount, extras, formatPrice, onApply, close }) {
    const dialog = useRef(null);
    const [fixed, setFixed] = useState(amount || '');
    const [lines, setLines] = useState(() => cart.map(item => item.overridePercent ?? ''));
    const now = useSaleClock(cart.map(item => item.product));
    const overrides = new Map();
    cart.forEach((item, i) => {
        if (lines[i] !== '') overrides.set(item, Number(lines[i]));
    });
    const draft = quoteCart(cart, null, now, overrides);
    const subtotal = Math.round((draft.subtotal + extras) * 100) / 100;
    const invalid = Number(fixed) > subtotal || Number(fixed) < 0;
    useEffect(() => {
        const node = dialog.current;
        node.showModal();
        return () => node.close();
    }, []);
    return <dialog ref={dialog} onCancel={close} aria-label="Sale discounts"
        className="m-auto max-h-[90dvh] w-[min(26rem,92vw)] overflow-auto rounded-2xl bg-ui-panel p-4 text-ui-text backdrop:bg-black/60">
        <form className="space-y-4" onSubmit={event => {
            event.preventDefault();
            if (!invalid) onApply(cart.map(item => ({ ...item, overridePercent: overrides.get(item) })), Number(fixed));
        }}>
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold">Sale discounts</h3>
                <button type="button" onClick={close} aria-label="Cancel discounts" className="pos-button pos-icon-button"><X size={18} /></button>
            </div>
            {cart.length > 0 && <>
                <p className="text-sm text-ui-muted">Change the percentage on each item for this sale only. Enter 0 to remove its discount or leave blank to use the scheduled price.</p>
                {cart.map((item, i) => {
                    const rate = activePercent(item.product, now);
                    return <label key={lineKey(item)} className="grid grid-cols-[1fr_5rem] items-center gap-2 text-sm">
                        <span className="min-w-0 wrap-anywhere">
                            <strong>{item.quantity} × {item.product.name}</strong>
                            <span className="block text-ui-muted">{optionText(item)}</span>
                            <span className="block text-ui-muted">{formatPrice(draft.unitPrice(item))} each · {rate}% scheduled</span>
                        </span>
                        <span className="relative">
                            <input type="number" min="0" max="99" step="1" className="pos-field !pr-6" placeholder={String(rate)}
                                aria-label={'Percent off ' + item.product.name + ' ' + optionText(item)}
                                value={lines[i]} onChange={event => setLines(lines.map((line, j) => i === j ? event.target.value : line))} />
                            <span className="pointer-events-none absolute right-2 top-3 text-ui-muted">%</span>
                        </span>
                    </label>;
                })}
            </>}
            <label className="block text-sm font-semibold">Extra order discount (TSh)
                <input type="number" min="0" step="0.01" max={subtotal} className="pos-field mt-1" placeholder="0"
                    value={fixed} onChange={event => setFixed(event.target.value)} />
            </label>
            {invalid && <p role="alert" className="text-sm text-ui-error-text">Enter an amount between 0 and {formatPrice(subtotal)}.</p>}
            <div className="flex flex-wrap justify-between gap-1 font-semibold">Subtotal after discounts <span>{formatPrice(Math.max(0, subtotal - Number(fixed)))}</span></div>
            <button disabled={invalid} className="pos-button seller-tool-primary w-full">Apply discounts</button>
        </form>
    </dialog>;
}

export default function PointOfSale({ activeStore }) {
    const navigate = useNavigate();
    const [params,setParams] = useSearchParams();
    const storeId = Number(params.get('store'));
    const [bookingId,selectBooking] = useState(params.get('booking') || '');
    const [seated,setSeated] = useState([]);
    const booking = seated.find(b=>String(b.id)===bookingId);
    const meal = booking?.linked_order;
    const prepaid = ['READY','COMPLETED'].includes(meal?.state) ? Number(meal.total_amount) : 0;
    const pendingMeal = meal && !['READY','COMPLETED','CANCELLED','EXPIRED','REFUNDED'].includes(meal.state);
    const deposit = Number(booking?.deposit_amount || 0);
    const { token, userRole } = useAppStore();
    const { formatPrice } = useCurrency('base');
    const [isLoading, setIsLoading] = useState(true);
    const [storeDetails, setStoreDetails] = useState(null);
    const [products, setProducts] = useState([]);

    // POS State
    const [cart, setCart] = useState([]);
    const [customItems, setCustomItems] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeCategory, setActiveCategory] = useState('ALL');
    const [customerName, setCustomerName] = useState('');
    const [skipKitchen, setSkipKitchen] = useState(true);
    const [discountAmount, setDiscountAmount] = useState(0);
    const [fulfillmentMode, setFulfillmentMode] = useState('TAKEAWAY');

    // Modals
    const [optionProduct, setOptionProduct] = useState(null);
    const [showCustomItemModal, setShowCustomItemModal] = useState(false);
    const [customItemDraft, setCustomItemDraft] = useState({ name: '', price: '' });

    const [showDiscountModal, setShowDiscountModal] = useState(false);

    const [lastSale, setLastSale] = useState(null);
    const [showSaleSuccess, setShowSaleSuccess] = useState(false);
    const [activeTab, setActiveTab] = useState(bookingId ? 'cart' : 'products');
    const [isProcessing, setIsProcessing] = useState(false);
    const [printOrder, setPrintOrder] = useState(null);
    const clearPrintOrder = useCallback(() => setPrintOrder(null), [setPrintOrder]);

    const searchInputRef = useRef(null);

    useEffect(() => {
        if (!token || activeStore === undefined) return;

        const controller = new AbortController();
        const request = activeStore && (!storeId || Number(activeStore.id) === storeId)
            ? Promise.resolve({ data: activeStore })
            : apiClient.get(storeId ? '/stores/'+storeId+'/' : '/stores/my_store/', { signal: controller.signal });
        request.then(async ({ data: store }) => {
            if (controller.signal.aborted) return;
            if (!store?.id) throw new Error('POS requires a store');
            const catalog = await loadDashboardList('/products/', { store: store.id, page_size: 100 }, controller.signal);
            if (controller.signal.aborted) return;
            setStoreDetails(store);
            setProducts(catalog.filter(product => product.is_active));
        }).catch(error => {
            if (controller.signal.aborted) return;
            console.error("Error fetching store data:", error);
            toast.error("Failed to load store catalog");
        }).finally(() => {
            if (!controller.signal.aborted) setIsLoading(false);
        });

        return () => controller.abort();
    }, [token,storeId,activeStore]);

    useEffect(()=>{
        if(!storeDetails || storeDetails.store_type!=='RESTAURANT' || !['SELLER','ADMIN','SUPERUSER'].includes(userRole))return;
        const controller=new AbortController();
        const refresh=()=>loadDashboardList('/reservations/',{store:storeDetails.id,group:'Seated'},controller.signal)
            .then(rows=>{if(!controller.signal.aborted)setSeated(rows.filter(b=>b.verified_at && b.session_id));})
            .catch(()=>{if(!controller.signal.aborted)setSeated([]);});
        refresh();
        const timer=setInterval(refresh,12000);
        window.addEventListener('focus',refresh);
        return ()=>{controller.abort();clearInterval(timer);window.removeEventListener('focus',refresh);};
    },[storeDetails,userRole]);

    useEffect(() => {
        if (!isLoading && activeTab === 'products' && window.innerWidth >= 768 && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            searchInputRef.current?.focus();
        }
    }, [activeTab, isLoading]);

    useEffect(() => {
        if (!showSaleSuccess) return;
        const timeout = window.setTimeout(() => setShowSaleSuccess(false), 1500);
        return () => window.clearTimeout(timeout);
    }, [showSaleSuccess]);

    // Derived Data
    const categories = useMemo(() => {
        const cats = new Map([['ALL', 'All products']]);
        products.forEach(p => {
            if (p.category && p.category_name) cats.set(p.category, p.category_name);
        });
        return Array.from(cats);
    }, [products]);

    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const matchesCat = activeCategory === 'ALL' || p.category === activeCategory;
            const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                  (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
            return matchesCat && matchesSearch;
        });
    }, [products, activeCategory, searchQuery]);

    const itemCount = [...cart, ...customItems].reduce((count, item) => count + item.quantity, 0);
    const now = useSaleClock(cart.map(item => item.product));
    const overrides = new Map(cart.filter(item => item.overridePercent != null).map(item => [item, item.overridePercent]));
    const quote = quoteCart(cart, null, now, overrides);
    const subtotal = useMemo(() => {
        const productsTotal = quote.subtotal;
        const customTotal = customItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        return Math.round((productsTotal + customTotal) * 100) / 100;
    }, [quote, customItems]);

    const total = Math.max(0, subtotal - discountAmount);

    const balance = Math.round((total-deposit)*100)/100;
    const canSettle = discountAmount <= subtotal && (bookingId ? !!booking && !pendingMeal : itemCount > 0);

    // Cart Actions
    const addProductLine = (item) => {
        const existing = cart.find(line => lineKey(line) === lineKey(item));
        const updated = mergeCart(cart, { ...item, overridePercent: existing?.overridePercent });
        if (!updated) {
            toast.error('Check your selections and available stock.');
            return false;
        }
        setCart(updated);
        setOptionProduct(null);
        setShowSaleSuccess(false);
        setSearchQuery('');
        if (window.innerWidth >= 768 && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            searchInputRef.current?.focus();
        }
        return true;
    };

    const selectProduct = (product) => {
        if (Array.isArray(product.options) && product.options.length) {
            setOptionProduct(product);
        } else {
            addProductLine({ product, quantity: 1 });
        }
    };

    const updateQty = (item, delta) => {
        const quantity = Math.max(1, item.quantity + delta);
        if (item.isCustom) {
            setCustomItems(previous => previous.map(line => line.id === item.id ? { ...line, quantity } : line));
        } else {
            const updated = mergeCart(cart, { ...item, quantity }, item);
            if (updated) setCart(updated);
            else toast.error('Check your selections and available stock.');
        }
    };

    const removeLineItem = (item) => {
        if (item.isCustom) {
            setCustomItems(previous => previous.filter(line => line.id !== item.id));
        } else {
            setCart(previous => previous.filter(line => lineKey(line) !== lineKey(item)));
        }
    };

    const addCustomItem = () => {
        if (!customItemDraft.name || !customItemDraft.price) {
            toast.error("Name and price required");
            return;
        }
        setCustomItems(prev => [...prev, {
            id: 'custom_' + Date.now(),
            name: customItemDraft.name,
            price: parseFloat(customItemDraft.price),
            quantity: 1,
            isCustom: true
        }]);
        setCustomItemDraft({ name: '', price: '' });
        setShowCustomItemModal(false);
        setShowSaleSuccess(false);
    };

    const clearCart = () => {
        setCart([]);
        setCustomItems([]);
        setDiscountAmount(0);
        setCustomerName('');
        selectBooking('');
        if(params.has('booking'))setParams({store:String(storeId)},{replace:true});
    };

    const handleCheckout = async () => {
        if (isProcessing || !canSettle) return;
        const repeated = prepaid && meal.items.some(line=>cart.some(item=>Number(item.id)===line.product_id));
        if (repeated && !window.confirm('This cart includes food already paid for in the pre-order. Confirm these are extra servings.')) return;
        if (booking && !window.confirm((balance<0?'Return '+formatPrice(-balance):balance>0?'Collect '+formatPrice(balance):'Nothing due')+' · Table '+booking.table_number+'\nConfirm payment or change has been settled and close this table.')) return;
        if (!booking && cart.length === 0 && customItems.length === 0) {
            toast.error("Cart is empty");
            return;
        }

        if (!storeDetails?.id) {
            toast.error('Store details are unavailable.');
            return;
        }

        setShowSaleSuccess(false);
        const payload = {
            store: storeDetails.id,
            fulfillment_mode: fulfillmentMode,
            is_instant_payment: true,
            payment_message: `POS Terminal: ${customerName.trim() || 'Walk-in'}`,
            discount_amount: discountAmount,
            pos_custom_items: customItems.map(i => ({ name: i.name, price: i.price, quantity: i.quantity })),
            items: cart.map(item => ({
                ...orderLine(item, quote),
                ...(item.overridePercent == null ? {} : { discount_percent: item.overridePercent }),
            }))
        };

        setIsProcessing(true);
        try {
            if(booking){
                const {data}=await apiClient.post('/sessions/'+booking.session_id+'/settle/',{
                    ...payload, expected_balance:balance, expected_prepaid:prepaid, settled:true
                });
                setLastSale(data);
                setSeated(rows=>rows.filter(b=>b.id!==booking.id));
                clearCart();
                setShowSaleSuccess(true);
                return;
            }
            const res = await apiClient.post('/orders/', payload);
            const orderId = res.data.id;
            let currentOrderState = res.data.state;

            if (skipKitchen) {
                // Iteratively transition the order to COMPLETED
                if (currentOrderState === 'QUEUED') {
                    try {
                        const transitionRes = await apiClient.post(`/orders/${orderId}/advance_state/`, { state: 'PREPARING' });
                        currentOrderState = transitionRes.data.order_state || transitionRes.data.state;
                    } catch (e) {
                        console.error("Failed to transition QUEUED -> PREPARING:", e);
                    }
                }
                if (currentOrderState === 'PREPARING') {
                    try {
                        const transitionRes = await apiClient.post(`/orders/${orderId}/advance_state/`, { state: 'READY' });
                        currentOrderState = transitionRes.data.order_state || transitionRes.data.state;
                    } catch (e) {
                        console.error("Failed to transition PREPARING -> READY:", e);
                    }
                }
                if (currentOrderState === 'READY') {
                    try {
                        const transitionRes = await apiClient.post(`/orders/${orderId}/advance_state/`, { state: 'COMPLETED' });
                        currentOrderState = transitionRes.data.order_state || transitionRes.data.state;
                    } catch (e) {
                        console.error("Failed to transition READY -> COMPLETED:", e);
                    }
                }
            }

            setLastSale({
                ...res.data,
                state: currentOrderState,
                customer_display_name: customerName.trim() || 'Walk-in customer',
            });
            clearCart();
            setShowSaleSuccess(true);
        } catch (error) {
            const message = firstValidationMessage(error.response?.data);
            toast.error(message || 'Payment failed');
        } finally {
            setIsProcessing(false);
        }
    };

    if (isLoading) {
        return (
            <PosSkeleton />
        );
    }

    return (
        <div className="seller-tool seller-tool-pos w-full flex flex-col overflow-hidden">
            <header className="pos-header">
                <div className="flex items-center gap-3 min-w-0">
                    <button
                        aria-label="Back to dashboard"
                        onClick={() => navigate(userRole === 'CHAPUUSTAFF' ? '/staff-portal' : '/seller')}
                        className="pos-button pos-icon-button"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <BrandMark className="hidden size-7 sm:block" />
                    <h1 className="text-ui-text">Point of sale</h1>
                </div>
                <p className="pos-store-name truncate" title={storeDetails?.name}><StoreName truncate business={storeDetails?.is_business}>{storeDetails?.name}</StoreName></p>
                <div className="flex items-center justify-self-end gap-2 sm:gap-4">
                    <div className="hidden md:flex items-center gap-1.5 text-ui-muted text-sm tabular-nums">
                        <Clock size={16} aria-hidden="true" />
                        <time>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                    </div>
                    <button
                        type="button"
                        onClick={() => setActiveTab(activeTab === 'history' ? 'products' : 'history')}
                        className="pos-button pos-history-toggle"
                        aria-pressed={activeTab === 'history'}
                    >
                        <History size={18} /> Sales history
                    </button>
                    {activeTab !== 'history' && (
                        <button onClick={clearCart} disabled={isProcessing} className="pos-button pos-clear">
                            Clear order
                        </button>
                    )}
                </div>
            </header>

            <div className="pos-tabs">
                <button onClick={() => setActiveTab('products')} aria-pressed={activeTab === 'products'} className="pos-button">
                    <ShoppingBag size={18} /> Menu
                </button>
                <button onClick={() => setActiveTab('cart')} aria-pressed={activeTab === 'cart'} className="pos-button">
                    <ShoppingCart size={18} /> Cart <span className="pos-tab-count" aria-live="polite">{itemCount}</span>
                </button>
                <button onClick={() => setActiveTab('history')} aria-pressed={activeTab === 'history'} className="pos-button">
                    <History size={18} /> History
                </button>
            </div>

            {activeTab === 'history' && (
                <PosSalesHistory storeId={storeDetails?.id} formatPrice={formatPrice} onPrint={setPrintOrder} />
            )}

            <div className="pos-workspace" hidden={activeTab === 'history'}>
                <section aria-label="Product catalog" inert={isProcessing} className={`pos-catalog ${activeTab === 'products' ? 'flex' : 'hidden md:flex'}`}>
                    <div className="pos-catalog-tools">
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ui-muted" size={18} />
                            <input
                                ref={searchInputRef}
                                type="text"
                                aria-label="Search products or scan barcode"
                                placeholder="Search products"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pos-search"
                            />
                        </div>
                        {categories.length > 1 && (
                            <div role="group" aria-label="Product categories">
                                <CategoryScroller variant="pills">
                                    {categories.map(([cat, label]) => (
                                        <button
                                            key={cat}
                                            onClick={() => setActiveCategory(cat)}
                                            aria-pressed={activeCategory === cat}
                                            className={`pos-button shrink-0 whitespace-nowrap ${activeCategory === cat ? 'seller-tool-primary' : ''}`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </CategoryScroller>
                            </div>
                        )}
                    </div>

                    <div className="pos-products custom-scrollbar">
                        {filteredProducts.length === 0 ? (
                            <div className="pos-empty">
                                <Search size={24} aria-hidden="true" />
                                <p>No products found</p>
                            </div>
                        ) : (
                            <div className="pos-product-grid">
                                {filteredProducts.map(product => {
                                    const image = product.thumbnail_url || product.image_url || product.image;
                                    const soldOut = product.computed_is_available === false;
                                    return (
                                        <button
                                            key={product.id}
                                            type="button"
                                            onClick={() => selectProduct(product)}
                                            disabled={soldOut}
                                            className="pos-product"
                                        >
                                            <div className="pos-product-image">
                                                {image ? (
                                                    <CatalogImage src={product.image_url || product.image} thumbnailUrl={product.thumbnail_url} alt="" />
                                                ) : (
                                                    <ShoppingBag size={26} aria-hidden="true" />
                                                )}
                                            </div>
                                            <div className="pos-product-details">
                                                <span className="pos-product-name line-clamp-2">{product.name}</span>
                                                <div className="pos-product-meta">
                                                    <span className="pos-product-price"><SalePrice product={product} formatPrice={formatPrice} /></span>
                                                    {soldOut ? <span className="text-xs text-ui-muted">Sold out</span> : (
                                                        <span className="pos-product-add"><Plus size={14} aria-hidden="true" /> Add</span>
                                                    )}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </section>

                <section aria-labelledby="pos-cart-title" className={`pos-cart ${activeTab === 'cart' ? 'flex' : 'hidden md:flex'}`}>
                    <div className="pos-cart-header">
                        <h2 id="pos-cart-title" className="text-lg font-bold text-ui-text tracking-tight">Current order</h2>
                        <span className="pos-cart-count" aria-live="polite">{itemCount} {itemCount === 1 ? 'item' : 'items'}</span>
                    </div>

                    <div className="pos-cart-scroll custom-scrollbar" inert={isProcessing}>
                        {(seated.length>0 || bookingId) && <select className="pos-field" aria-label="Seated reservation" value={bookingId}
                            onChange={e=>{selectBooking(e.target.value);setShowSaleSuccess(false);}}>
                            <option value="">Regular sale</option>
                            {bookingId && !booking && <option value={bookingId}>Checking table availability…</option>}
                            {seated.map(b=><option key={b.id} value={b.id}>Table {b.table_number} · {b.customer_name} · #{b.id}</option>)}
                        </select>}
                        {booking && <div className="text-sm space-y-1">
                            {pendingMeal && <p role="alert">Meal {meal.code ?? meal.id} · {meal.state.replaceAll('_',' ')}. Finish the meal order before closing.</p>}
                            {prepaid>0 && <><strong className="text-ui-success-text">Already paid · {meal.code ?? meal.id}</strong>
                                {meal.items.map(item=><p key={item.id}>{item.quantity} × {item.product_name}</p>)}</>}
                            <p className="text-ui-muted">Add only new items served at the table.</p>
                        </div>}
                        <div className="pos-cart-items">
                            {itemCount === 0 ? (
                                <div className="pos-empty">
                                    <ShoppingBag size={24} aria-hidden="true" />
                                    <p>{booking?'No additional items':'Cart is empty'}</p>
                                </div>
                            ) : (
                                [...cart, ...customItems].map(item => {
                                    const name = item.isCustom ? item.name : item.product.name;
                                    const price = item.isCustom ? item.price : quote.unitPrice(item);
                                    const options = item.isCustom ? '' : optionText(item);
                                    return (
                                        <div key={item.isCustom ? item.id : lineKey(item)} className="pos-cart-line">
                                            <div className="flex-1 min-w-0">
                                                <h3 className="text-ui-text font-bold text-sm">
                                                    {item.isCustom && <Tag size={12} aria-hidden="true" className="inline mr-1 text-ui-muted" />}
                                                    {name}
                                                </h3>
                                                {!item.isCustom && (item.overridePercent != null || activePercent(item.product, now) > 0) &&
                                                    <p className="text-xs font-semibold text-ui-success-text">{item.overridePercent == null
                                                        ? activePercent(item.product, now) + '% off' : 'POS override · ' + item.overridePercent + '%'}</p>}
                                                {options && <p className="text-sm text-ui-muted">{options}</p>}
                                                <p className="text-ui-muted font-semibold text-sm mt-0.5">{formatPrice(price)}</p>
                                            </div>
                                            <div className="pos-quantity">
                                                <button aria-label={`Decrease quantity for ${name}`} onClick={() => updateQty(item, -1)}><Minus size={14} /></button>
                                                <span className="text-sm font-bold tabular-nums">{item.quantity}</span>
                                                <button aria-label={`Increase quantity for ${name}`} onClick={() => updateQty(item, 1)}><Plus size={14} /></button>
                                            </div>
                                            <button aria-label={`Remove ${name}`} onClick={() => removeLineItem(item)} className="pos-icon-button text-ui-error-text hover:bg-ui-error-bg shrink-0">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div className="pos-order-options">
                            <div className="grid grid-cols-2 gap-2">
                                <button onClick={() => setShowCustomItemModal(true)} className="pos-button">
                                    <Plus size={16} /> Misc item
                                </button>
                                <button onClick={() => setShowDiscountModal(true)} className="pos-button">
                                    <Tag size={16} /> Discount
                                </button>
                            </div>
                            {!bookingId && <><div>
                                <label htmlFor="pos-customer-name" className="text-xs font-semibold text-ui-muted mb-1.5 block">Customer name</label>
                                <input
                                    type="text" id="pos-customer-name"
                                    placeholder="Walk-in customer"
                                    value={customerName}
                                    onChange={(e) => setCustomerName(e.target.value)}
                                    className="pos-field"
                                />
                            </div>
                            <button
                                type="button"
                                onClick={() => setSkipKitchen(!skipKitchen)}
                                aria-pressed={skipKitchen}
                                className="pos-button pos-kitchen"
                            >
                                <span>Skip kitchen queue</span>
                                <span className="pos-switch" aria-hidden="true" />
                            </button>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={() => setFulfillmentMode('TAKEAWAY')} aria-pressed={fulfillmentMode === 'TAKEAWAY'}
                                    className={`pos-button ${fulfillmentMode === 'TAKEAWAY' ? 'seller-tool-primary' : ''}`}
                                >
                                    <Coffee size={16} /> Takeaway
                                </button>
                                <button
                                    onClick={() => setFulfillmentMode('DINE_IN')} aria-pressed={fulfillmentMode === 'DINE_IN'}
                                    className={`pos-button ${fulfillmentMode === 'DINE_IN' ? 'seller-tool-primary' : ''}`}
                                >
                                    <UtensilsCrossed size={16} /> Dine-in
                                </button>
                            </div></>}
                        </div>
                    </div>

                    <div className="pos-checkout">
                        <div className="flex justify-between gap-2 text-sm text-ui-muted">
                            <span>{booking?'New items':'Subtotal'}</span>
                            <span>{formatPrice(subtotal)}</span>
                        </div>
                        {discountAmount > subtotal && <p role="alert" className="text-sm text-ui-error-text">Reduce the order discount to continue.</p>}
                        {discountAmount > 0 && (
                            <div className="flex justify-between gap-2 text-sm text-ui-muted">
                                <span>Discount</span>
                                <span>−{formatPrice(discountAmount)}</span>
                            </div>
                        )}
                        {booking && <>
                            <div className="flex justify-between text-sm"><span>Full bill</span><span>{formatPrice(total+prepaid)}</span></div>
                            {prepaid>0 && <div className="flex justify-between text-sm text-ui-success-text"><span>Pre-order paid</span><span>−{formatPrice(prepaid)}</span></div>}
                            <div className="flex justify-between text-sm text-ui-success-text"><span>Table deposit</span><span>−{formatPrice(deposit)}</span></div>
                        </>}
                        <div className="pos-total">
                            <span>{booking ? balance<0?'Return to guest':'Balance due':'Total'}</span>
                            <strong>{formatPrice(Math.abs(balance))}</strong>
                        </div>
                        <div className="pos-checkout-actions">
                            <button
                                onClick={handleCheckout}
                                disabled={isProcessing || !canSettle}
                                className={`pos-button pos-checkout-button ${canSettle && !isProcessing ? 'seller-tool-primary' : ''}`}
                                data-sale-complete={showSaleSuccess || undefined}
                            >
                                {!isProcessing && (
                                    showSaleSuccess ? <CheckCircle2 size={20} aria-hidden="true" /> : <CreditCard size={20} aria-hidden="true" />
                                )}
                                <span aria-live="polite">
                                    {isProcessing ? 'Processing…' : showSaleSuccess ? 'Sale complete' : booking?'Settle table':'Checkout'}
                                </span>
                            </button>
                            {lastSale && (
                                <button
                                    type="button"
                                    onClick={() => setPrintOrder({ ...lastSale })}
                                    className="pos-button pos-icon-button"
                                    title="Print last receipt"
                                    aria-label="Print last receipt"
                                >
                                    <Printer size={18} />
                                </button>
                            )}
                        </div>
                    </div>
                </section>
            </div>

            {/* Modals */}
            {optionProduct && (
                <ProductDetailsModal
                    product={optionProduct}
                    store={storeDetails}
                    formatPrice={formatPrice}
                    onClose={() => setOptionProduct(null)}
                    onConfirm={addProductLine}
                    cartItems={cart}
                />
            )}
            <AnimatePresence>
                {showCustomItemModal && (
                    <div className="fixed inset-0 seller-tool-overlay backdrop-blur-sm z-[200] flex items-center justify-center p-4">
                        <Motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} className="seller-tool-modal bg-ui-panel w-full max-w-sm rounded-2xl p-4 md:p-6">
                            <div className="flex justify-between items-center mb-6">
                                <h3 className="text-lg font-black text-ui-text uppercase tracking-tight">Add Misc Item</h3>
                                <button onClick={() => setShowCustomItemModal(false)} aria-label="Close dialog" className="pos-button pos-icon-button"><X size={20} /></button>
                            </div>
                            <div className="space-y-4">
                                <div>
                                    <label className="text-xs font-bold text-ui-muted uppercase tracking-widest mb-1 block">Item Name</label>
                                    <input type="text" autoFocus value={customItemDraft.name} onChange={e => setCustomItemDraft(p => ({...p, name: e.target.value}))} className="w-full bg-ui-canvas rounded-xl px-4 py-3 text-ui-text text-sm focus:border-ui-focus outline-none" placeholder="e.g. Special Request" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-ui-muted uppercase tracking-widest mb-1 block">Price (TZS)</label>
                                    <input type="number" value={customItemDraft.price} onChange={e => setCustomItemDraft(p => ({...p, price: e.target.value}))} className="w-full bg-ui-canvas rounded-xl px-4 py-3 text-ui-text text-sm focus:border-ui-focus outline-none" placeholder="0.00" />
                                </div>
                                <button onClick={addCustomItem} className="w-full py-3.5 mt-2 rounded-full seller-tool-primary font-black text-sm transition-colors">Add to Order</button>
                            </div>
                        </Motion.div>
                    </div>
                )}

                {showDiscountModal && <SaleDiscounts cart={cart} amount={discountAmount}
                    extras={subtotal - quote.subtotal} formatPrice={formatPrice} close={() => setShowDiscountModal(false)}
                    onApply={(items, amount) => {
                        setCart(items);
                        setDiscountAmount(amount);
                        setShowDiscountModal(false);
                    }} />}
            </AnimatePresence>

            {printOrder && <PrintOrderSlip order={printOrder} receipt onDone={clearPrintOrder} />}
        </div>
    );
}
