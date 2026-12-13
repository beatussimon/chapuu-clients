import { useSaleClock } from './SalePrice';
import { activePercent, salePrice } from '../utils/pricing/price';
import { StoreName } from './SellerBadge';
import { useAvailability } from '../hooks/useBillingLive';
import { ProductFavorite } from './ProductActions';
import BrandMark from './BrandMark';
import { useLayoutEffect, useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Check, Clock, MessageSquare, Minus, Plus, X } from 'lucide-react';
import { ReviewStar } from './ReviewStars';
import type { CartItem, Product, Store } from '../types';
import { useAppStore } from '../store/useStore';
import apiClient from '../api/client';
import toast from 'react-hot-toast';
import OptimizedImage from './OptimizedImage';
import { storePoint } from '../utils/storeContact';
import ProductSeller, { ProductLocation } from './ProductSeller';
import { RelatedProducts } from './RelatedProducts';
import { CustomerReviews } from './CustomerReviews';
import { availableQuantity, initialOptions, limits, lineKey, unitPrice, validGroup } from '../utils/productOptions';
import './ProductDetailsModal.css';

type Props = {
    product: Product;
    store?: Store | null;
    refresh?: boolean;
    initialItem?: CartItem;
    cartItems?: CartItem[];
    onConfirm?: (item: CartItem) => boolean | void;
    onRelated?: (next: Product) => void;
    onClose: () => void;
    formatPrice: (price: number | string) => string;
};

// Let the overview scroll away before either list takes over wheel and touch input.
function trackColumns(row: HTMLDivElement | null) {
    const sheet = row?.parentElement;
    if (!row || !sheet) return;
    const update = () => {
        row.classList.toggle('is-aligned', sheet.scrollHeight - sheet.clientHeight - sheet.scrollTop <= 1);
    };
    const resize = new ResizeObserver(update);
    resize.observe(sheet);
    if (row.previousElementSibling) resize.observe(row.previousElementSibling);
    sheet.addEventListener('scroll', update, { passive: true });
    update();
    return () => {
        resize.disconnect();
        sheet.removeEventListener('scroll', update);
    };
}

