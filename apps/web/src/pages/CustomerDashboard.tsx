import SalePrice from '../components/SalePrice';
import { storeReference, storePath } from '../utils/publicLinks';
import { StoreName } from '../components/SellerBadge';
import { storeDirections } from '../utils/storeContact';
import { useAvailability } from '../hooks/useBillingLive';
import { CategoryScroller } from '../components/CategoryScroller';
import BrandMark from '../components/BrandMark';
import { useOpenProduct } from '../hooks/useOpenProduct';
import { ProductFavorite } from '../components/ProductActions';
import { ProductRating, responsiveProductColumns } from '../components/DiscoveryCards';
import { ReviewStar } from '../components/ReviewStars';
import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Navigate, useNavigate, useLocation, useSearchParams, useParams } from 'react-router-dom';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import {
    ChefHat, Plus, Minus, UtensilsCrossed,
    Search, ShoppingBag, X, Phone, Mail,
    ChevronLeft, ChevronRight, Clock, Heart, MapPin, Share2, Navigation, ChevronDown
} from 'lucide-react';
import { useCurrency } from '../utils/useCurrency';
import { AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import OptimizedImage from '../components/OptimizedImage';
import CatalogImage from '../components/CatalogImage';
import { resolveMediaUrl } from '../utils/imageUtils';
import type { Product, Store } from '../types';
import { StoreReviewDialog } from '../components/CustomerReviews';
import { ProductDetailsModal } from '../components/ProductDetailsModal';

type Photo = { src: string; caption?: string };

function storePhotos(store: Store) {
    const photos = new Map<string, Photo>();
    const cover = resolveMediaUrl(store.image_url || store.image);
    if (cover) photos.set(cover, { src: cover });
    for (const image of store.gallery_images ?? []) {
        const src = resolveMediaUrl(image.image_url || image.image);
        if (src) photos.set(src, { src, caption: image.caption });
    }
    return Array.from(photos.values());
}

function StoreGallery({ photos, name, start, close }: {
    photos: Photo[]; name: string; start: number; close: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const touch = useRef<{ x: number; y: number } | null>(null);
    const [index, setIndex] = useState(start);
    const photo = photos[index] ?? photos[0];
    const multiple = photos.length > 1;
    const move = (delta: number) => {
        if (!multiple) return;
        setIndex(current => (current + delta + photos.length) % photos.length);
        triggerHaptic(hapticPatterns.light);
    };
    useLayoutEffect(() => {
        const el = dialog.current!;
        const overflow = document.body.style.overflow;
        el.showModal();
        document.body.style.overflow = 'hidden';
        return () => { el.close(); document.body.style.overflow = overflow; };
    }, []);

    return (
        <dialog ref={dialog} aria-label={name + ' photo gallery'} onCancel={close}
            onClick={event => { if (event.target === dialog.current) close(); }}
            onKeyDown={event => {
                if (event.key === 'ArrowRight') move(1);
                if (event.key === 'ArrowLeft') move(-1);
            }}
            className="m-auto w-full max-w-5xl max-h-dvh bg-transparent p-3 text-white backdrop:bg-black/95 backdrop:backdrop-blur-sm">
            <div className="flex items-center justify-between pb-2">
                <BrandMark light /><span aria-live="polite" className="text-sm tabular-nums">{index + 1} / {photos.length}</span>
                <button type="button" aria-label="Close gallery" onClick={close}
                    className="grid size-11 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={20} /></button>
            </div>
            <div className="relative"
                onTouchStart={event => {
                    const point = event.touches[0];
                    touch.current = event.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
                }}
                onTouchCancel={() => { touch.current = null; }}
                onTouchEnd={event => {
                    if (!touch.current) return;
                    const point = event.changedTouches[0];
                    const dx = point.clientX - touch.current.x;
                    const dy = point.clientY - touch.current.y;
                    touch.current = null;
                    if (Math.abs(dx) > Math.max(48, Math.abs(dy))) move(dx < 0 ? 1 : -1);
                }}>
                <OptimizedImage src={photo.src} alt={photo.caption || name + ' photo ' + (index + 1)}
                    className="size-full object-contain" wrapperClassName="h-[min(70dvh,48rem)] w-full" placeholderType="store" eager />
                {multiple && <>
                    <button type="button" aria-label="Previous photo" onClick={() => move(-1)}
                        className="absolute left-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 hover:bg-black/80">
                        <ChevronLeft size={24} />
                    </button>
                    <button type="button" aria-label="Next photo" onClick={() => move(1)}
                        className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/60 hover:bg-black/80">
                        <ChevronRight size={24} />
                    </button>
                </>}
            </div>
            {photo.caption && <p className="pt-2 text-center text-sm">{photo.caption}</p>}
        </dialog>
    );
}

export default function CustomerDashboard() {
    const [products, setProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [menuError, setMenuError] = useState(false);
    const [menuRetry, setMenuRetry] = useState(0);
    const [userPoints, setUserPoints] = useState<number | null>(null);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [isCategorySearchOpen, setIsCategorySearchOpen] = useState<boolean>(false);
    const openProduct = useOpenProduct();
    const [previewImageProduct, setPreviewImageProduct] = useState<Product | null>(null);
    const [galleryStart, setGalleryStart] = useState<number | null>(null);

    const [searchParams] = useSearchParams();
    const { storeHandle } = useParams();
    const location = useLocation();
    const panel = location.state?.storePanel ?? searchParams.get('tab');
    const infoOpen = panel === 'info';
    const reviewsOpen = panel === 'reviews';
    const showPanel = (panel?: 'info' | 'reviews') => {
        navigate(location.pathname, { replace: true, preventScrollReset: true,
            state: { ...location.state, storePanel: panel ?? null } });
    };

    const {
        cart, addToCart, updateQuantity,
        selectedStore, setSelectedStore, activeReservation, clearActiveReservation,
        savedStores, toggleSaveStore, token
    } = useAppStore();

    const navigate = useNavigate();
    const { formatPrice } = useCurrency();
    const gridRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();
        apiClient.get('/auth/users/me/', { signal: controller.signal })
            .then(res => { if (!controller.signal.aborted) setUserPoints(res.data.loyalty_points ?? null); })
            .catch(() => { if (!controller.signal.aborted) setUserPoints(null); });
        return () => controller.abort();
    }, [token]);

    // Older saved selections and search results may only contain a store summary.
    const raw = storeHandle ?? searchParams.get('store') ?? searchParams.get('store_id') ?? selectedStore?.id;
    const requestedId = storeHandle && !storeHandle.startsWith('@') ? null : storeReference(raw);
    const matchesStore = !!requestedId && !!selectedStore && [String(selectedStore.id), selectedStore.public_id,
        selectedStore.handle && '@' + selectedStore.handle].includes(requestedId);
    useEffect(() => {
        if (!matchesStore || !selectedStore?.handle) return;
        const path = storePath(selectedStore);
        if (path !== location.pathname || location.search) {
            navigate(path, { replace: true, preventScrollReset: true, state: { ...location.state, storePanel: panel } });
        }
    }, [selectedStore, matchesStore, location, navigate, panel]);
    const availability = useAvailability();
    const [unavailable, setUnavailable] = useState<string | null>(null);
    const needsDetails = !matchesStore || !selectedStore?.handle || !selectedStore?.owner_username || !selectedStore.gallery_images || selectedStore.accepts_reservations == null;
    useEffect(() => {
        if (!requestedId || (!availability && !needsDetails)) return;
        const controller = new AbortController();
        apiClient.get(`/stores/${requestedId}/`, { signal: controller.signal })
            .then(({ data }) => {
                if (controller.signal.aborted || !data) return;
                setUnavailable(null);
                setSelectedStore(data);
                if (data.handle && requestedId.startsWith('@') && '@' + data.handle !== requestedId) {
                    navigate(storePath(data), { replace: true, state: { ...location.state, storePanel: panel } });
                }
            }).catch(error => {
                if (!controller.signal.aborted && error.response?.status === 404) return setUnavailable(requestedId);
                if (!controller.signal.aborted && !matchesStore) navigate('/');
            });
        return () => controller.abort();
    }, [requestedId, needsDetails, matchesStore, setSelectedStore, navigate, availability]);

    const storeId = matchesStore && unavailable !== requestedId ? selectedStore?.id : undefined;
    useEffect(() => {
        if (!storeId) return;
        const controller = new AbortController();
        setLoading(true);
        setMenuError(false);
        setProducts([]);
        setGalleryStart(null);

        let pending = false;
        const fetchStoreData = () => {
            if (pending || controller.signal.aborted || document.hidden) return;
            pending = true;
            apiClient.get(`/products/?store=${storeId}`, { signal: controller.signal })
                .then(res => {
                    if (controller.signal.aborted) return;
                    const data = res.data?.results || (Array.isArray(res.data) ? res.data : []);
                    const unique = Array.from(new Map(data.map((item: Product) => [item.id, item])).values()) as Product[];
                    setMenuError(false);
                    setProducts(unique);
                })
                .catch(() => {
                    if (!controller.signal.aborted) {
                        setMenuError(true);
                        setProducts([]);
                    }
                })
                .finally(() => {
                    pending = false;
                    if (!controller.signal.aborted) setLoading(false);
                });
        };

        fetchStoreData();
        const interval = setInterval(fetchStoreData, 45000);
        document.addEventListener('visibilitychange', fetchStoreData);
        window.addEventListener('online', fetchStoreData);
        return () => {
            controller.abort();
            clearInterval(interval);
            document.removeEventListener('visibilitychange', fetchStoreData);
            window.removeEventListener('online', fetchStoreData);
        };
    }, [storeId, menuRetry]);

    // Highlight product from search or navigation state
    useEffect(() => {
        if (!loading && products.length > 0 && location.state?.highlightProductId) {
            const product = products.find(p => p.id === location.state.highlightProductId);
            if (product) {
                setPreviewImageProduct(product);

                const cat = product.category_name || 'Uncategorized';
                setActiveCategory(cat);

                gridRef.current?.scrollIntoView({ block: 'start' });
                navigate(location.pathname + location.search, { replace: true, state: null });
            }
        }
    }, [loading, products, location.state, location.pathname, location.search, navigate]);

    if (!requestedId) return <Navigate to="/" replace />;
    if (unavailable === requestedId) return <div className="py-16 text-center text-ui-text">
        <h1 className="text-lg font-bold">This store is currently unavailable</h1>
        <button className="mt-4 min-h-11 rounded-full bg-ui-primary px-5 text-ui-on-primary" onClick={() => navigate('/')}>Browse Chapuu</button>
    </div>;
    if (!selectedStore || !matchesStore) {
        return (
            <div className="w-full max-w-6xl mx-auto py-16 px-4 text-center space-y-6">
                <div className="h-32 rounded-2xl bg-ui-panel" />
                <div className="h-8 w-64 bg-neutral-200 dark:bg-neutral-800 rounded-xl mx-auto" />
                <div className="h-4 max-w-96 bg-neutral-200 dark:bg-neutral-800 rounded-md mx-auto" />
            </div>
        );
    }

    const photos = storePhotos(selectedStore);
    const isShop = selectedStore?.store_type === 'SHOP';
    const hasActiveReservation = activeReservation?.store === selectedStore.id;
    const canReserve = !hasActiveReservation && !isShop && selectedStore.accepts_reservations;
    const productsArray = Array.isArray(products) ? products : [];

    // Filter products
    const items = productsArray.filter(p => {
        const matchesSearch = !searchQuery ||
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
        const matchesCategory = !activeCategory || (p.category_name || 'Uncategorized') === activeCategory;
        return matchesSearch && matchesCategory;
    });

    // Preserve the newest-first menu order when filtering.
    const categories = [...new Set(productsArray.map(p => p.category_name || 'Uncategorized'))];
    const productGrid = 'grid grid-cols-2 gap-x-3 gap-y-5 lg:gap-x-5 ' + responsiveProductColumns;
    const directionsUrl = storeDirections(selectedStore);
    const isSaved = !!token && Array.isArray(savedStores) && savedStores.includes(selectedStore.id);

    return (
        <div className="relative mx-auto w-full max-w-7xl pb-10 lg:px-8">
            <header className="mb-2 text-ui-text sm:mb-4">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 sm:gap-x-5">
                    <div className="relative size-16 overflow-hidden rounded-2xl bg-ui-inset min-[360px]:size-20 min-[390px]:size-22 sm:row-span-2 sm:size-36">
                            {photos.length ? (
                                <button type="button" aria-label={'Open ' + selectedStore.name + ' gallery'} aria-haspopup="dialog"
                                    onClick={() => setGalleryStart(0)} className="media-preview block size-full cursor-zoom-in">
                                    <OptimizedImage src={photos[0].src} alt="" eager placeholderType="store"
                                        wrapperClassName="size-full" className="absolute inset-0 size-full object-cover" />
                                </button>
                            ) : (
                                <div className="grid size-full place-items-center text-ui-muted">
                                    {isShop ? <ShoppingBag size={26} /> : <ChefHat size={26} />}
                                </div>
                            )}
                    </div>
                    <div className="flex min-w-0 items-start justify-between gap-2 text-sm text-ui-muted sm:items-center sm:gap-4">
                        <div className="min-w-0 flex-1">
                            <h1 className="text-[clamp(1rem,4.6vw,1.25rem)] font-bold leading-tight tracking-tight text-ui-text [overflow-wrap:anywhere] sm:text-2xl lg:text-3xl"><StoreName business={selectedStore.is_business}>{selectedStore.name}</StoreName></h1>
                            {selectedStore.handle && <p className="truncate text-sm">@{selectedStore.handle}</p>}
                            <div className="flex flex-wrap items-center gap-x-3 sm:gap-x-4">
                                <span className={`inline-flex items-center gap-1 font-semibold ${selectedStore.is_open ? 'text-ui-success-text' : 'text-ui-muted'}`}>
                                    <span className="size-1.5 rounded-full bg-current" />{selectedStore.is_open ? 'Open' : 'Closed'}
                                </span>
                                {Number(selectedStore.avg_rating) > 0 && (
                                    <button type="button" onClick={() => showPanel('reviews')}
                                        aria-label={`Store rating ${selectedStore.avg_rating}, ${selectedStore.review_count || 0} reviews`}
                                        className="inline-flex min-h-8 items-center gap-1 font-medium text-ui-text hover:underline">
                                        <ReviewStar size={13} />
                                        {Number(selectedStore.avg_rating).toFixed(1)}{selectedStore.review_count ? ` (${selectedStore.review_count})` : ''}
                                    </button>
                                )}
                                <span className="hidden sm:inline">{isShop ? 'Retail shop' : 'Restaurant'}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4">
                                <span className="flex items-center gap-1 text-[0.8125rem] sm:text-sm">
                                    <Clock size={14} aria-hidden="true" className="hidden shrink-0 sm:block" />
                                    {selectedStore.working_hours || 'Hours unavailable'}
                                </span>
                            </div>
                        </div>
                        {(canReserve || (token && userPoints !== null)) && (
                            <div className="flex shrink-0 flex-col items-end gap-1.5">
                                {canReserve && (
                                    <button
                                        type="button"
                                        aria-label="Reserve a table"
                                        className="min-h-11 whitespace-nowrap rounded-full bg-ui-primary px-3 text-xs font-semibold text-ui-on-primary hover:opacity-90 sm:px-5 sm:text-sm"
                                        onClick={() => navigate('/reserve?store=' + (selectedStore.public_id ?? selectedStore.id))}
                                    >
                                        Reserve<span className="hidden sm:inline"> a table</span>
                                    </button>
                                )}
                                {token && userPoints !== null && (
                                    <div className="flex flex-wrap items-baseline justify-end gap-x-1.5 text-xs" title="Reward points">
                                        <strong className="tabular-nums text-ui-text">{userPoints.toLocaleString()}</strong>
                                        <span>points</span>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="col-span-2 flex flex-wrap items-center gap-x-4 text-sm sm:col-span-1 sm:col-start-2 sm:gap-x-6">
                                {directionsUrl && (
                                    <a href={directionsUrl} target="_blank" rel="noopener noreferrer"
                                        className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-ui-text hover:underline">
                                        <Navigation size={14} /> Directions
                                    </a>
                                )}
                        <button type="button" aria-expanded={infoOpen} aria-controls="store-information"
                            className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold hover:underline"
                            onClick={() => showPanel(infoOpen ? undefined : 'info')}>
                            Store info <ChevronDown size={14} aria-hidden="true" className={infoOpen ? 'rotate-180' : ''} />
                        </button>
                        <div className="-mr-2 ml-auto flex items-center">
                        {/* Share button */}
                        <button
                            onClick={() => {
                                if (navigator.share) {
                                    navigator.share({ title: selectedStore.name, url: window.location.href }).catch(error => {
                                        if (error.name !== 'AbortError') toast.error('Could not share this store');
                                    });
                                } else {
                                    navigator.clipboard.writeText(window.location.href)
                                        .then(() => toast.success('Store link copied'))
                                        .catch(() => toast.error('Could not copy the link'));
                                }
                            }}
                            className="grid size-11 place-items-center rounded-full text-ui-text hover:bg-ui-inset"
                            title="Share"
                        >
                            <Share2 size={18} />
                        </button>

                        {/* Favorite Heart button */}
                        <button
                            onClick={() => {
                                triggerHaptic(hapticPatterns.light);
                                if (!token) {
                                    navigate('/login', { state: { from: location } });
                                    return;
                                }
                                toggleSaveStore(selectedStore.id);
                                if (isSaved) {
                                    toast.success(<span>Removed <StoreName business={selectedStore.is_business}>{selectedStore.name}</StoreName> from favorites</span>);
                                } else {
                                    toast.success(<span>Saved <StoreName business={selectedStore.is_business}>{selectedStore.name}</StoreName> to favorites</span>);
                                }
                            }}
                            className="grid size-11 place-items-center rounded-full text-ui-text hover:bg-ui-inset"
                            aria-pressed={isSaved} title={isSaved ? "Remove from Favorites" : "Save to Favorites"}
                        >
                            <Heart size={18} className={isSaved ? 'fill-rose-500 text-rose-500' : 'text-ui-text'} />
                        </button>
                        </div>
                    </div>
                </div>
                {hasActiveReservation && activeReservation && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                        <div><strong>Pre-order for table booking #{activeReservation.id}</strong>
                            <p className="text-ui-muted">{new Date(activeReservation.arrival).toLocaleString()} · Food is paid separately</p>
                        </div>
                        <button className="min-h-11 rounded-full bg-ui-inset px-4" onClick={()=>clearActiveReservation()}>Exit pre-order</button>
                    </div>
                )}
                <section id="store-information" hidden={!infoOpen} aria-label="Store information"
                    className="mt-4 space-y-4 border-t border-ui-border pt-4">
                    {/* Address and quick contacts */}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ui-muted [overflow-wrap:anywhere]">
                        {selectedStore.location && (
                            <span className="flex items-center gap-1">
                                <MapPin size={13} className="text-neutral-400 shrink-0" />
                                <span>{selectedStore.location}</span>
                            </span>
                        )}
                        {selectedStore.contact_phone && (
                            <a
                                href={`tel:${selectedStore.contact_phone}`}
                                className="flex items-center gap-1 text-neutral-800 dark:text-neutral-200 hover:underline font-medium"
                            >
                                <Phone size={12} className="text-neutral-400" />
                                <span>{selectedStore.contact_phone}</span>
                            </a>
                        )}
                        {selectedStore.contact_email && (
                            <a
                                href={`mailto:${selectedStore.contact_email}`}
                                className="flex items-center gap-1 text-neutral-800 dark:text-neutral-200 hover:underline font-medium"
                            >
                                <Mail size={12} className="text-neutral-400" />
                                <span>{selectedStore.contact_email}</span>
                            </a>
                        )}
                    </div>
                    {selectedStore.directions && <p className="text-sm text-ui-muted">{selectedStore.directions}</p>}
                    {photos.length > 1 && (
                        <>
                            <h2 className="font-semibold">Store gallery</h2>
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                {photos.map((img, idx) => (
                                    <button
                                        key={img.src}
                                        aria-label={img.caption || `View store photo ${idx + 1}`}
                                        onClick={() => {
                                            triggerHaptic(hapticPatterns.medium);
                                            setGalleryStart(idx);
                                        }}
                                        className="media-preview w-full aspect-[4/3] rounded-2xl overflow-hidden hover:scale-[1.02] transition-all cursor-pointer shadow-xs group relative"
                                    >
                                        <OptimizedImage
                                            src={img.src}
                                            alt={img.caption || 'Store image'}
                                            className="w-full h-full object-cover"
                                            wrapperClassName="w-full h-full"
                                            placeholderType="store"
                                        />
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                    </button>
                                ))}
                            </div>
                        </>
                    )}
                    {!selectedStore.location && !selectedStore.directions && !selectedStore.contact_phone &&
                        !selectedStore.contact_email && photos.length <= 1 &&
                        <p className="text-sm text-ui-muted">No additional store information available.</p>}
                </section>
            </header>

            {reviewsOpen && <StoreReviewDialog store={selectedStore} close={() => showPanel()} />}

            {/* Category Quick Navigation Bar with Inline Search before 'All' */}
            {categories.length > 1 && (
                <nav aria-label="Menu categories" className="mb-3 min-w-0 sm:mb-4">
                    <CategoryScroller variant="pills">
                        {/* Inline Expandable Search Button / Input (Placed BEFORE 'All') */}
                        <div className="flex shrink-0 max-w-full items-center">
                            {isCategorySearchOpen ? (
                                <div className="flex items-center gap-1 min-w-0 bg-ui-panel rounded-full pl-3 pr-1 focus-within:ring-2 focus-within:ring-inset focus-within:ring-ui-focus">
                                    <Search size={13} className="text-neutral-400" />
                                    <input
                                        type="text"
                                        autoFocus
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search items" aria-label="Search store items"
                                        className="min-w-0 bg-transparent text-base text-ui-text outline-none w-36 sm:w-44"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (searchQuery) setSearchQuery('');
                                            else setIsCategorySearchOpen(false);
                                        }}
                                        className="grid size-11 shrink-0 place-items-center rounded-full text-ui-muted hover:text-ui-text"
                                        aria-label={searchQuery ? 'Clear search' : 'Close search'}
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => setIsCategorySearchOpen(true)}
                                    className="size-11 grid place-items-center rounded-full bg-ui-panel text-ui-text hover:bg-ui-inset"
                                    title="Search store items"
                                >
                                    <Search size={14} />
                                </button>
                            )}
                        </div>

                        {/* 'All' Category Pill */}
                        <button
                            aria-pressed={!activeCategory}
                            onClick={() => setActiveCategory(null)}
                            className={`shrink-0 px-2.5 min-h-11 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                                !activeCategory
                                    ? 'bg-ui-primary text-ui-on-primary'
                                    : 'bg-ui-panel text-ui-muted hover:text-ui-text'
                            }`}
                        >
                            All ({productsArray.length})
                        </button>

                        {/* Category Pills */}
                        {categories.map(cat => {
                            const count = productsArray.filter(p => (p.category_name || 'Uncategorized') === cat).length;
                            return (
                                <button
                                    key={cat}
                                    aria-pressed={activeCategory === cat}
                                    onClick={() => setActiveCategory(active => active === cat ? null : cat)}
                                    className={`shrink-0 px-2.5 min-h-11 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                                        activeCategory === cat
                                            ? 'bg-ui-primary text-ui-on-primary'
                                            : 'bg-ui-panel text-ui-muted hover:text-ui-text'
                                    }`}
                                >
                                    {cat} ({count})
                                </button>
                            );
                        })}
                    </CategoryScroller>
                </nav>
            )}

            {/* Product Grid */}
            {loading ? (
                <div className={productGrid}>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                        <div key={i} className="min-w-0 space-y-2">
                            <div className="aspect-square w-full rounded-xl bg-neutral-200 dark:bg-neutral-800" />
                            <div className="space-y-1">
                                <div className="h-3 w-3/4 rounded bg-neutral-200 dark:bg-neutral-800" />
                                <div className="h-3 w-1/2 rounded bg-neutral-200 dark:bg-neutral-800" />
                                <div className="flex items-center justify-between pt-1">
                                    <div className="h-4 w-16 bg-neutral-200 dark:bg-neutral-800 rounded" />
                                    <div className="h-6 w-12 rounded-full bg-neutral-200 dark:bg-neutral-800" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            ) : menuError ? (
                <div role="status" className="space-y-3 px-4 py-12 text-center">
                    <p>We could not refresh this menu. Check your connection and try again.</p>
                    <button type="button" className="font-semibold underline" onClick={() => setMenuRetry(value => value + 1)}>
                        Retry
                    </button>
                </div>
            ) : items.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                    <UtensilsCrossed className="size-8 text-ui-muted" aria-hidden="true" />
                    <p className="font-semibold text-ui-text">
                        {searchQuery ? `No items found matching "${searchQuery}"` : 'No items currently available in this store.'}
                    </p>
                    <button type="button" className="min-h-11 rounded-full bg-ui-primary px-5 text-sm font-semibold text-ui-on-primary"
                        onClick={() => searchQuery ? setSearchQuery('') : navigate('/')}>
                        {searchQuery ? 'Clear search' : 'Browse products on Chapuu'}
                    </button>
                </div>
            ) : (
                <div ref={gridRef} className={productGrid + ' scroll-mt-[calc(var(--app-top-nav-height,0px)+1rem)]'}>
                    {items.map((p, productIndex) => {
                        const cartArray = Array.isArray(cart) ? cart : [];
                        const cartItem = p.options?.length ? undefined : cartArray.find(i => i.product.id === p.id && !i.product.options?.length);
                        const isAvailable = p.computed_is_available !== undefined ? p.computed_is_available : p.is_active;

                        return (
                            <div
                                key={p.id}
                                className="group relative flex min-w-0 flex-col gap-2"
                            >
                                {/* Product Image */}
                                <button type="button" aria-label={`View details for ${p.name}`}
                                    className="media-preview relative aspect-square w-full overflow-hidden rounded-xl bg-neutral-100 dark:bg-neutral-800 cursor-pointer"
                                    onClick={() => openProduct(p)}
                                >
                                    <CatalogImage
                                        src={p.image_url}
                                        thumbnailUrl={p.thumbnail_url}
                                        alt={p.name}
                                        eager={productIndex < 5}
                                    />

                                    {isAvailable && <ProductRating product={p} overlay />}
                                    {!isAvailable && (
                                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10 backdrop-blur-xs">
                                            <span className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold px-3 py-1 rounded-full text-xs shadow-md">
                                                Out of Stock
                                            </span>
                                        </div>
                                    )}
                                </button>

                                <ProductFavorite product={p} />

                                {/* Product Info */}
                                <div className="flex grow flex-col gap-1 text-left">
                                    <h3 className="text-sm font-bold text-ui-text [overflow-wrap:anywhere]">
                                        <button type="button" className="text-left hover:underline" onClick={() => openProduct(p)}>{p.name}</button>
                                    </h3>

                                    {p.requires_inventory && p.stock_quantity !== null && (
                                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                                            {p.stock_quantity} left in stock
                                        </span>
                                    )}

                                    {p.description && <p className="line-clamp-1 text-sm text-ui-muted [overflow-wrap:anywhere]">
                                        {p.description}
                                    </p>}

                                    <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-1">
                                        <span className="min-w-0 text-sm font-bold text-ui-text tabular-nums [overflow-wrap:anywhere]">
                                            <SalePrice product={p} formatPrice={formatPrice} />
                                        </span>

                                        {!isAvailable ? (
                                            <span className="text-sm font-semibold text-ui-error-text">
                                                Unavailable
                                            </span>
                                        ) : cartItem ? (
                                            <div className="flex items-center gap-1 rounded-full bg-neutral-100 px-1 dark:bg-neutral-800">
                                                <button
                                                    onClick={() => updateQuantity(p.id, cartItem.quantity - 1)}
                                                    className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
                                                >
                                                    <Minus size={13} />
                                                </button>
                                                <span className="font-bold w-5 text-center text-xs text-neutral-900 dark:text-white">
                                                    {cartItem.quantity}
                                                </span>
                                                <button
                                                    onClick={() => updateQuantity(p.id, cartItem.quantity + 1)}
                                                    className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer"
                                                >
                                                    <Plus size={13} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                onClick={() => {
                                                    triggerHaptic(hapticPatterns.light);
                                                    if (p.options?.length || selectedStore.is_open === false) return openProduct(p);
                                                    addToCart(p, 1, selectedStore);
                                                }}
                                                className="flex min-h-9 items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-1 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 cursor-pointer"
                                                title={p.options?.length ? "Choose options" : "Add to cart"}
                                            >
                                                <Plus size={12} aria-hidden="true" />
                                                <span>{p.options?.length ? 'Choose' : 'Add'}</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* FULLSCREEN CUSTOMIZABLE PRODUCT DETAIL MODAL */}
            <AnimatePresence>
                {previewImageProduct && (
                    <ProductDetailsModal
                        product={previewImageProduct}
                        onRelated={setPreviewImageProduct}
                        store={selectedStore}
                        onClose={() => setPreviewImageProduct(null)}
                        formatPrice={formatPrice}
                    />
                )}
            </AnimatePresence>

            {galleryStart !== null && photos.length > 0 && (
                <StoreGallery photos={photos} name={selectedStore.name} start={galleryStart} close={() => setGalleryStart(null)} />
            )}
        </div>
    );
}
