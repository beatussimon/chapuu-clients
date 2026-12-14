import { useLanguage } from '../useLanguage'
import { storePath } from '../utils/publicLinks';
import { StoreName } from '../components/SellerBadge';
import { SeasonalAccent } from '../components/SeasonalMark';
import { useAvailability } from '../hooks/useBillingLive';
import { useOpenProduct } from '../hooks/useOpenProduct';
import { CategoryRail, BrowseTools } from '../components/BrowseTools';
import { useState, useEffect, useLayoutEffect, useMemo } from 'react';
import { Link, Navigate, useLocation as useRoute, useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import { useLocation } from '../hooks/useLocation';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { DiscoveryPlaces, DiscoveryProducts, homepagePreviewSize, homepagePreviewVisibility, responsiveProductColumns } from '../components/DiscoveryCards';
import { useCatalogSearch } from '../hooks/useCatalogSearch';
import {
    Product, Store, Category, BillboardStats
} from '../types';
import {
    Heart, ChevronRight, MapPin, Store as StoreIcon, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import { LocationModal } from '../components/LocationModal';

// Mirror the three recommendation grids while the independent places request runs.
function RecommendationSkeleton() {
    return (
        <div role="status" aria-label="Loading product recommendations" className="space-y-6 motion-safe:animate-pulse">
            {['quick', 'popular', 'rated'].map(section => (
                <div key={section} aria-hidden="true" className="space-y-1 lg:space-y-3">
                    <div className="flex h-11 flex-col justify-center gap-2 text-sm lg:h-[calc(1.875rem+1lh)]">
                        <div className="h-4 w-32 rounded bg-ui-text/10" />
                        <div className="hidden h-3 w-56 rounded bg-ui-text/10 lg:block" />
                    </div>
                    <div className={'grid grid-cols-2 gap-x-3 gap-y-5 lg:gap-x-5 ' + responsiveProductColumns}>
                        {Array.from({ length: homepagePreviewSize }, (_, index) => (
                            <div key={index} className={homepagePreviewVisibility(index)}>
                                <div className="aspect-square rounded-xl bg-ui-text/10" />
                                <div className="flex h-[calc(5.75rem+1lh)] text-xs flex-col gap-2 pt-3">
                                    <div className="h-3.5 w-5/6 rounded bg-ui-text/10" />
                                    <div className="h-3 w-1/2 rounded bg-ui-text/10" />
                                    <div className="mt-auto flex items-center justify-between">
                                        <div className="h-3 w-1/3 rounded bg-ui-text/10" />
                                        <div className="h-8 w-16 rounded-full bg-ui-text/10" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

const browseViews = [
    { value: 'restaurants', label: 'Restaurants' },
    { value: 'shops', label: 'Stores' },
    { value: 'favorites', label: 'Favorites' },
];

// Keep only the most recent discovery entry. Do not scroll an unrelated visit.
let returnPosition: { key: string; top: number; shelf: string; offset: number } | undefined;

export default function DiscoverPage() {
    const { t, text: localize } = useLanguage();
    const navigate = useNavigate();
    const {
        setSelectedStore,
        token,
        savedStores,
        toggleSaveStore
    } = useAppStore();

    const isAuthenticated = !!token;
    const safeSavedStores = isAuthenticated && Array.isArray(savedStores) ? savedStores : [];
    const route = useRoute();

    const { location, radius: storeRadius, requestLocation, hasLocation, setRadius } = useLocation();
    const nearby = hasLocation && storeRadius > 0;
    const area = hasLocation ? location.name || location.street || 'Selected location' : t('area');

    const [searchParams, setSearchParams] = useSearchParams();
    const favorites = route.pathname === '/favorites';
    const savedIds = useAppStore(state => state.currentUser?.favorite_products?.join(',') ?? '');
    const [products, setProducts] = useState<Product[]>([]);
    const [favoritesError, setFavoritesError] = useState(false);
    useEffect(() => {
        setProducts([]);
        setFavoritesError(false);
        if (!favorites || !token || !savedIds) return;
        const controller = new AbortController();
        const { signal } = controller;
        apiClient.get('/products/', { params: { favorites: 1 }, signal })
            .then(({ data }) => { if (!signal.aborted) setProducts(data); })
            .catch(() => { if (!signal.aborted) setFavoritesError(true); });
        return () => controller.abort();
    }, [favorites, token, savedIds]);
    const requestedView = favorites ? 'favorites' : searchParams.get('view');
    const browseView = browseViews.find(({ value }) => value === requestedView)?.value ?? '';
    const effectiveSearch = (searchParams.get('q') || '').trim();
    const selectedCategoryName = searchParams.get('category') || 'All';
    const hasCategory = selectedCategoryName.toLowerCase() !== 'all';
    const searching = !favorites && (searchParams.has('q') || hasCategory);
    const hasRefinements = hasCategory || ['diet', 'sort', 'is_open', 'min_rating', 'max_price', 'max_prep', 'store_type', 'type'].some(key => searchParams.has(key));
    const isFilteringOrSearching = Boolean(browseView || searching || hasRefinements);
    const resultsTitle = hasCategory ? selectedCategoryName
        : browseView === 'restaurants' ? t('restaurants') : browseView === 'shops' ? t('stores')
        : browseView === 'favorites' ? t('favorites') : hasLocation ? localize('Near you','Karibu nawe','附近') : localize('Restaurants and shops','Migahawa na maduka','餐厅和商店');

    const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);

    const openProduct = useOpenProduct();

    const [stats, setStats] = useState<Pick<BillboardStats, 'trending_items' | 'popular_dishes' | 'quick_bites' | 'highly_rated'>>({
        trending_items: [],
        popular_dishes: [],
        quick_bites: [],
        highly_rated: []
    });
    const [categories, setCategories] = useState<Category[]>([]);
    // Parent categories (top-level system categories)
    const parentCategories = useMemo(() => {
        const parents = categories.filter(c => !c.parent);
        if (parents.length > 0) return parents;
        return categories;
    }, [categories]);

    // Auto-request location on initial visit
    useEffect(() => {
        if (!location?.isManual && (!hasLocation || !location?.updatedAt || Date.now() - location.updatedAt > 300000)) {
            requestLocation(true).catch(() => {});
        }
    }, []);

    const vegetarianHome = localStorage.getItem('chapuu_veg_mode') === 'true';
    const areaKey = JSON.stringify([vegetarianHome, ...(hasLocation ? [location.lat, location.lng, storeRadius] : [])]);
    const [statsRequest, setStatsRequest] = useState<{ areaKey: string; status: 'ready' | 'error' }>();
    const statsStatus = statsRequest?.areaKey === areaKey ? statsRequest.status : 'loading';
    const statsFailed = statsStatus === 'error';
    const [categoriesFailed, setCategoriesFailed] = useState(false);
    const availability = useAvailability();
    const [retry, setRetry] = useState(0);
    const popular = stats.popular_dishes.length ? stats.popular_dishes : stats.trending_items;

    useLayoutEffect(() => {
        if (returnPosition?.key !== route.key || statsStatus === 'loading' || (!categories.length && !categoriesFailed)) return;
        const saved = returnPosition;
        const shelf = document.getElementById('shelf-' + saved.shelf);
        const top = shelf ? window.scrollY + shelf.getBoundingClientRect().top - saved.offset : saved.top;
        window.scrollTo(0, Math.max(0, top));
        returnPosition = undefined;
    }, [route.key, statsStatus, categories.length, categoriesFailed]);

    const sectionLink = (key: string, label: string) => (
        <Link to={'/collections/' + key} state={{ fromHome: true }} aria-label={'Show all ' + label}
            onClick={event => {
                const shelf = event.currentTarget.closest('section');
                returnPosition = { key: route.key, shelf: key, top: window.scrollY, offset: shelf?.getBoundingClientRect().top ?? 0 };
            }}
            className="ml-3 inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-ui-text hover:underline">
            {t('view')} <ChevronRight size={15} aria-hidden="true" />
        </Link>
    );

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        if (isFilteringOrSearching) return;
        const params = {
            ...(hasLocation ? { lat: location.lat, lng: location.lng, radius: storeRadius || undefined } : {}),
            ...(vegetarianHome ? { diet: 'vegetarian' } : {}),
        };
        apiClient.get('/stats/billboard/', { params, signal }).then(({ data }) => {
            if (signal.aborted) return;
            setStats({
                trending_items: Array.isArray(data.trending_items) ? data.trending_items : [],
                popular_dishes: Array.isArray(data.popular_dishes) ? data.popular_dishes : [],
                quick_bites: Array.isArray(data.quick_bites) ? data.quick_bites : [],
                highly_rated: Array.isArray(data.highly_rated) ? data.highly_rated : [],
            });
            setStatsRequest({ areaKey, status: 'ready' });
        }).catch(() => {
            if (!signal.aborted) setStatsRequest({ areaKey, status: 'error' });
        });
        return () => controller.abort();
    }, [areaKey, vegetarianHome, retry, isFilteringOrSearching, availability]);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        apiClient.get('/categories/', { signal }).then(({ data }) => {
            if (signal.aborted) return;
            const list = data?.results ?? data;
            if (!Array.isArray(list)) throw new Error('Invalid categories');
            setCategories(list);
            setCategoriesFailed(false);
        }).catch(() => {
            if (!signal.aborted) setCategoriesFailed(true);
        });
        return () => controller.abort();
    }, [retry, availability]);

    // Effective active search (URL query from top nav search)
    const favoritesRequireSignIn = browseView === 'favorites' && !isAuthenticated;
    const favoritesKey = isAuthenticated ? safeSavedStores.join(',') : '';
    const storeQueryParams = useMemo(() => ({
        lat: hasLocation ? location?.lat : undefined,
        lng: hasLocation ? location?.lng : undefined,
        radius: hasLocation ? storeRadius ?? undefined : undefined,
        store_type: favorites ? searchParams.get('store_type') || undefined : browseView === 'restaurants' ? 'RESTAURANT' : browseView === 'shops' ? 'SHOP' : undefined,
        ids: browseView === 'favorites' ? favoritesKey : undefined,
        category: hasCategory ? selectedCategoryName : undefined,
        is_open: searchParams.get('is_open') === 'true' || searchParams.get('open') === '1' ? true : undefined,
        top_rated: searchParams.get('min_rating') === '4.5' || searchParams.get('rated') === '1' ? true : undefined,
        sort: searchParams.get('sort') || (hasLocation ? 'distance' : undefined),
    }), [hasLocation, location?.lat, location?.lng, storeRadius, browseView, favoritesKey,
        hasCategory, selectedCategoryName, searchParams]);

    const {
        items: stores,
        loadMore: loadMoreStores,
        hasMore: hasMoreStores,
        isLoading: storesLoadingInit,
        isLoadingMore: storesLoadingMore,
        error: storesError,
        refresh: refreshStores,
    }: {
        items: Store[];
        loadMore: () => void;
        hasMore: boolean;
        isLoading: boolean;
        isLoadingMore: boolean;
        error: unknown;
        refresh: () => void;
    } = useInfiniteScroll('/stores/', storeQueryParams, !favoritesRequireSignIn && !searching && (browseView !== 'favorites' || !!favoritesKey));

    useEffect(() => {
        if (availability) refreshStores();
    }, [availability, refreshStores]);

    const searchType = searchParams.get('type') || 'all';
    const search = useCatalogSearch(searching ? JSON.stringify({
        q: effectiveSearch, type: searchType, sort: searchParams.get('sort') || 'relevance',
        category_name: hasCategory ? selectedCategoryName : undefined,
        ...Object.fromEntries(['diet', 'is_open', 'min_rating', 'max_price', 'max_prep', 'store_type']
            .filter(key => searchParams.has(key)).map(key => [key, searchParams.get(key)])),
        ...(hasLocation ? { lat: location.lat, lng: location.lng, radius: storeRadius ?? 0 } : {}),
    }) : '');
    const { stores: matchedStores, products: matchedProducts, categories: matchedCategories } = search.matches;

    const toggleFavorite = (store: Store, current: boolean) => {
        if (!isAuthenticated) { navigate('/login', { state: { from: route } }); return; }
        triggerHaptic(hapticPatterns.light);
        toggleSaveStore(store.id);
        toast.success(<span>{current ? 'Removed ' : 'Saved '}<StoreName business={store.is_business}>{store.name}</StoreName></span>);
    };

    const handleSelectStore = (store: Store) => {
        setSelectedStore(store);
        navigate(storePath(store), { state: { fromDiscovery: true } });
    };

    const updateBrowseParams = (values: Record<string, string>) => {
        setSearchParams(current => {
            const next = new URLSearchParams(current);
            for (const [key, value] of Object.entries(values)) {
                if (value) next.set(key, value);
                else next.delete(key);
            }
            return next;
        });
    };

    const handleSelectCategory = (category: string) => {
        triggerHaptic(hapticPatterns.light);
        if (selectedCategoryName === category && !searchParams.has('q')) setSearchParams({});
        else updateBrowseParams({ view: '', category: selectedCategoryName === category ? '' : category });
        window.scrollTo(0, 0);
    };

    const handleResetAllFilters = () => {
        const next = new URLSearchParams();
        if (nearby) setRadius(null);
        if (searchParams.has('q')) next.set('q', effectiveSearch);
        else if (browseView && !favorites) next.set('view', browseView);
        setSearchParams(next);
    };

    if (!favorites && browseView === 'favorites') {
        const next = new URLSearchParams(searchParams);
        next.delete('view');
        return <Navigate to={{ pathname: '/favorites', search: next.toString() }} replace />;
    }

    return (
        <div className="mx-auto max-w-7xl space-y-4 pb-10 text-ui-text lg:-mt-4">
            {!favorites && !searchParams.has('q') && <>
                {!categories.length && !categoriesFailed ? <div aria-hidden="true" className="flex gap-4 overflow-hidden py-1">
                    {[0, 1, 2, 3, 4].map(index => <div key={index} className="flex h-[6.85rem] w-[5.5rem] shrink-0 justify-center sm:h-[8.6rem] sm:w-28">
                        <span className="size-18 rounded-full bg-ui-inset sm:size-24" />
                    </div>)}
                </div> : <CategoryRail view={browseView} categories={parentCategories} selected={selectedCategoryName} choose={handleSelectCategory} />}
            </>}
            <div className="min-w-0 space-y-6">
                {(categoriesFailed || (statsFailed && !isFilteringOrSearching)) && (
                    <div role="alert" className="flex items-center justify-between gap-3 text-sm text-ui-muted">
                        <span>{categoriesFailed ? 'Categories could not load.' : 'Recommendations could not load.'}</span>
                        <button type="button" className="min-h-11 font-semibold text-ui-text" onClick={() => {
                            if (statsFailed) setStatsRequest(undefined);
                            setRetry(value => value + 1);
                        }}>{t('retry')}</button>
                    </div>
                )}
                {!isFilteringOrSearching && statsStatus === 'loading' && <RecommendationSkeleton />}
                {!isFilteringOrSearching && statsStatus === 'ready' && [
                    { key: 'quick', title: t('quick'), detail: localize('Ready in about 15 minutes or less', 'Tayari ndani ya dakika 15', '约15分钟内备好'), items: stats.quick_bites },
                    { key: 'popular', title: t('popular'), detail: localize('Most ordered by Chapuu customers', 'Vinavyoagizwa zaidi na wateja wa Chapuu', 'Chapuu 顾客点单最多'), items: popular },
                    { key: 'rated', title: t('rated'), detail: localize('Rated 4.5 or higher by customers', 'Alama 4.5 au zaidi kutoka kwa wateja', '顾客评分4.5分及以上'), items: stats.highly_rated },
                ].map(({ key, title, detail, items }) => items.length > 0 && (
                    <section key={key} id={'shelf-' + key} className="space-y-1 lg:space-y-3">
                        <div className="flex min-h-11 items-center justify-between">
                            <div>
                                <h2 className="text-base font-bold tracking-tight text-ui-text sm:text-lg">{title}{key === 'quick' && <SeasonalAccent />}</h2>
                                <p className="mt-0.5 hidden text-sm text-ui-muted lg:block">{detail}</p>
                            </div>
                            {sectionLink(key, title)}
                        </div>
                        <DiscoveryProducts preview items={items.slice(0, homepagePreviewSize)}
                            shelf={key} onSelect={openProduct} />
                    </section>
                ))}

                {searching ? (
                    <section aria-label="Search results" className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                            <h1 className="min-w-0 text-xl font-bold tracking-tight text-ui-text [overflow-wrap:anywhere]">
                                {effectiveSearch ? 'Results for “' + effectiveSearch + '”' : hasCategory ? selectedCategoryName : 'Search results'}
                            </h1>
                            <button type="button" onClick={() => setSearchParams({})} aria-label="Close results"
                                className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ui-inset"><X size={19} /></button>
                        </div>
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            {['all', 'products', 'stores'].map((value, index) => (
                                <button key={value} type="button" aria-pressed={searchType === value}
                                    className="min-h-10 rounded-full bg-ui-panel px-4 text-sm font-semibold text-ui-text aria-pressed:bg-ui-primary aria-pressed:text-ui-on-primary"
                                    onClick={() => updateBrowseParams({ type: value === 'all' ? '' : value,
                                        ...(value === 'products' ? {} : { max_price: '', max_prep: '' }) })}>
                                    {['All', 'Products', 'Places'][index]}
                                </button>
                            ))}
                          </div>
                          <BrowseTools />
                        </div>
                        {hasCategory && effectiveSearch && <button type="button" className="flex min-h-9 items-center gap-2 text-sm font-medium"
                            onClick={() => updateBrowseParams({ category: '' })}>{selectedCategoryName}<X size={14} /></button>}
                        {matchedProducts.length > 0 && <DiscoveryProducts items={matchedProducts} onSelect={openProduct} />}
                        {matchedStores.length > 0 && <>
                            {matchedProducts.length > 0 && <h2 className="text-lg font-semibold">Places</h2>}
                            <DiscoveryPlaces stores={matchedStores} saved={safeSavedStores} onSelect={handleSelectStore} onFavorite={toggleFavorite} />
                        </>}
                        {matchedCategories.length > 0 && !hasCategory && <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm text-ui-muted">Categories</span>
                            {matchedCategories.map(c => <button key={c.id} className="min-h-10 rounded-full bg-ui-panel px-4 text-sm"
                                onClick={() => handleSelectCategory(c.name)}>{c.name}</button>)}
                        </div>}
                        {search.pending && <p role="status" className="text-sm text-ui-muted">Searching…</p>}
                        {search.error && <p role="alert">Could not load results. <button onClick={search.retry} className="min-h-11 px-2 font-semibold">{t('retry')}</button></p>}
                        {!search.pending && !search.error && !matchedStores.length && !matchedProducts.length && (
                            <div className="space-y-2 py-6">
                                <h2 className="font-semibold">No matching products or places</h2>
                                <p className="text-sm text-ui-muted">Try another search or change your filters.</p>
                                <button onClick={() => setIsLocationModalOpen(true)} className="min-h-11 text-sm font-semibold">Change location or radius</button>
                            </div>
                        )}
                        {!search.pending && search.hasMore && <button onClick={search.loadMore}
                            className="mx-auto block min-h-11 rounded-full bg-ui-inset px-6 text-sm font-semibold text-ui-text">Load more</button>}
                    </section>
                ) : <div id="near-you-stores" className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{resultsTitle}</h2>
                        <button type="button" onClick={() => setIsLocationModalOpen(true)}
                            className="flex min-h-10 min-w-0 items-center gap-1 text-sm text-ui-muted hover:text-ui-text">
                            <MapPin size={15} className="shrink-0" /><span className="truncate">{area}</span>
                            {nearby && <span className="shrink-0">· {storeRadius} km</span>}
                        </button>
                    </div>

                    {favorites && !!favoritesKey && <BrowseTools places />}
                    {favorites && token && products.length > 0 && <section className="mb-6 space-y-3">
                        <h2 className="text-lg font-bold">Saved products</h2>
                        <DiscoveryProducts items={products} onSelect={openProduct} />
                    </section>}
                    {favoritesError && <p role="alert">Could not load saved products.</p>}
                    {/* Stores Grid */}
                    {favoritesRequireSignIn ? (
                        <div className="px-4 py-12 text-center">
                            <Heart size={32} className="mx-auto text-neutral-400 mb-3" />
                            <h3 className="text-base font-bold">Sign in to see your favorites</h3>
                            <button
                                type="button"
                                onClick={() => navigate('/login', { state: { from: '/favorites' } })}
                                className="mt-3 text-xs font-bold text-ui-text cursor-pointer"
                            >
                                Sign in
                            </button>
                        </div>
                    ) : storesLoadingInit ? (
                        <div role="status" aria-label="Loading places" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {[1, 2, 3, 4, 5, 6].map(i => (
                                <div key={i} className="space-y-3 motion-safe:animate-pulse">
                                    <div className="w-full aspect-[4/3] bg-ui-inset rounded-xl" />
                                    <div className="h-4 bg-neutral-200 dark:bg-neutral-800 rounded-md w-3/4" />
                                    <div className="h-3 bg-neutral-200 dark:bg-neutral-800 rounded-md w-1/2" />
                                </div>
                            ))}
                        </div>
                    ) : storesError && !stores.length ? (
                        <div className="py-12 text-center">
                            <p className="text-sm">Places could not be loaded.</p>
                            <button type="button" onClick={refreshStores} className="mt-2 text-xs font-bold text-ui-text">{t('retry')}</button>
                        </div>
                    ) : stores.length === 0 ? (
                        <div className="px-4 py-12 text-center">
                            <StoreIcon size={36} className="mx-auto text-neutral-400 mb-3" />
                            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                                {favorites && !favoritesKey ? localize('No saved places yet','Bado hujahifadhi maeneo','尚未收藏店铺') : favorites && !hasRefinements ? localize('No saved places in this area','Hakuna maeneo uliyohifadhi hapa','此区域没有收藏的店铺') : localize('No matching places','Hakuna maeneo yanayolingana','没有符合条件的店铺')}
                            </h3>
                            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                                {favorites && !favoritesKey && <Link to="/" className="rounded-full bg-ui-primary px-5 py-3 text-sm font-semibold text-ui-on-primary">Explore places</Link>}
                                {hasLocation && (!favorites || favoritesKey) && (
                                    <button
                                        onClick={() => setIsLocationModalOpen(true)}
                                        className="px-4 py-2 rounded-xl bg-ui-primary hover:opacity-90 text-ui-on-primary text-xs font-bold transition-all cursor-pointer shadow-xs"
                                    >
                                        {t('area')}
                                    </button>
                                )}
                                {hasRefinements && (
                                    <button
                                        onClick={handleResetAllFilters}
                                        className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-900 dark:text-white text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        Clear filters
                                    </button>
                                )}
                            </div>
                        </div>
                    ) : (
                        <DiscoveryPlaces stores={stores} saved={safeSavedStores} onSelect={handleSelectStore} onFavorite={toggleFavorite} />
                    )}

                    {(hasMoreStores || storesLoadingMore) && (
                        <InfiniteScrollTrigger
                            loadMore={loadMoreStores}
                            hasMore={hasMoreStores}
                            isLoading={storesLoadingInit}
                            isLoadingMore={storesLoadingMore}
                        />
                    )}
                </div>}
            </div>
            <LocationModal
                isOpen={isLocationModalOpen}
                onClose={() => setIsLocationModalOpen(false)}
            />
        </div>
    );
}