function ProductForm({ product, store, onRelated, onClose, initialItem, onConfirm, cartItems, formatPrice, headingId }: Props & {
    headingId: string;
}) {
    const { cart, addToCart } = useAppStore();
    const groups = product.options || [];
    const [selections, setSelections] = useState<Record<string, string | string[]>>(() => {
        const values = initialOptions(product);
        for (const group of groups) {
            const value = initialItem?.selected_options?.[group.id];
            if (value !== undefined && validGroup(group, value)) values[group.id] = value;
        }
        return values;
    });
    const [quantity, setQuantity] = useState(initialItem?.quantity ?? 1);
    const [image, setImage] = useState(0);
    const [error, setError] = useState('');
    const [attempted, setAttempted] = useState(false);
    const reviews = useRef<HTMLDivElement>(null);
    const images = [...new Set([product.image_url || product.image || product.thumbnail_url, product.image2_url].filter(Boolean))];
    const item = { product, store, quantity, selected_options: selections };
    const combinedQuantity = (cartItems ?? cart).reduce((sum, line) =>
        line.product.id === product.id && (!initialItem || lineKey(line) !== lineKey(initialItem))
            ? sum + line.quantity : sum, quantity);
    const percent = activePercent(product, useSaleClock([product]));
    const price = unitPrice(item, combinedQuantity);
    const rates = [{ min_quantity: 1, unit_price: product.price }, ...(product.volume_prices ?? [])];
    const capacity = availableQuantity(cartItems ?? cart, product, initialItem);
    const prep = product.prep_time_minutes ?? product.estimated_prep_time_minutes;
    const sellerName = store?.name || product.store_name;
    const reviewCount = Number(product.review_count);
    const averageRating = Number(product.avg_rating);
    const reviewSummary = Number.isSafeInteger(reviewCount) && reviewCount > 0 && averageRating >= 1 && averageRating <= 5
        ? averageRating.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
        : '';
    const missing = groups.find(group => !validGroup(group, selections[group.id]));
    const reason = !onConfirm && store?.is_open === false ? 'Store closed'
        : product.is_active === false || product.computed_is_available === false ? 'Unavailable'
        : capacity === 0 ? 'No more available'
        : quantity > capacity ? 'Only ' + capacity + ' available'
        : !Number.isFinite(price) || price > 99999999.99 ? 'Price unavailable' : '';
    const reviewChanges = initialItem && JSON.stringify(initialItem.product.options || []) !== JSON.stringify(groups);
    const nextImage = image + 1 < images.length ? image + 1 : 0;
    const choicesId = (groupId: string) => headingId + '-choices-' + groupId;
    const feedback = reason || error || (attempted && missing ? 'Review your choice for ' + missing.title + '.' : '');

    const browsing = store && !initialItem && !onConfirm;
    const visuals = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const [mapBelowPhoto, setMapBelowPhoto] = useState(false);
    useLayoutEffect(() => {
        const gallery = visuals.current;
        const details = content.current;
        if (!gallery || !details || !browsing || !storePoint(store)) {
            setMapBelowPhoto(false);
            return;
        }
        const desktop = window.matchMedia('(min-width: 48rem)');
        const measure = () => {
            // Measure through the seller card only, so moving the map cannot flip the decision.
            const seller = details.querySelector('[aria-label="Seller info"]');
            if (!seller) return;
            const rightHeight = seller.getBoundingClientRect().bottom - details.getBoundingClientRect().top;
            const room = gallery.clientHeight - gallery.clientWidth;
            const mapSpace = 20 * parseFloat(getComputedStyle(document.documentElement).fontSize);
            setMapBelowPhoto(desktop.matches && room >= mapSpace &&
                rightHeight + mapSpace > gallery.clientHeight && rightHeight > gallery.clientWidth);
        };
        const observer = new ResizeObserver(measure);
        observer.observe(gallery);
        observer.observe(details);
        desktop.addEventListener('change', measure);
        measure();
        return () => {
            observer.disconnect();
            desktop.removeEventListener('change', measure);
        };
    }, [browsing, store, images.length]);
    const location = browsing && <ProductLocation store={store} />;

    function confirm() {
        if (reason) return;
        if (missing) {
            setAttempted(true);
            const choices = document.getElementById(choicesId(missing.id));
            choices?.focus({ preventScroll: true });
            choices?.scrollIntoView({ block: 'start' });
            return;
        }
        if (onConfirm) {
            if (onConfirm(item) === false) return;
        } else {
            if (!addToCart(product, quantity, store, selections, initialItem)) {
                setError('Check the available quantity and try again.');
                return;
            }
            if (initialItem) toast.success('Cart updated');
            else if (window.matchMedia('(min-width: 64rem)').matches) toast.success('Added ' + product.name);
        }
        onClose();
    }

    function changeQuantity(next: number) {
        setError('');
        setQuantity(next);
    }

    return <>
        <div className={'product-sheet-body' + (images.length ? ' product-sheet-body--with-image' : '') +
            (browsing ? ' product-sheet-body--browse' : '')}>
            <div className="product-sheet-overview">
                {images.length > 0 && <div ref={visuals} className="product-sheet-visuals">
                    <div className="product-sheet-media">
                        <OptimizedImage key={image} eager src={images[image]} alt={product.name} placeholderType="product"
                            wrapperClassName="product-sheet-image" className="h-full w-full object-cover" />
                        {images.length > 1 && <button type="button" className="product-sheet-gallery"
                            onClick={() => setImage(nextImage)} aria-label={'Show product photo ' + (nextImage + 1) + ' of ' + images.length}>
                            <span aria-live="polite">{image + 1} / {images.length}</span>
                            <ArrowRight size={16} aria-hidden="true" />
                        </button>}
                    </div>
                    {mapBelowPhoto && location}
                </div>}
                <div ref={content} className="product-sheet-content">
                    <header className="product-sheet-intro">
                        {sellerName && <p className="product-sheet-seller"><StoreName business={store?.is_business ?? product.store_is_business}>{sellerName}</StoreName></p>}
                        <h2 id={headingId} className="product-sheet-title">{product.name}</h2>
                        <div className="product-sheet-meta">
                            <strong>{formatPrice(price)} each{percent > 0 && <span className="ml-2 text-sm text-ui-success-text">{percent}% off before extras</span>}</strong>
                            {!onConfirm && <button type="button"
                                className="product-sheet-review-jump"
                                aria-label={reviewSummary ? reviewSummary + ' out of 5, ' + reviewCount + (reviewCount === 1 ? ' review' : ' reviews') : undefined}
                                onClick={() => {
                                    reviews.current?.focus({ preventScroll: true });
                                    reviews.current?.scrollIntoView({ block: 'start' });
                                }}>
                                {reviewSummary ? <>
                                    <ReviewStar size={15} />
                                    <span>{reviewSummary}</span>
                                    <span className="product-sheet-review-count">({reviewCount.toLocaleString()})</span>
                                </> : <><MessageSquare size={16} aria-hidden="true" /> Reviews</>}
                            </button>}
                            {Number(prep) > 0 && <span><Clock size={16} aria-hidden="true" />{prep} min prep</span>}
                            {Number.isFinite(capacity) && <span>{capacity} available</span>}
                        </div>
                        {product.description && <p className="product-sheet-description">{product.description}</p>}

                    </header>
                    {rates.length > 1 && <section className="mt-3 rounded-xl bg-ui-inset p-3 text-sm">
                        <p className="mb-2 font-semibold">Quantity prices · before extras</p>
                        {rates.map(({ min_quantity }, i) => {
                            const unit_price = salePrice(product, min_quantity, percent);
                            const next = rates[i+1]?.min_quantity;
                            const active = combinedQuantity >= min_quantity && (!next || combinedQuantity < next);
                            const target = min_quantity - (combinedQuantity - quantity);
                            return <button type="button" key={min_quantity}
                                disabled={target < 1 || target > capacity}
                                aria-label={'Set combined quantity to ' + min_quantity + ' at ' + formatPrice(unit_price) + ' each'}
                                onClick={() => changeQuantity(target)}
                                className={'flex min-h-11 w-full items-center justify-between border-t border-ui-border disabled:opacity-60 ' +
                                    (active ? 'font-bold text-ui-text' : 'text-ui-muted')}>
                                <span>{min_quantity}{next ? '–' + (next - 1) : '+'}{active && ' · Current'}</span>
                                <span>{formatPrice(unit_price)} each</span>
                            </button>;
                        })}
                        <p className="mt-2 text-xs text-ui-muted">Tap a rate to set the quantity. All {combinedQuantity} units share one base price.</p>
                    </section>}
                    {reviewChanges && <p role="status" className="product-sheet-notice">
                        The menu changed. Review your choices before updating.
                    </p>}
                    {groups.map(group => {
                        const single = group.type === 'single';
                        const value = selections[group.id];
                        const selected = Array.isArray(value) ? value : value ? [value] : [];
                        const [min, max] = limits(group);
                        const hint = single ? 'Choose one' : min === max ? 'Choose ' + min
                            : min ? 'Choose ' + min + ' to ' + max : 'Choose up to ' + max;
                        const choices = single && !min ? [{ id: '', name: 'None', price_delta: 0 }, ...group.choices] : group.choices;
                        const id = choicesId(group.id);
                        return <fieldset key={group.id} id={id} tabIndex={-1} className="product-sheet-group"
                            aria-describedby={id + '-hint'}>
                            <legend>{group.title}</legend>
                            <div id={id + '-hint'} className="product-sheet-group-hint">
                                <p>{min ? 'Required' : 'Optional'} · {hint}</p>
                                {!single && <span>{selected.length}/{max} selected</span>}
                            </div>
                            <div className="product-sheet-choices">
                                {choices.map(choice => {
                                    const checked = single ? choice.id === value : selected.includes(choice.id);
                                    const capped = !single && !checked && selected.length >= max;
                                    const delta = Number(choice.price_delta ?? 0);
                                    return <label key={choice.id} className="product-sheet-choice">
                                        <input type={single ? 'radio' : 'checkbox'} name={id} checked={checked} disabled={capped}
                                            onChange={() => {
                                                const next = single ? choice.id : checked
                                                    ? selected.filter(id => id !== choice.id) : [...selected, choice.id];
                                                setError('');
                                                setSelections({ ...selections, [group.id]: next });
                                            }} />
                                        <span className="product-sheet-choice-mark" aria-hidden="true">
                                            {!single && <Check size={12} strokeWidth={3} />}
                                        </span>
                                        <span className="product-sheet-choice-name">{choice.name}</span>
                                        {delta !== 0 && <span className="product-sheet-choice-price">
                                            {delta > 0 ? '+' : '−'}{formatPrice(Math.abs(delta))}
                                        </span>}
                                    </label>;
                                })}
                            </div>
                        </fieldset>;
                    })}
                    {browsing && <ProductSeller store={store} product={product} />}
                    {!mapBelowPhoto && location}
                </div>
            </div>
            {!onConfirm && <div ref={browsing ? trackColumns : undefined} className="product-sheet-more">
                {browsing && onRelated && <div className="product-sheet-column">
                    <RelatedProducts product={product} store={store} onSelect={onRelated} />
                </div>}
                <div className="product-sheet-column">
                    <div className="product-sheet-reviews" ref={reviews} tabIndex={-1} role="region" aria-label="Customer reviews">
                        <CustomerReviews productId={product.id} sellerId={store?.id ?? product.store} />
                    </div>
                </div>
            </div>}
        </div>
        <footer className="product-sheet-footer">
            {feedback && <p className="product-sheet-feedback" role="status">{feedback}</p>}
            <div className="product-sheet-actions">
                <div className="product-sheet-stepper" role="group" aria-label="Quantity">
                    <button type="button" aria-label="Decrease quantity"
                        disabled={quantity <= 1} onClick={() => changeQuantity(quantity - 1)}><Minus size={18} /></button>
                    <span aria-live="polite">{quantity}</span>
                    <button type="button" aria-label="Increase quantity"
                        disabled={quantity >= capacity} onClick={() => changeQuantity(quantity + 1)}><Plus size={18} /></button>
                </div>
                <button type="button" onClick={confirm} disabled={!!reason} className="product-sheet-confirm">
                    <span>{initialItem ? 'Update cart' : 'Add to cart'}</span>
                    {Number.isFinite(price) && price <= 99999999.99 && <span aria-live="polite" className="product-sheet-total">
                        {formatPrice(price * quantity)}
                    </span>}
                </button>
            </div>
        </footer>
    </>;
}

