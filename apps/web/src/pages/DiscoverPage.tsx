import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import { useCurrency } from '../utils/useCurrency';
import { useLocation } from '../hooks/useLocation';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import OptimizedImage from '../components/OptimizedImage';
import SearchResults from '../components/SearchResults';
import {
    Store, Category, TrendingItem, FoodItemStat, BillboardStats, CartItem, Product, Advertisement
} from '../types';
import {
    MapPin, Star, Heart, Search, X, SlidersHorizontal, ArrowRight,
    ShoppingBag, Clock, Plus, Minus, Tag, Leaf, Bike, Gift, Share2,
    Check, Utensils, Compass, ChevronDown, ChevronUp, ChevronRight,
    Layers, Store as StoreIcon, Flame, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import { motion, AnimatePresence } from 'framer-motion';
import ProductDetailsModal from '../components/ProductDetailsModal';
import { LocationModal } from '../components/LocationModal';

export default function DiscoverPage() {
    const navigate = useNavigate();
    const { formatPrice } = useCurrency();
    const {
        setSelectedStore,
        token,
        savedStores,
        toggleSaveStore,
        cart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart
    } = useAppStore();

    const isAuthenticated = !!token;
    const safeSavedStores = Array.isArray(savedStores) ? savedStores : [];
    const safeCart: CartItem[] = Array.isArray(cart) ? cart : [];

    // Location Hook
    const { location, radius: storeRadius, setRadius: setStoreRadius, requestLocation, hasLocation } = useLocation();

    // Specific & District location names for compact Deliver To
    const specificLocationName = useMemo(() => {
        if (!hasLocation || !location) return 'Set delivery location';
        if (location.street && location.street.trim()) return location.street.trim();
        if (location.name) {
            return location.name.split(',')[0].trim();
        }
        return 'Your Area';
    }, [hasLocation, location]);

    const districtLocationName = useMemo(() => {
        if (!hasLocation || !location) return '';
        const street = location.street ? location.street.trim().toLowerCase() : '';
        if (location.district && location.district.trim() && location.district.trim().toLowerCase() !== street) {
            return location.district.trim();
        }
        if (location.name && location.name.includes(',')) {
            const parts = location.name.split(',').map((s: string) => s.trim());
            if (parts.length > 1 && parts[1].toLowerCase() !== street) {
                return parts[1];
            }
        }
        if (location.region && location.region.trim() && location.region.trim().toLowerCase() !== street) {
            return location.region.trim();
        }
        return '';
    }, [hasLocation, location]);

    // URL Search & Category integration
    const [searchParams, setSearchParams] = useSearchParams();
    const urlSearchQuery = searchParams.get('q') || '';
    const urlCategoryQuery = searchParams.get('category') || '';

    // Filter states
    const activeRadius = storeRadius;
    const setActiveRadius = (val: number | null) => setStoreRadius(val);
    const [activeFilter, setActiveFilter] = useState<string>('ALL'); // 'ALL' | 'RESTAURANT' | 'SHOP'
    const [selectedCategoryName, setSelectedCategoryName] = useState<string>(() => {
        return urlCategoryQuery || 'All';
    });
    const [filterTopRated, setFilterTopRated] = useState<boolean>(false);
    const [filterUnder30, setFilterUnder30] = useState<boolean>(false);
    const [filterOpenNow, setFilterOpenNow] = useState<boolean>(false);
    const [filterVeg, setFilterVeg] = useState<boolean>(false);
    const [filterFreeDelivery, setFilterFreeDelivery] = useState<boolean>(false);
    const [sortOption, setSortOption] = useState<'distance' | 'rating' | 'popular'>('distance');
    const [sortMenuOpen, setSortMenuOpen] = useState<boolean>(false);

    // Billboard hover state (dismiss removed per audit issue 4)
    const [isBillboardHovered, setIsBillboardHovered] = useState<boolean>(false);

    const [isLocationModalOpen, setIsLocationModalOpen] = useState<boolean>(false);

    // Selected product for fullscreen customization modal (Audit issue 9)
    const [modalProduct, setModalProduct] = useState<Product | null>(null);
    const [modalStore, setModalStore] = useState<any>(null);

    // Sync URL category to state
    useEffect(() => {
        if (urlCategoryQuery && urlCategoryQuery.toLowerCase() !== selectedCategoryName.toLowerCase()) {
            setSelectedCategoryName(urlCategoryQuery);
        }
    }, [urlCategoryQuery]);

    // Real Data from Backend
    const [stats, setStats] = useState<BillboardStats>({
        metrics: { total_stores: 0, total_meals_served: 0 },
        top_stores: [],
        trending_items: [],
        popular_dishes: [],
        quick_bites: [],
        highly_rated: []
    });
    const [categories, setCategories] = useState<Category[]>([]);
    const [advertisements, setAdvertisements] = useState<Advertisement[]>([]);
    const [userProfile, setUserProfile] = useState<{ first_name?: string; username?: string; loyalty_points?: number } | null>(null);

    // Accordion state for parent categories in desktop sidebar (collapsed by default per audit issue 3)
    const [expandedParents, setExpandedParents] = useState<Record<string | number, boolean>>({});

    // Sidebar scroll indicator state
    const sidebarScrollRef = useRef<HTMLDivElement>(null);
    const [canSidebarScroll, setCanSidebarScroll] = useState<boolean>(false);
    const [isSidebarAtBottom, setIsSidebarAtBottom] = useState<boolean>(false);

    const checkSidebarScroll = () => {
        const el = sidebarScrollRef.current;
        if (!el) return;
        const hasOverflow = el.scrollHeight > el.clientHeight + 4;
        const atBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 16;
        setCanSidebarScroll(hasOverflow);
        setIsSidebarAtBottom(atBottom);
    };

    useEffect(() => {
        checkSidebarScroll();
        const el = sidebarScrollRef.current;
        if (!el) return;

        const ro = new ResizeObserver(() => {
            checkSidebarScroll();
        });
        ro.observe(el);
        if (el.firstElementChild) {
            ro.observe(el.firstElementChild);
        }

        window.addEventListener('resize', checkSidebarScroll);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', checkSidebarScroll);
        };
    }, [categories, expandedParents, activeFilter]);

    const handleSidebarChevronClick = () => {
        const el = sidebarScrollRef.current;
        if (!el) return;
        if (isSidebarAtBottom) {
            el.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            el.scrollBy({ top: 220, behavior: 'smooth' });
        }
    };

    // Parent categories (top-level system categories)
    const parentCategories = useMemo(() => {
        const parents = categories.filter(c => !c.parent);
        if (parents.length > 0) return parents;
        return categories;
    }, [categories]);

    // Auto-expand parent category if one of its subcategories is selected
    useEffect(() => {
        if (!selectedCategoryName || selectedCategoryName.toLowerCase() === 'all') return;
        for (const p of parentCategories) {
            if (p.name.toLowerCase() === selectedCategoryName.toLowerCase()) {
                setExpandedParents(prev => ({ ...prev, [p.id]: true }));
                return;
            }
            if (p.subcategories?.some(sub => sub.name.toLowerCase() === selectedCategoryName.toLowerCase())) {
                setExpandedParents(prev => ({ ...prev, [p.id]: true }));
                return;
            }
        }
    }, [selectedCategoryName, parentCategories]);

    // Hero Billboard slide
    const [heroSlide, setHeroSlide] = useState<number>(0);

    // Auto-request location on initial visit
    useEffect(() => {
        requestLocation(true).catch(() => {});
    }, []);

    // Fetch user profile if logged in
    useEffect(() => {
        if (token) {
            apiClient.get('/auth/users/me/')
                .then(res => setUserProfile(res.data))
                .catch(() => {});
        }
    }, [token]);

    // Fetch Billboard Stats, Categories, and Real Ads from Backend
    useEffect(() => {
        const params: Record<string, any> = {};
        if (hasLocation && location?.lat && location?.lng) {
            params.lat = location.lat;
            params.lng = location.lng;
        }

        Promise.all([
            apiClient.get('/stats/billboard/', { params }),
            apiClient.get('/categories/'),
            apiClient.get('/ads/')
        ]).then(([statsRes, categoriesRes, adsRes]) => {
            const statsData = statsRes.data || {};
            setStats({
                metrics: statsData.metrics || { total_stores: 0, total_meals_served: 0 },
                top_stores: Array.isArray(statsData.top_stores) ? statsData.top_stores : [],
                trending_items: Array.isArray(statsData.trending_items) ? statsData.trending_items : [],
                popular_dishes: Array.isArray(statsData.popular_dishes) ? statsData.popular_dishes : [],
                quick_bites: Array.isArray(statsData.quick_bites) ? statsData.quick_bites : [],
                highly_rated: Array.isArray(statsData.highly_rated) ? statsData.highly_rated : []
            });

            const catList: Category[] = Array.isArray(categoriesRes.data) ? categoriesRes.data : [];
            setCategories(catList);

            const adList: Advertisement[] = Array.isArray(adsRes.data) ? adsRes.data : [];
            setAdvertisements(adList);
        }).catch((err) => {
            console.error("Discover real data load error:", err);
        });
    }, [hasLocation, location?.lat, location?.lng]);

    // Effective active search (URL query from top nav search)
    const effectiveSearch = urlSearchQuery.trim();
    const isFilteringOrSearching = (selectedCategoryName.toLowerCase() !== 'all') || Boolean(effectiveSearch) || (activeFilter !== 'ALL');

    // Build store query parameters
    const storeQueryParams = useMemo(() => {
        const p: Record<string, any> = {};
        if (hasLocation && location?.lat && location?.lng) {
            p.lat = location.lat;
            p.lng = location.lng;
            if (activeRadius != null) {
                p.radius = activeRadius;
            }
        }
        if (activeFilter !== 'ALL') {
            p.store_type = activeFilter;
        }
        if (effectiveSearch) {
            p.search = effectiveSearch;
        } else if (selectedCategoryName && selectedCategoryName.toLowerCase() !== 'all') {
            p.search = selectedCategoryName;
        }
        return p;
    }, [hasLocation, location?.lat, location?.lng, activeRadius, activeFilter, selectedCategoryName, effectiveSearch]);

    // Infinite scroll stores hook (100% database-driven)
    const {
        items: rawStores,
        loadMore: loadMoreStores,
        hasMore: hasMoreStores,
        isLoading: storesLoadingInit,
        isLoadingMore: storesLoadingMore
    } = useInfiniteScroll('/stores/', storeQueryParams);

    // Client-side filtering & sorting
    const stores: Store[] = useMemo(() => {
        let list: Store[] = Array.isArray(rawStores) ? (rawStores as Store[]) : [];

        // Filter by radius only when explicitly set (if null, covers everywhere)
        if (hasLocation && location?.lat && location?.lng && activeRadius != null) {
            list = list.filter(s => s.distance_km == null || s.distance_km <= activeRadius);
        }

        if (filterTopRated) {
            list = list.filter(s => parseFloat(String(s.avg_rating || 0)) >= 4.5);
        }
        if (filterOpenNow) {
            list = list.filter(s => s.is_open !== false);
        }
        if (filterFreeDelivery) {
            list = list.filter(s => parseFloat(String(s.base_delivery_fee || 0)) === 0);
        }

        if (sortOption === 'rating') {
            list = [...list].sort((a, b) => parseFloat(String(b.avg_rating || 0)) - parseFloat(String(a.avg_rating || 0)));
        } else if (sortOption === 'distance' && hasLocation) {
            list = [...list].sort((a, b) => (a.distance_km || 999) - (b.distance_km || 999));
        }

        return list;
    }, [rawStores, filterTopRated, filterOpenNow, filterFreeDelivery, sortOption, hasLocation, activeRadius, location?.lat, location?.lng]);

    const handleSelectStore = (store: Store) => {
        setSelectedStore(store);
        navigate(`/menu?store=${store.id}`);
    };

    // Dynamic greeting text (used in unified billboard default slide)
    const greetingText = useMemo(() => {
        const hour = new Date().getHours();
        const timeOfDay = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
        const name = userProfile?.first_name || userProfile?.username;
        return name ? `${timeOfDay}, ${name}` : `${timeOfDay}, Foodie`;
    }, [userProfile]);

    // Unified Hero Billboard Items: Default Greeting Slide + Real Ads & Featured Spots
    const heroSlides = useMemo(() => {
        const slides: Array<{
            id: string;
            isGreetingSlide?: boolean;
            badge: string;
            title: string;
            subtitle: string;
            image: string | null;
            storeId?: number | null;
            ctaText: string;
            ctaAction: 'scroll' | 'store' | 'location';
        }> = [];

        const locName = hasLocation && location?.name ? location.name : 'Your Area';
        const hasStores = stores.length > 0;

        // When ZERO stores are in reach, DO NOT show "Featured spots", ads, or "Order now"
        if (!hasStores) {
            slides.push({
                id: 'no-spots-reach',
                isGreetingSlide: true,
                badge: hasLocation ? `${locName.toUpperCase()} • NO COVERAGE` : 'NO SPOTS IN REACH',
                title: hasLocation ? `No stores delivering to ${locName}` : 'No stores delivering to this area',
                subtitle: `There are currently no active dining spots or stores in reach of ${locName}. Select another location to view menus.`,
                image: null,
                ctaText: 'Change location',
                ctaAction: 'location'
            });
            return slides;
        }

        // Slide 0: Default Welcome & Location Settings Greeting
        slides.push({
            id: 'welcome-greeting',
            isGreetingSlide: true,
            badge: `${locName.toUpperCase()} • LIVE`,
            title: greetingText,
            subtitle: hasLocation
                ? `Fresh meals, drinks & daily groceries delivered fast to ${locName}.`
                : 'What are we craving today? Fresh meals & groceries delivered fast.',
            image: stores[0]?.image_url || (advertisements[0]?.media || null),
            ctaText: 'Explore spots ↓',
            ctaAction: 'scroll'
        });

        // Slides 1+: Top Nearby Spots (strictly prioritized by proximity, only from in-reach stores)
        if (stats.top_stores && stats.top_stores.length > 0) {
            stats.top_stores.slice(0, 3).forEach((store) => {
                const distText = store.distance_km != null 
                    ? (store.distance_km < 1 ? `${Math.round(store.distance_km * 1000)}m away` : `${store.distance_km.toFixed(1)}km away`)
                    : null;
                slides.push({
                    id: `store-${store.id}`,
                    isGreetingSlide: false,
                    badge: distText ? `TOP SPOT • ${distText.toUpperCase()}` : 'TOP SPOT NEARBY',
                    title: store.name,
                    subtitle: store.location
                        ? `${store.location}${distText ? ` (${distText})` : ''}. Verified express delivery.`
                        : `Top spot with express delivery to ${locName}.`,
                    image: store.image_url || '',
                    storeId: store.id,
                    ctaText: 'Order now',
                    ctaAction: 'store'
                });
            });
        }

        // Real Advertisements (strictly only for stores that are actually in reach)
        if (advertisements.length > 0) {
            const inReachStoreIds = new Set(stores.map(s => s.id));
            advertisements.forEach((ad, idx) => {
                // If ad is tied to a specific store, verify the store is actually in reach!
                if (ad.store && !inReachStoreIds.has(ad.store)) {
                    return;
                }
                const linkedStore = ad.store 
                    ? stores.find(s => s.id === ad.store)
                    : (stats.top_stores[idx] || stores[0]);

                if (!linkedStore) return;

                slides.push({
                    id: `ad-${ad.id}`,
                    isGreetingSlide: false,
                    badge: 'FEATURED SPOT',
                    title: ad.title,
                    subtitle: locName ? `Verified express delivery to ${locName}.` : 'Verified express delivery from top spots.',
                    image: ad.media,
                    storeId: linkedStore.id,
                    ctaText: 'Order now',
                    ctaAction: 'store'
                });
            });
        }

        return slides;
    }, [greetingText, hasLocation, location?.name, stores, advertisements, stats.top_stores]);

    const activeHero = heroSlides[heroSlide % heroSlides.length] || heroSlides[0] || null;

    // Auto-advance hero billboard carousel every 4.5 seconds (paused on hover, hidden when filtering/searching)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => {
        if (heroSlides.length <= 1 || isBillboardHovered || isFilteringOrSearching) return;
        const timer = setInterval(() => {
            setHeroSlide(prev => (prev + 1) % heroSlides.length);
        }, 4500);
        return () => clearInterval(timer);
    }, [heroSlides.length, isBillboardHovered, isFilteringOrSearching]);

    // Category and Filter Handlers
    const handleSelectCategory = (catName: string) => {
        triggerHaptic(hapticPatterns.light);
        setSelectedCategoryName(catName);
        const newParams = new URLSearchParams(searchParams);
        if (catName.toLowerCase() === 'all') {
            setActiveFilter('ALL');
            newParams.delete('category');
        } else {
            newParams.set('category', catName);
        }
        setSearchParams(newParams);
    };

    const handleClearCategory = () => {
        setSelectedCategoryName('All');
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('category');
        setSearchParams(newParams);
    };

    const handleClearSearch = () => {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('q');
        setSearchParams(newParams);
    };

    const handleSelectStoreType = (type: 'RESTAURANT' | 'SHOP') => {
        triggerHaptic(hapticPatterns.light);
        setActiveFilter(prev => prev === type ? 'ALL' : type);
    };

    const handleResetAllFilters = () => {
        setSelectedCategoryName('All');
        setActiveFilter('ALL');
        setFilterTopRated(false);
        setFilterFreeDelivery(false);
        setFilterUnder30(false);
        setFilterOpenNow(false);
        setFilterVeg(false);
        setActiveRadius(null);
        setSearchParams({});
    };



    // Cart calculations (Real calculations based on cart products and store delivery fees; zero fake GST per audit issue 6)
    const cartStore = safeCart.length > 0 ? safeCart[0]?.store : null;
    const itemTotal = safeCart.reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);
    const deliveryFee = safeCart.length > 0 ? (cartStore?.base_delivery_fee !== undefined ? Number(cartStore.base_delivery_fee) : 2000) : 0;
    const finalToPay = Math.max(0, itemTotal + deliveryFee);
    const cartCount = safeCart.reduce((sum, item) => sum + item.quantity, 0);

    const toggleExpandParent = (parentId: string | number, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        setExpandedParents(prev => ({ ...prev, [parentId]: !prev[parentId] }));
    };
    const handleAddPopularDish = (item: TrendingItem, e: React.MouseEvent) => {
        e.stopPropagation();
        triggerHaptic(hapticPatterns.medium);
        addToCart({
            id: item.id,
            name: item.name,
            price: item.price,
            store: item.store_id,
            store_id: item.store_id,
            image_url: item.image_url,
            store_name: item.store_name,
            is_active: true,
        } as any, 1);
        toast.success(`Added ${item.name} to cart!`);
    };

    // Unified Categories list: prepend 'All'
    const displayCategories = useMemo(() => {
        return [
            { id: 'all', name: 'All', image_url: null, product_count: undefined },
            ...categories
        ];
    }, [categories]);

    return (
        <div className="w-full min-h-screen pb-24 md:pb-16 text-neutral-900 dark:text-neutral-100">
            {/* 3-COLUMN MAIN LAYOUT */}
            <div className="w-full max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">

                {/* ========================================================
                    LEFT COLUMN: REAL CATEGORIES, FILTERS & REFERRAL
                   ======================================================== */}
                <aside className="hidden lg:block lg:col-span-2 sticky top-20 max-h-[calc(100vh-5.5rem)] flex flex-col relative group">
                    {/* SCROLLABLE SIDEBAR CONTAINER WITHOUT DEFAULT SCROLLBAR */}
                    <div
                        ref={sidebarScrollRef}
                        onScroll={checkSidebarScroll}
                        className="flex-1 overflow-y-auto overscroll-contain no-scrollbar scrollbar-none pr-1 pb-10 space-y-6"
                        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                    >
                        {/* CATEGORIES */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between px-1">
                                <h3 className="text-[11px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                                    Categories
                                </h3>
                                <span className="text-[10px] text-neutral-400 font-semibold">
                                    {categories.length} live
                                </span>
                            </div>

                            <div className="space-y-1">
                                {/* All Categories Button */}
                                <button
                                    onClick={() => handleSelectCategory('All')}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer group ${
                                        selectedCategoryName.toLowerCase() === 'all' && activeFilter === 'ALL'
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-md'
                                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                            selectedCategoryName.toLowerCase() === 'all' && activeFilter === 'ALL'
                                                ? 'bg-white/20 dark:bg-black/20 text-white dark:text-neutral-900'
                                                : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                        }`}>
                                            <Layers size={12} />
                                        </div>
                                        <span className="truncate">All Categories</span>
                                    </div>
                                    <div className="flex items-center justify-end gap-1.5 shrink-0 pr-1">
                                        {selectedCategoryName.toLowerCase() === 'all' && activeFilter === 'ALL' && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#EB4D2D] shrink-0" />
                                        )}
                                        <div className="w-5 h-5 shrink-0" />
                                    </div>
                                </button>

                                {/* Restaurants */}
                                <button
                                    onClick={() => handleSelectStoreType('RESTAURANT')}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer group ${
                                        activeFilter === 'RESTAURANT'
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-md font-black'
                                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                            activeFilter === 'RESTAURANT'
                                                ? 'bg-white/20 dark:bg-black/20 text-white dark:text-neutral-900'
                                                : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                        }`}>
                                            <Utensils size={12} />
                                        </div>
                                        <span className="truncate">Restaurants</span>
                                    </div>
                                    <div className="flex items-center justify-end gap-1.5 shrink-0 pr-1">
                                        {activeFilter === 'RESTAURANT' && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#EB4D2D] shrink-0" />
                                        )}
                                        <div className="w-5 h-5 shrink-0" />
                                    </div>
                                </button>

                                {/* Shops */}
                                <button
                                    onClick={() => handleSelectStoreType('SHOP')}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer group ${
                                        activeFilter === 'SHOP'
                                            ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-md font-black'
                                            : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                            activeFilter === 'SHOP'
                                                ? 'bg-white/20 dark:bg-black/20 text-white dark:text-neutral-900'
                                                : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                                        }`}>
                                            <StoreIcon size={12} />
                                        </div>
                                        <span className="truncate">Shops</span>
                                    </div>
                                    <div className="flex items-center justify-end gap-1.5 shrink-0 pr-1">
                                        {activeFilter === 'SHOP' && (
                                            <span className="w-1.5 h-1.5 rounded-full bg-[#EB4D2D] shrink-0" />
                                        )}
                                        <div className="w-5 h-5 shrink-0" />
                                    </div>
                                </button>

                                {/* Parent Categories with Subcategories Accordion */}
                                {parentCategories.map(parent => {
                                    const isParentSelected = selectedCategoryName.toLowerCase() === parent.name.toLowerCase();
                                    const hasSubs = parent.subcategories && parent.subcategories.length > 0;
                                    const isExpanded = expandedParents[parent.id] ?? false;
                                    const hasActiveChild = parent.subcategories?.some(s => s.name.toLowerCase() === selectedCategoryName.toLowerCase());

                                    return (
                                        <div key={parent.id} className="space-y-0.5">
                                            <div className={`w-full flex items-center justify-between rounded-2xl text-xs font-bold transition-all ${
                                                isParentSelected
                                                    ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-md'
                                                    : hasActiveChild
                                                    ? 'bg-neutral-100 dark:bg-neutral-800/60 text-neutral-900 dark:text-white'
                                                    : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                            }`}>
                                                <button
                                                    onClick={() => handleSelectCategory(parent.name)}
                                                    className="flex-1 flex items-center gap-2.5 px-3 py-2 min-w-0 text-left cursor-pointer"
                                                >
                                                    {parent.image_url ? (
                                                        <img
                                                            src={parent.image_url}
                                                            alt={parent.name}
                                                            className="w-6 h-6 rounded-full object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
                                                        />
                                                    ) : (
                                                        <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                                                            <Utensils size={12} />
                                                        </div>
                                                    )}
                                                    <span className="truncate">{parent.name}</span>
                                                </button>

                                                <div className="flex items-center justify-end gap-1.5 shrink-0 pr-1">
                                                    {isParentSelected && (
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#EB4D2D] shrink-0" />
                                                    )}
                                                    {hasSubs ? (
                                                        <button
                                                            onClick={(e) => toggleExpandParent(parent.id, e)}
                                                            className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                                                                isParentSelected
                                                                    ? 'text-white/80 hover:text-white'
                                                                    : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                                                            }`}
                                                            title={isExpanded ? "Collapse subcategories" : "Expand subcategories"}
                                                        >
                                                            {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                                                        </button>
                                                    ) : parent.product_count !== undefined && parent.product_count > 0 && !isParentSelected ? (
                                                        <span className="text-[10px] text-neutral-400 dark:text-neutral-500 font-semibold tabular-nums px-1 py-0.5 rounded text-center w-5 shrink-0">
                                                            {parent.product_count}
                                                        </span>
                                                    ) : (
                                                        <div className="w-5 h-5 shrink-0" />
                                                    )}
                                                </div>
                                            </div>

                                            {/* Subcategories Indented List */}
                                            {hasSubs && isExpanded && (
                                                <div className="ml-4 pl-3 border-l border-neutral-200 dark:border-neutral-800 space-y-0.5 pt-0.5 pb-1">
                                                    {parent.subcategories!.map(sub => {
                                                        const isSubSelected = selectedCategoryName.toLowerCase() === sub.name.toLowerCase();
                                                        return (
                                                            <button
                                                                key={sub.id}
                                                                onClick={() => handleSelectCategory(sub.name)}
                                                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] font-semibold transition-all cursor-pointer ${
                                                                    isSubSelected
                                                                        ? 'bg-[#EB4D2D] text-white font-black shadow-xs'
                                                                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800/40'
                                                                }`}
                                                            >
                                                                <div className="flex items-center gap-1.5 min-w-0">
                                                                    <span className={`w-1 h-1 rounded-full ${isSubSelected ? 'bg-white' : 'bg-neutral-400'}`} />
                                                                    <span className="truncate">{sub.name}</span>
                                                                </div>
                                                                {sub.product_count !== undefined && sub.product_count > 0 && (
                                                                    <span className={`text-[9px] ${isSubSelected ? 'text-white/80' : 'text-neutral-400'}`}>
                                                                        {sub.product_count}
                                                                    </span>
                                                                )}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* FILTERS */}
                        <div className="space-y-3 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                            <h3 className="text-[11px] font-black uppercase tracking-wider text-neutral-400 dark:text-neutral-500 px-1">
                                Filters
                            </h3>
                            <div className="space-y-1">
                                {/* Top Rated */}
                                <button
                                    onClick={() => {
                                        triggerHaptic(hapticPatterns.light);
                                        setFilterTopRated(!filterTopRated);
                                    }}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                        filterTopRated
                                            ? 'bg-neutral-100 dark:bg-neutral-800 text-[#EB4D2D] font-black'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <Star size={13} className={filterTopRated ? "text-[#EB4D2D] fill-current" : "text-neutral-400"} />
                                        Top rated
                                    </span>
                                    {filterTopRated && <Check size={12} className="text-[#EB4D2D]" />}
                                </button>

                                {/* Under 30 min */}
                                <button
                                    onClick={() => {
                                        triggerHaptic(hapticPatterns.light);
                                        setFilterUnder30(!filterUnder30);
                                    }}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                        filterUnder30
                                            ? 'bg-neutral-100 dark:bg-neutral-800 text-[#EB4D2D] font-black'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <Clock size={13} className={filterUnder30 ? "text-[#EB4D2D]" : "text-neutral-400"} />
                                        Under 30 min
                                    </span>
                                    {filterUnder30 && <Check size={12} className="text-[#EB4D2D]" />}
                                </button>

                                {/* Open Now */}
                                <button
                                    onClick={() => {
                                        triggerHaptic(hapticPatterns.light);
                                        setFilterOpenNow(!filterOpenNow);
                                    }}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                        filterOpenNow
                                            ? 'bg-neutral-100 dark:bg-neutral-800 text-[#EB4D2D] font-black'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <Clock size={13} className={filterOpenNow ? "text-[#EB4D2D]" : "text-neutral-400"} />
                                        Open now
                                    </span>
                                    {filterOpenNow && <Check size={12} className="text-[#EB4D2D]" />}
                                </button>

                                {/* Veg */}
                                <button
                                    onClick={() => {
                                        triggerHaptic(hapticPatterns.light);
                                        setFilterVeg(!filterVeg);
                                    }}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                        filterVeg
                                            ? 'bg-neutral-100 dark:bg-neutral-800 text-emerald-600 dark:text-emerald-400 font-black'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <Leaf size={13} className={filterVeg ? "text-emerald-500" : "text-neutral-400"} />
                                        Veg
                                    </span>
                                    {filterVeg && <Check size={12} className="text-emerald-500" />}
                                </button>

                                {/* Free delivery */}
                                <button
                                    onClick={() => {
                                        triggerHaptic(hapticPatterns.light);
                                        setFilterFreeDelivery(!filterFreeDelivery);
                                    }}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                        filterFreeDelivery
                                            ? 'bg-neutral-100 dark:bg-neutral-800 text-emerald-600 dark:text-emerald-400 font-black'
                                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60'
                                    }`}
                                >
                                    <span className="flex items-center gap-2">
                                        <Bike size={13} className={filterFreeDelivery ? "text-emerald-500" : "text-neutral-400"} />
                                        Free delivery
                                    </span>
                                    {filterFreeDelivery && <Check size={12} className="text-emerald-500" />}
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Scroll Indicator Chevron */}
                    {canSidebarScroll && (
                        <div className="absolute bottom-1 left-0 right-0 pointer-events-none flex items-center justify-center pb-1 z-10">
                            <button
                                type="button"
                                onClick={handleSidebarChevronClick}
                                className="pointer-events-auto p-1.5 rounded-full bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700 shadow-md hover:bg-neutral-100 dark:hover:bg-neutral-700 hover:scale-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center group"
                                title={isSidebarAtBottom ? "Back to top" : "Scroll for more"}
                                aria-label={isSidebarAtBottom ? "Back to top" : "Scroll for more"}
                            >
                                <div className={`transition-transform duration-300 ${isSidebarAtBottom ? 'rotate-180' : 'rotate-0'}`}>
                                    <ChevronDown size={15} />
                                </div>
                            </button>
                        </div>
                    )}
                </aside>

                {/* ========================================================
                    CENTER COLUMN: UNIFIED HERO BILLBOARD & STORES GRID
                   ======================================================== */}
                <main className={`${cartCount > 0 ? 'lg:col-span-7' : 'lg:col-span-10'} space-y-6 transition-all duration-300`}>


                    {/* MOBILE / TABLET CIRCULAR CATEGORY SCROLL & QUICK FILTER CHIPS */}
                    <div className="flex lg:hidden flex-col gap-3 -mx-4 px-4 sm:-mx-6 sm:px-6">
                        {/* Circular Categories Row */}
                        <div className="flex items-start gap-3.5 overflow-x-auto pb-2 scrollbar-none pt-1">
                            {/* All Categories Circle */}
                            <button
                                onClick={() => handleSelectCategory('All')}
                                className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
                            >
                                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${
                                    selectedCategoryName.toLowerCase() === 'all'
                                        ? 'ring-2.5 ring-[#EB4D2D] ring-offset-2 ring-offset-white dark:ring-offset-neutral-950 scale-105 bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-md'
                                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 ring-1 ring-neutral-200 dark:ring-neutral-700'
                                }`}>
                                    <Layers size={22} />
                                </div>
                                <span className={`text-[11px] font-bold text-center truncate max-w-[64px] ${
                                    selectedCategoryName.toLowerCase() === 'all'
                                        ? 'text-[#EB4D2D] font-black'
                                        : 'text-neutral-700 dark:text-neutral-300'
                                }`}>
                                    All
                                </span>
                            </button>

                            {/* Parent & Sub Categories Circles */}
                            {parentCategories.map(cat => {
                                const isCatSelected = selectedCategoryName.toLowerCase() === cat.name.toLowerCase() ||
                                    cat.subcategories?.some(s => s.name.toLowerCase() === selectedCategoryName.toLowerCase());
                                return (
                                    <button
                                        key={cat.id}
                                        onClick={() => handleSelectCategory(cat.name)}
                                        className="flex flex-col items-center gap-1.5 shrink-0 group cursor-pointer"
                                    >
                                        <div className={`w-14 h-14 rounded-full overflow-hidden flex items-center justify-center transition-all ${
                                            isCatSelected
                                                ? 'ring-2.5 ring-[#EB4D2D] ring-offset-2 ring-offset-white dark:ring-offset-neutral-950 scale-105 shadow-md'
                                                : 'ring-1 ring-neutral-200 dark:ring-neutral-800 bg-neutral-100 dark:bg-neutral-800'
                                        }`}>
                                            {cat.image_url ? (
                                                <img
                                                    src={cat.image_url}
                                                    alt={cat.name}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-amber-500/20 to-rose-500/20 text-[#EB4D2D]">
                                                    <Utensils size={20} />
                                                </div>
                                            )}
                                        </div>
                                        <span className={`text-[11px] font-bold text-center truncate max-w-[68px] ${
                                            isCatSelected ? 'text-[#EB4D2D] font-black' : 'text-neutral-700 dark:text-neutral-300'
                                        }`}>
                                            {cat.name}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Horizontal Quick Filter Pills */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                            {/* Active Category Pill on Mobile */}
                            {selectedCategoryName.toLowerCase() !== 'all' && (
                                <button
                                    onClick={handleClearCategory}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#EB4D2D] text-white shrink-0 shadow-xs cursor-pointer active:scale-95 transition-all"
                                    title="Clear category filter"
                                >
                                    <span>{selectedCategoryName}</span>
                                    <X size={12} className="text-white/80 hover:text-white" />
                                </button>
                            )}

                            {/* Active Search Pill on Mobile */}
                            {effectiveSearch && (
                                <button
                                    onClick={handleClearSearch}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#EB4D2D] text-white shrink-0 shadow-xs cursor-pointer active:scale-95 transition-all"
                                    title="Clear search query"
                                >
                                    <span>"{effectiveSearch}"</span>
                                    <X size={12} className="text-white/80 hover:text-white" />
                                </button>
                            )}

                            <button
                                onClick={() => handleSelectStoreType('RESTAURANT')}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    activeFilter === 'RESTAURANT'
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <Utensils size={12} className={activeFilter === 'RESTAURANT' ? 'text-[#EB4D2D]' : 'text-neutral-400'} />
                                <span>Restaurants</span>
                            </button>

                            <button
                                onClick={() => handleSelectStoreType('SHOP')}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    activeFilter === 'SHOP'
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <StoreIcon size={12} className={activeFilter === 'SHOP' ? 'text-[#EB4D2D]' : 'text-neutral-400'} />
                                <span>Shops</span>
                            </button>

                            <button
                                onClick={() => setFilterOpenNow(!filterOpenNow)}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    filterOpenNow
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <Clock size={12} className={filterOpenNow ? 'text-emerald-400' : 'text-neutral-400'} />
                                <span>Open Now</span>
                            </button>

                            <button
                                onClick={() => setFilterTopRated(!filterTopRated)}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    filterTopRated
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <Star size={12} className={filterTopRated ? 'text-amber-400 fill-amber-400' : 'text-neutral-400'} />
                                <span>★ 4.5+</span>
                            </button>

                            <button
                                onClick={() => setFilterUnder30(!filterUnder30)}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    filterUnder30
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <Bike size={12} className={filterUnder30 ? 'text-amber-400' : 'text-neutral-400'} />
                                <span>Fast (&lt;30m)</span>
                            </button>

                            <button
                                onClick={() => setFilterFreeDelivery(!filterFreeDelivery)}
                                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
                                    filterFreeDelivery
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                                }`}
                            >
                                <Tag size={12} className={filterFreeDelivery ? 'text-emerald-400' : 'text-neutral-400'} />
                                <span>Free Delivery</span>
                            </button>
                            <select
                                value={activeRadius == null ? 'any' : String(activeRadius)}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setActiveRadius(val === 'any' ? null : Number(val));
                                }}
                                className="px-2.5 py-1.5 rounded-full text-[11px] font-bold shrink-0 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 cursor-pointer focus:outline-none"
                            >
                                <option value="any">Distance: Everywhere</option>
                                <option value="1">&lt; 1 km</option>
                                <option value="5">&lt; 5 km</option>
                                <option value="10">&lt; 10 km</option>
                                <option value="15">&lt; 15 km</option>
                                <option value="20">&lt; 20 km</option>
                                <option value="30">&lt; 30 km</option>
                                <option value="50">&lt; 50 km</option>
                                <option value="100">&lt; 100 km</option>
                                <option value="500">&lt; 500 km</option>
                            </select>

                            {(filterOpenNow || filterTopRated || filterUnder30 || filterFreeDelivery || activeRadius != null) && (
                                <button
                                    onClick={handleResetAllFilters}
                                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-black text-[#EB4D2D] bg-rose-500/10 shrink-0 cursor-pointer"
                                >
                                    <X size={12} />
                                    <span>Clear</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* UNIFIED HERO BILLBOARD BANNER (Greeting + Location Spots Indicator + Rotating Featured Spots in ONE) */}
                    {/* Strictly hidden when searching, selecting any category, or when ZERO stores are in reach */}
                    {!isFilteringOrSearching && stores.length > 0 && activeHero && (
                        <div
                            onMouseEnter={() => setIsBillboardHovered(true)}
                            onMouseLeave={() => setIsBillboardHovered(false)}
                            className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#111111] text-white border border-neutral-800 shadow-md min-h-[125px] sm:h-[140px] transition-all"
                        >
                            {/* Background image with clear visibility per audit issue 4 */}
                            {activeHero.image && (
                                <img
                                    src={activeHero.image}
                                    alt={activeHero.title}
                                    className="absolute inset-0 w-full h-full object-cover object-center opacity-85 transition-opacity duration-700"
                                />
                            )}
                            {/* Localized text scrim gradient: left is dark for readability, right is crystal clear */}
                            <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/75 via-40% to-transparent pointer-events-none" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent sm:hidden pointer-events-none" />

                            {/* Content row (no dismiss 'X' button per audit issue 4) */}
                            <div className="relative z-10 h-full flex flex-col sm:flex-row sm:items-center justify-between p-4 sm:p-5 gap-3 sm:gap-4">
                                {/* Left: Badge + Greeting / Title + Subtitle */}
                                <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EB4D2D] text-white text-[9px] font-black uppercase tracking-wider">
                                            {activeHero.badge}
                                        </span>
                                    </div>
                                    <h1 className="text-base sm:text-xl md:text-2xl font-black tracking-tight text-white leading-tight line-clamp-1">
                                        {activeHero.title}
                                    </h1>
                                    <p className="text-[11px] sm:text-xs text-neutral-300 line-clamp-1 max-w-xl">
                                        {activeHero.subtitle}
                                    </p>
                                </div>

                                {/* Right: Spots Badge + CTA + Dots (well contained not overflowing) */}
                                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0">
                                    {/* Location Settings Spot Count Badge */}
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-xs font-bold bg-neutral-900/80 text-white border border-neutral-700/80 backdrop-blur-xs shadow-xs whitespace-nowrap shrink-0">
                                        <span className={`w-2 h-2 rounded-full ${stores.length > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'} shrink-0`} />
                                        <span>{stores.length > 0 ? `${stores.length} spots open` : '0 spots in reach'}</span>
                                    </span>

                                    <div className="flex items-center gap-2.5">
                                        <button
                                            onClick={() => {
                                                if (activeHero.ctaAction === 'scroll') {
                                                    const el = document.getElementById('near-you-stores');
                                                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                                                } else if (activeHero.ctaAction === 'location') {
                                                    setIsLocationModalOpen(true);
                                                } else if (activeHero.storeId) {
                                                    navigate(`/menu?store=${activeHero.storeId}`);
                                                }
                                            }}
                                            className="px-3.5 py-1.5 sm:py-2 rounded-full bg-white text-neutral-950 font-black text-xs hover:bg-neutral-100 transition-all flex items-center gap-1.5 cursor-pointer shadow-md hover:scale-105 whitespace-nowrap"
                                        >
                                            <span>{activeHero.ctaText}</span>
                                            <ArrowRight size={12} />
                                        </button>

                                        {/* Carousel Pagination Dots */}
                                        {heroSlides.length > 1 && (
                                            <div className="flex items-center gap-1">
                                                {heroSlides.map((_, idx) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => setHeroSlide(idx)}
                                                        className={`h-1.5 rounded-full transition-all cursor-pointer ${heroSlide === idx ? 'w-4 bg-white' : 'w-1.5 bg-white/30 hover:bg-white/60'}`}
                                                        title={`Slide ${idx + 1}`}
                                                    />
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* SEPARATED FACTUAL SECTIONS PER AUDIT ISSUE 5: QUICK BITES, POPULAR DISHES, HIGHLY RATED */}
                    {!isFilteringOrSearching && (
                        <div className="space-y-6 pb-2">
                            {/* 1. Quick Bites (Prep time <= 15 mins) */}
                            {stats.quick_bites && stats.quick_bites.length > 0 && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white tracking-tight">
                                                Quick Bites
                                            </h2>
                                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                                Fastest preparation times (~1-15 mins) continually updated from store workflows
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {stats.quick_bites.slice(0, 4).map((item) => (
                                            <div
                                                key={`quick-${item.id}`}
                                                onClick={() => {
                                                    setModalProduct({
                                                        id: item.id,
                                                        name: item.name,
                                                        price: item.price,
                                                        image_url: item.image_url,
                                                        is_active: true,
                                                        description: `Prepared fresh in ~${item.estimated_prep_time_minutes || 10} mins at ${item.store_name || 'Chapuu Store'}. Express delivery.`
                                                    } as Product);
                                                    setModalStore({
                                                        id: item.store_id,
                                                        name: item.store_name || 'Chapuu Store',
                                                        base_delivery_fee: 2000
                                                    });
                                                }}
                                                className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 rounded-2xl p-2.5 transition-all cursor-pointer space-y-2 group shadow-2xs hover:shadow-md"
                                            >
                                                <div className="aspect-square w-full rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden relative">
                                                    {item.image_url ? (
                                                        <img
                                                            src={item.image_url}
                                                            alt={item.name}
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                                            <Utensils size={24} />
                                                        </div>
                                                    )}
                                                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-xs text-amber-300 text-[9px] font-black flex items-center gap-0.5 shadow-xs">
                                                        ⚡ ~{item.estimated_prep_time_minutes || 10}m prep
                                                    </span>
                                                </div>

                                                <div className="space-y-1 text-left">
                                                    <h4 className="text-xs font-bold text-neutral-900 dark:text-white truncate group-hover:text-[#EB4D2D] transition-colors">
                                                        {item.name}
                                                    </h4>
                                                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate flex items-center gap-1">
                                                        <span className="truncate">{item.store_name}</span>
                                                        {item.distance_km != null && (
                                                            <>
                                                                <span className="shrink-0 text-neutral-300 dark:text-neutral-600">•</span>
                                                                <span className="shrink-0 font-medium text-neutral-600 dark:text-neutral-300">
                                                                    {item.distance_km < 1 ? `${Math.round(item.distance_km * 1000)}m` : `${item.distance_km.toFixed(1)}km`}
                                                                </span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <div className="flex items-center justify-between pt-1">
                                                        <span className="text-xs font-black text-neutral-900 dark:text-white">
                                                            {formatPrice(item.price)}
                                                        </span>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setModalProduct({
                                                                    id: item.id,
                                                                    name: item.name,
                                                                    price: item.price,
                                                                    image_url: item.image_url,
                                                                    is_active: true,
                                                                    description: `Prepared fresh in ~${item.estimated_prep_time_minutes || 10} mins at ${item.store_name || 'Chapuu Store'}. Express delivery.`
                                                                } as Product);
                                                                setModalStore({
                                                                    id: item.store_id,
                                                                    name: item.store_name || 'Chapuu Store',
                                                                    base_delivery_fee: 2000
                                                                });
                                                            }}
                                                            className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[10px] font-black flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                                                            title={`Customize & Add ${item.name}`}
                                                        >
                                                            <Plus size={12} />
                                                            <span>ADD</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 2. Popular Dishes (Actual completed orders) */}
                            {((stats.popular_dishes && stats.popular_dishes.length > 0) || (stats.trending_items && stats.trending_items.length > 0)) && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white tracking-tight">
                                                Popular Dishes
                                            </h2>
                                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                                Top requested dishes backed by verified completed customer orders
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {((stats.popular_dishes && stats.popular_dishes.length > 0) ? stats.popular_dishes : stats.trending_items).slice(0, 4).map((item) => (
                                            <div
                                                key={`pop-${item.id}`}
                                                onClick={() => {
                                                    setModalProduct({
                                                        id: item.id,
                                                        name: item.name,
                                                        price: item.price,
                                                        image_url: item.image_url,
                                                        is_active: true,
                                                        description: `Top customer favorite at ${item.store_name || 'Chapuu Store'}. Express delivery.`
                                                    } as Product);
                                                    setModalStore({
                                                        id: item.store_id,
                                                        name: item.store_name || 'Chapuu Store',
                                                        base_delivery_fee: 2000
                                                    });
                                                }}
                                                className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 rounded-2xl p-2.5 transition-all cursor-pointer space-y-2 group shadow-2xs hover:shadow-md"
                                            >
                                                <div className="aspect-square w-full rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden relative">
                                                    {item.image_url ? (
                                                        <img
                                                            src={item.image_url}
                                                            alt={item.name}
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                                            <Utensils size={24} />
                                                        </div>
                                                    )}
                                                    {item.times_ordered !== undefined && (
                                                        <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-xs text-orange-300 text-[9px] font-black flex items-center gap-0.5 shadow-xs">
                                                            🔥 {item.times_ordered} ordered
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="space-y-1 text-left">
                                                    <h4 className="text-xs font-bold text-neutral-900 dark:text-white truncate group-hover:text-[#EB4D2D] transition-colors">
                                                        {item.name}
                                                    </h4>
                                                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate flex items-center gap-1">
                                                        <span className="truncate">{item.store_name}</span>
                                                        {item.distance_km != null && (
                                                            <>
                                                                <span className="shrink-0 text-neutral-300 dark:text-neutral-600">•</span>
                                                                <span className="shrink-0 font-medium text-neutral-600 dark:text-neutral-300">
                                                                    {item.distance_km < 1 ? `${Math.round(item.distance_km * 1000)}m` : `${item.distance_km.toFixed(1)}km`}
                                                                </span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <div className="flex items-center justify-between pt-1">
                                                        <span className="text-xs font-black text-neutral-900 dark:text-white">
                                                            {formatPrice(item.price)}
                                                        </span>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setModalProduct({
                                                                    id: item.id,
                                                                    name: item.name,
                                                                    price: item.price,
                                                                    image_url: item.image_url,
                                                                    is_active: true,
                                                                    description: `Top customer favorite at ${item.store_name || 'Chapuu Store'}. Express delivery.`
                                                                } as Product);
                                                                setModalStore({
                                                                    id: item.store_id,
                                                                    name: item.store_name || 'Chapuu Store',
                                                                    base_delivery_fee: 2000
                                                                });
                                                            }}
                                                            className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[10px] font-black flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                                                            title={`Customize & Add ${item.name}`}
                                                        >
                                                            <Plus size={12} />
                                                            <span>ADD</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* 3. Highly Rated (Top customer review ratings) */}
                            {stats.highly_rated && stats.highly_rated.length > 0 && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <h2 className="text-base sm:text-lg font-black text-neutral-900 dark:text-white tracking-tight">
                                                Highly Rated
                                            </h2>
                                            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                                Customer favorites with verified 5-star review ratings
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        {stats.highly_rated.slice(0, 4).map((item) => (
                                            <div
                                                key={`rated-${item.id}`}
                                                onClick={() => {
                                                    setModalProduct({
                                                        id: item.id,
                                                        name: item.name,
                                                        price: item.price,
                                                        image_url: item.image_url,
                                                        is_active: true,
                                                        description: `Highest-rated dish from ${item.store_name || 'Chapuu Store'}. Express delivery.`
                                                    } as Product);
                                                    setModalStore({
                                                        id: item.store_id,
                                                        name: item.store_name || 'Chapuu Store',
                                                        base_delivery_fee: 2000
                                                    });
                                                }}
                                                className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 rounded-2xl p-2.5 transition-all cursor-pointer space-y-2 group shadow-2xs hover:shadow-md"
                                            >
                                                <div className="aspect-square w-full rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden relative">
                                                    {item.image_url ? (
                                                        <img
                                                            src={item.image_url}
                                                            alt={item.name}
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                        />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                                            <Utensils size={24} />
                                                        </div>
                                                    )}
                                                    <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-xs text-amber-300 text-[9px] font-black flex items-center gap-0.5 shadow-xs">
                                                        ⭐ {Number(item.rating || 5.0).toFixed(1)} {item.review_count ? `(${item.review_count})` : ''}
                                                    </span>
                                                </div>

                                                <div className="space-y-1 text-left">
                                                    <h4 className="text-xs font-bold text-neutral-900 dark:text-white truncate group-hover:text-[#EB4D2D] transition-colors">
                                                        {item.name}
                                                    </h4>
                                                    <p className="text-[10px] text-neutral-500 dark:text-neutral-400 truncate flex items-center gap-1">
                                                        <span className="truncate">{item.store_name}</span>
                                                        {item.distance_km != null && (
                                                            <>
                                                                <span className="shrink-0 text-neutral-300 dark:text-neutral-600">•</span>
                                                                <span className="shrink-0 font-medium text-neutral-600 dark:text-neutral-300">
                                                                    {item.distance_km < 1 ? `${Math.round(item.distance_km * 1000)}m` : `${item.distance_km.toFixed(1)}km`}
                                                                </span>
                                                            </>
                                                        )}
                                                    </p>
                                                    <div className="flex items-center justify-between pt-1">
                                                        <span className="text-xs font-black text-neutral-900 dark:text-white">
                                                            {formatPrice(item.price)}
                                                        </span>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setModalProduct({
                                                                    id: item.id,
                                                                    name: item.name,
                                                                    price: item.price,
                                                                    image_url: item.image_url,
                                                                    is_active: true,
                                                                    description: `Highest-rated dish from ${item.store_name || 'Chapuu Store'}. Express delivery.`
                                                                } as Product);
                                                                setModalStore({
                                                                    id: item.store_id,
                                                                    name: item.store_name || 'Chapuu Store',
                                                                    base_delivery_fee: 2000
                                                                });
                                                            }}
                                                            className="px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white text-[10px] font-black flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                                                            title={`Customize & Add ${item.name}`}
                                                        >
                                                            <Plus size={12} />
                                                            <span>ADD</span>
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* "NEAR YOU" SECTION HEADER & STORE CARDS GRID */}
                    <div id="near-you-stores" className="space-y-4">
                        <div className="flex items-center justify-between pb-1 gap-2 flex-wrap sm:flex-nowrap">
                            <div className="flex items-center gap-3 min-w-0 pr-1 flex-wrap sm:flex-nowrap">
                                <div className="min-w-0">
                                    <h2 className="text-lg sm:text-xl font-black text-neutral-900 dark:text-white tracking-tight truncate">
                                        {activeFilter === 'RESTAURANT' ? 'Restaurants near you' : activeFilter === 'SHOP' ? 'Shops near you' : 'Near you'}
                                    </h2>
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate whitespace-nowrap">
                                        <span>{stores.length} spots open</span>
                                        <span className="hidden sm:inline"> • Sorted by {sortOption}</span>
                                    </p>
                                </div>

                                {/* DESKTOP ACTIVE FILTER CHIPS (Embedded in header without bulky background) */}
                                {isFilteringOrSearching && (
                                    <div className="hidden sm:flex items-center gap-1.5 flex-wrap pl-3 border-l border-neutral-200 dark:border-neutral-800">
                                        {activeFilter !== 'ALL' && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-2xs">
                                                <span>{activeFilter === 'RESTAURANT' ? 'Restaurants' : 'Shops'}</span>
                                                <button
                                                    onClick={() => setActiveFilter('ALL')}
                                                    className="hover:text-[#EB4D2D] cursor-pointer"
                                                    title="Clear store type"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </span>
                                        )}
                                        {selectedCategoryName.toLowerCase() !== 'all' && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#EB4D2D] text-white shadow-2xs">
                                                <span>{selectedCategoryName}</span>
                                                <button
                                                    onClick={handleClearCategory}
                                                    className="hover:text-neutral-200 cursor-pointer"
                                                    title="Clear category"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </span>
                                        )}
                                        {effectiveSearch && (
                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-2xs">
                                                <span>"{effectiveSearch}"</span>
                                                <button
                                                    onClick={handleClearSearch}
                                                    className="hover:text-[#EB4D2D] cursor-pointer"
                                                    title="Clear search"
                                                >
                                                    <X size={12} />
                                                </button>
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                                {/* Sort Pill Selector */}
                                <div className="relative shrink-0">
                                    <button
                                        onClick={() => setSortMenuOpen(!sortMenuOpen)}
                                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs font-bold text-neutral-800 dark:text-neutral-200 hover:border-neutral-400 cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
                                    >
                                        <span>Sort</span>
                                        <ChevronDown size={12} className="shrink-0" />
                                    </button>

                                    {sortMenuOpen && (
                                        <div className="absolute right-0 mt-2 w-36 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-1.5 shadow-xl z-30 space-y-0.5 text-xs font-semibold">
                                            <button
                                                onClick={() => { setSortOption('distance'); setSortMenuOpen(false); }}
                                                className={`w-full text-left px-3 py-1.5 rounded-xl ${sortOption === 'distance' ? 'bg-neutral-100 dark:bg-neutral-800 font-bold' : ''}`}
                                            >
                                                Distance
                                            </button>
                                            <button
                                                onClick={() => { setSortOption('rating'); setSortMenuOpen(false); }}
                                                className={`w-full text-left px-3 py-1.5 rounded-xl ${sortOption === 'rating' ? 'bg-neutral-100 dark:bg-neutral-800 font-bold' : ''}`}
                                            >
                                                Top Rated
                                            </button>
                                            <button
                                                onClick={() => { setSortOption('popular'); setSortMenuOpen(false); }}
                                                className={`w-full text-left px-3 py-1.5 rounded-xl ${sortOption === 'popular' ? 'bg-neutral-100 dark:bg-neutral-800 font-bold' : ''}`}
                                            >
                                                Most Popular
                                            </button>
                                        </div>
                                    )}
                                </div>

                                <button
                                    onClick={handleResetAllFilters}
                                    className="text-xs font-black text-[#EB4D2D] hover:underline flex items-center gap-0.5 cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                    <span>{isFilteringOrSearching ? 'Clear all' : 'See all'}</span>
                                    <ChevronRight size={14} className="shrink-0" />
                                </button>
                            </div>
                        </div>

                        {/* Stores Grid */}
                        {storesLoadingInit ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {[1, 2, 3, 4, 5, 6].map(i => (
                                    <div key={i} className="rounded-3xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-3.5 space-y-3 animate-pulse">
                                        <div className="w-full aspect-[4/3] bg-neutral-200 dark:bg-neutral-800 rounded-2xl" />
                                        <div className="h-4 bg-neutral-200 dark:bg-neutral-800 rounded-md w-3/4" />
                                        <div className="h-3 bg-neutral-200 dark:bg-neutral-800 rounded-md w-1/2" />
                                    </div>
                                ))}
                            </div>
                        ) : stores.length === 0 ? (
                            <div className="py-16 text-center bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6">
                                <StoreIcon size={36} className="mx-auto text-neutral-400 mb-3" />
                                <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                                    {hasLocation ? `No stores delivering to ${location?.name || 'this area'}` : 'No merchants found'}
                                </h3>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
                                    {hasLocation
                                        ? 'There are currently no operating spots within reach of this location. Try changing to another neighborhood or resetting filters.'
                                        : 'No stores match your current filters. Try resetting filters or expanding distance.'}
                                </p>
                                <div className="flex items-center justify-center gap-2 mt-4">
                                    {hasLocation && (
                                        <button
                                            onClick={() => setIsLocationModalOpen(true)}
                                            className="px-4 py-2 rounded-xl bg-[#EB4D2D] hover:bg-[#d63f20] text-white text-xs font-bold transition-all cursor-pointer shadow-xs"
                                        >
                                            Change Location
                                        </button>
                                    )}
                                    <button
                                        onClick={handleResetAllFilters}
                                        className="px-4 py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-900 dark:text-white text-xs font-bold transition-colors cursor-pointer"
                                    >
                                        Reset Filters
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {stores.map((store) => {
                                    const isSaved = safeSavedStores.includes(store.id);
                                    const rating = store.avg_rating ? parseFloat(String(store.avg_rating)).toFixed(1) : '4.8';
                                    const reviewsCount = store.review_count || 18;

                                    return (
                                        <div
                                            key={store.id}
                                            onClick={() => handleSelectStore(store)}
                                            className="group bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl overflow-hidden hover:border-neutral-400 dark:hover:border-neutral-600 transition-all cursor-pointer shadow-xs hover:shadow-md flex flex-col justify-between"
                                        >
                                            {/* Store Image with Badges */}
                                            <div className="relative aspect-[4/3] w-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                                                {store.image_url ? (
                                                    <img
                                                        src={store.image_url}
                                                        alt={store.name}
                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-neutral-300 dark:text-neutral-700">
                                                        <Utensils size={32} />
                                                    </div>
                                                )}

                                                {/* Top Left: Rating Badge */}
                                                <div className="absolute top-2.5 left-2.5 z-10">
                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white/95 dark:bg-neutral-900/95 text-neutral-900 dark:text-white backdrop-blur-md flex items-center gap-1 shadow-xs border border-black/5 dark:border-white/10">
                                                        <Star size={10} className="text-amber-500 fill-amber-500" />
                                                        <span>{rating}</span>
                                                        <span className="text-neutral-400 font-medium">({reviewsCount})</span>
                                                    </span>
                                                </div>

                                                {/* Top Right: Heart Favorite Toggle */}
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (!isAuthenticated) {
                                                            toast.error("Please log in to save favorites.");
                                                            return;
                                                        }
                                                        triggerHaptic(hapticPatterns.light);
                                                        toggleSaveStore(store.id);
                                                        toast.success(isSaved ? `Removed ${store.name}` : `Saved ${store.name}`);
                                                    }}
                                                    className="absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-white/95 dark:bg-neutral-900/95 text-neutral-700 dark:text-neutral-300 backdrop-blur-md flex items-center justify-center shadow-xs border border-black/5 dark:border-white/10 cursor-pointer"
                                                >
                                                    <Heart size={13} className={isSaved ? "fill-rose-500 text-rose-500" : ""} />
                                                </button>

                                                {/* Bottom Left Badge: store_type */}
                                                <div className="absolute bottom-2.5 left-2.5 z-10">
                                                    <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-950/80 text-white backdrop-blur-md">
                                                        {store.store_type || 'RESTAURANT'}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Store Meta & Working Hours */}
                                            <div className="p-3.5 flex flex-col justify-between flex-grow space-y-2 text-left">
                                                <div>
                                                    <div className="flex items-center justify-between gap-1">
                                                        <h3 className="text-sm font-black text-neutral-900 dark:text-white group-hover:text-[#EB4D2D] transition-colors truncate">
                                                            {store.name}
                                                        </h3>
                                                        <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 shrink-0 flex items-center gap-0.5">
                                                            <Clock size={10} />
                                                            {store.distance_km ? `${Math.round(store.distance_km * 4 + 15)}-${Math.round(store.distance_km * 4 + 25)}m` : '15-25m'}
                                                        </span>
                                                    </div>

                                                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-1.5 truncate">
                                                        <span>{store.location || 'Dar es Salaam'}</span>
                                                        {store.distance_km !== undefined && store.distance_km !== null && (
                                                            <>
                                                                <span>•</span>
                                                                <span>{store.distance_km < 0.3 ? 'Nearby' : `${store.distance_km} km`}</span>
                                                            </>
                                                        )}
                                                    </p>
                                                </div>

                                                {/* Delivery Info Line */}
                                                <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[10px]">
                                                    <span className="font-semibold text-neutral-600 dark:text-neutral-400 truncate">
                                                        Delivery: {formatPrice(store.base_delivery_fee || 2000)}
                                                    </span>
                                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                                                        <Bike size={11} />
                                                        Open now
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        <InfiniteScrollTrigger
                            loadMore={loadMoreStores}
                            hasMore={hasMoreStores}
                            isLoading={storesLoadingInit}
                            isLoadingMore={storesLoadingMore}
                        />
                    </div>
                </main>

                {/* ========================================================
                    RIGHT COLUMN: YOUR CART (100% Real Cart State)
                   ======================================================== */}
                {/* ========================================================
                    RIGHT COLUMN: YOUR CART (Rendered dynamically when active)
                   ======================================================== */}
                {cartCount > 0 && (
                    <aside className="hidden lg:block lg:col-span-3 sticky top-24 space-y-4 animate-fadeIn">
                        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-5 shadow-xs">
                            {/* Cart Header */}
                            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-black text-neutral-900 dark:text-white">
                                        Your cart
                                    </h3>
                                    <span className="w-5 h-5 rounded-full bg-[#EB4D2D] text-white text-[10px] font-black flex items-center justify-center">
                                        {cartCount}
                                    </span>
                                </div>

                                <button
                                    onClick={() => {
                                        clearCart();
                                        toast.success("Cart cleared");
                                    }}
                                    className="text-[11px] font-semibold text-neutral-400 hover:text-rose-500 transition-colors cursor-pointer"
                                >
                                    Clear
                                </button>
                            </div>

                            {/* Cart Content: Items List */}
                            <div className="space-y-4 mt-4">
                                {/* Items List with Thumbnails */}
                                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                                    {safeCart.map((item) => (
                                        <div
                                            key={item.product.id}
                                            className="flex items-center justify-between gap-3 py-2 border-b border-neutral-100 dark:border-neutral-800/60"
                                        >
                                            <div className="w-10 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-hidden shrink-0">
                                                {item.product.image_url ? (
                                                    <img src={item.product.image_url} alt={item.product.name} className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                                        <Utensils size={14} />
                                                    </div>
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <h4 className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                                                    {item.product.name}
                                                </h4>
                                                <p className="text-[10px] text-neutral-400 truncate">
                                                    {item.store?.name || 'Store'}
                                                </p>
                                                <p className="text-xs font-black text-neutral-800 dark:text-neutral-200">
                                                    {formatPrice(item.product.price)}
                                                </p>
                                            </div>

                                            {/* Stepper controls */}
                                            <div className="flex items-center gap-1 bg-neutral-100 dark:bg-neutral-800 rounded-full px-2 py-0.5">
                                                <button
                                                    onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                                                    className="text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                                                >
                                                    <Minus size={11} />
                                                </button>
                                                <span className="text-xs font-mono font-black px-1 text-neutral-900 dark:text-white">
                                                    {item.quantity}
                                                </span>
                                                <button
                                                    onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                                                    className="text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                                                >
                                                    <Plus size={11} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Price Breakdown (No fake taxes per audit issue 6) */}
                                <div className="space-y-1.5 pt-2 text-xs border-t border-neutral-100 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400">
                                    <div className="flex justify-between">
                                        <span>Item total</span>
                                        <span className="font-semibold text-neutral-900 dark:text-white">{formatPrice(itemTotal)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>Delivery fee</span>
                                        <span className={`font-semibold ${deliveryFee === 0 ? 'text-emerald-600 dark:text-emerald-400 font-black' : 'text-neutral-900 dark:text-white'}`}>
                                            {deliveryFee === 0 ? 'FREE' : formatPrice(deliveryFee)}
                                        </span>
                                    </div>

                                    <div className="flex justify-between pt-2 border-t border-neutral-200 dark:border-neutral-800 text-sm font-black text-neutral-900 dark:text-white">
                                        <span>To pay</span>
                                        <span>{formatPrice(finalToPay)}</span>
                                    </div>
                                </div>

                                {/* Checkout CTA (Pill shaped per audit issue 10) */}
                                <button
                                    onClick={() => navigate('/checkout')}
                                    className="w-full py-3.5 px-4 rounded-full bg-[#EB4D2D] hover:bg-[#d63f20] text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#EB4D2D]/30 transition-all cursor-pointer hover:scale-[1.02] active:scale-95"
                                >
                                    <span>Checkout</span>
                                    <ArrowRight size={15} />
                                </button>
                            </div>
                        </div>
                    </aside>
                )}
            </div>

            {/* AUDIT ISSUE 9: FULLSCREEN CUSTOMIZABLE PRODUCT DETAILS & REVIEWS MODAL */}
            {modalProduct && (
                <ProductDetailsModal
                    product={modalProduct}
                    store={modalStore}
                    onClose={() => {
                        setModalProduct(null);
                        setModalStore(null);
                    }}
                    formatPrice={formatPrice}
                />
            )}

            {/* Direct Location Selection Modal from Billboard */}
            <LocationModal
                isOpen={isLocationModalOpen}
                onClose={() => setIsLocationModalOpen(false)}
            />
        </div>
    );
}