type PublicProduct = Pick<Props, 'onClose' | 'formatPrice' | 'onRelated'> & { productId: number | string; onResolved?: (product: Product) => void };

export function ProductDetailsModal(props: Props | PublicProduct) {
    const dialog = useRef<HTMLDialogElement>(null);
    const headingId = useId();
    const [loaded, setLoaded] = useState<{ product: Product; store: Store } | null>();
    const availability = useAvailability();
    const [retry, setRetry] = useState(0);
    const id = 'productId' in props ? props.productId : props.product.id;
    const storeId = 'productId' in props ? undefined : props.product.store ?? props.store?.id;
    const refresh = 'productId' in props || props.refresh || (!props.store && !props.onConfirm) ||
        (props.store && storeId !== props.store.id);
    useLayoutEffect(() => {
        const el = dialog.current!;
        const overflow = document.body.style.overflow;
        el.showModal();
        document.body.style.overflow = 'hidden';
        return () => { el.close(); document.body.style.overflow = overflow; };
    }, []);
    useEffect(() => {
        if (!refresh) return;
        const controller = new AbortController();
        const signal = controller.signal;
        async function load() {
            const { data: product } = await apiClient.get('/products/' + id + '/', { signal });
            const seller = product.store_id ?? product.store ?? storeId;
            if ((product.id !== id && product.public_id !== id) || !seller || (storeId && seller !== storeId)) throw new Error();
            const { data: store } = await apiClient.get('/stores/' + seller + '/', { signal });
            if (store.id !== seller) throw new Error();
            if (!signal.aborted) setLoaded({ product, store });
        }
        load().catch(() => { if (!signal.aborted) setLoaded(null); });
        return () => controller.abort();
    }, [id, storeId, refresh, retry, availability]);
    const matching = loaded && (loaded.product.id === id || loaded.product.public_id === id);
    const onResolved = 'productId' in props ? props.onResolved : undefined;
    useEffect(() => {
        if (matching) onResolved?.(loaded.product);
    }, [matching, loaded, onResolved]);
    const expectImage = 'productId' in props || Boolean(props.product.image_url || props.product.image || props.product.thumbnail_url);
    const ready = refresh ? (matching ? loaded : null) : props;
    return <dialog ref={dialog} className="product-sheet" aria-label={ready ? undefined : 'Product details'}
        aria-labelledby={ready ? headingId : undefined}
        onCancel={props.onClose} onClick={event => { if (event.target === dialog.current) props.onClose(); }}>
        <div className="product-sheet-layout">
            <div className="product-sheet-bar">
                <button type="button" onClick={props.onClose} aria-label="Close product details" className="product-sheet-close">
                    <X size={21} />
                </button>
                <BrandMark />
                {ready && !('onConfirm' in props && props.onConfirm) && <ProductFavorite key={id} product={ready.product} toolbar />}
            </div>
            {ready ? <ProductForm key={id} {...props} {...ready} headingId={headingId} />
                : loaded !== null ? <div role="status" aria-label="Loading product details" className={'product-sheet-body motion-safe:animate-pulse' + (expectImage ? ' product-sheet-body--with-image' : '')}>
                    <div className="product-sheet-overview">
                        {expectImage && <div className="product-sheet-visuals"><div className="product-sheet-media bg-ui-inset" /></div>}
                        <div className="space-y-3 p-4">
                            <div className="h-6 w-3/4 rounded-xl bg-ui-inset" />
                            <div className="h-4 w-1/3 rounded-xl bg-ui-inset" />
                            <div className="h-11 rounded-full bg-ui-inset" />
                        </div>
                    </div>
                </div> : <div className="product-sheet-loading">
                    <p role="status">Could not load this item.</p>
                    <button type="button" onClick={() => { setLoaded(undefined); setRetry(retry + 1); }}>
                        Try again
                    </button>
                </div>}
        </div>
    </dialog>;
}

export default ProductDetailsModal;
