import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { 
    Store as StoreIcon, 
    MapPin, 
    ArrowRight, 
    ShoppingBag, 
    Utensils, 
    Star, 
    Clock, 
    Heart, 
    Search, 
    SlidersHorizontal, 
    Sparkles 
} from 'lucide-react';
import { useAppStore } from '../store/useStore';
import { useLocation } from '../hooks/useLocation';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import toast from 'react-hot-toast';
import OptimizedImage from '../components/OptimizedImage';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';

interface StoreItem {
    id: number | string;
    name: string;
    store_type?: 'RESTAURANT' | 'SHOP' | string;
    image_url?: string | null;
    location?: string | null;
    distance_km?: number | null;
    avg_rating?: number | string | null;
    avgRating?: string;
    review_count?: number;
    reviewCount?: number;
    is_open?: boolean;
    working_hours?: string;
    contact_phone?: string;
    contact_email?: string;
    cuisine?: string;
}

export default function StoreSelection() {
    const [searchParams, setSearchParams] = useSearchParams();
    const typeParam = searchParams.get('type');
    const [filter, setFilter] = useState<string>(
        typeParam === 'RESTAURANT' || typeParam === 'SHOP' ? typeParam : 'ALL'
    );
    const [searchQuery, setSearchQuery] = useState('');
    const [showOpenOnly, setShowOpenOnly] = useState(false);
    const [sortBy, setSortBy] = useState<'distance' | 'rating' | 'name'>('distance');
    
    const { setSelectedStore, savedStores, toggleSaveStore, token } = useAppStore();
    const { location, hasLocation, requestLocation } = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        if (typeParam === 'RESTAURANT' || typeParam === 'SHOP') {
            setFilter(typeParam);
        } else if (!typeParam && filter !== 'SAVED') {
            setFilter('ALL');
        }
    }, [typeParam]);

    useEffect(() => {
        requestLocation(true).catch(() => {});
    }, []);

    const storeParams = useMemo(() => {
        const p: Record<string, any> = {};
        if (hasLocation && location?.lat && location?.lng) {
            p.lat = location.lat;
            p.lng = location.lng;
        }
        if (filter !== 'ALL' && filter !== 'SAVED') {
            p.store_type = filter;
        }
        if (showOpenOnly) {
            p.is_open = true;
        }
        return p;
    }, [hasLocation, location?.lat, location?.lng, filter, showOpenOnly]);

    const {
        items: rawStores,
        loadMore: loadMoreStores,
        hasMore: hasMoreStores,
        isLoading: storesLoadingInit,
        isLoadingMore: storesLoadingMore
    } = useInfiniteScroll('/stores/', storeParams) as {
        items: StoreItem[];
        loadMore: () => void;
        hasMore: boolean;
        isLoading: boolean;
        isLoadingMore: boolean;
    };

    const safeSavedStores: (string | number)[] = Array.isArray(savedStores) ? savedStores : [];

    const processedStores = useMemo(() => {
        let list = (rawStores || []).map((store) => {
            const avgRating = store.avg_rating !== null && store.avg_rating !== undefined
                ? Number(store.avg_rating).toFixed(1)
                : '4.8';
            return {
                ...store,
                reviewCount: store.review_count || 0,
                avgRating
            };
        });

        if (filter === 'SAVED') {
            list = list.filter(s => safeSavedStores.includes(s.id));
        }

        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            list = list.filter(s => 
                s.name.toLowerCase().includes(q) ||
                (s.location && s.location.toLowerCase().includes(q)) ||
                (s.cuisine && s.cuisine.toLowerCase().includes(q))
            );
        }

        list.sort((a, b) => {
            if (sortBy === 'distance') {
                return (a.distance_km ?? 999) - (b.distance_km ?? 999);
            }
            if (sortBy === 'rating') {
                return Number(b.avgRating || 0) - Number(a.avgRating || 0);
            }
            return a.name.localeCompare(b.name);
        });

        return list;
    }, [rawStores, filter, safeSavedStores, searchQuery, sortBy]);

    const handleSelectStore = (store: StoreItem) => {
        setSelectedStore(store);
        navigate(`/menu?store=${store.id}`);
    };

    const handleTabChange = (key: string) => {
        setFilter(key);
        if (key === 'ALL') {
            searchParams.delete('type');
            setSearchParams(searchParams);
        } else if (key === 'RESTAURANT' || key === 'SHOP') {
            setSearchParams({ type: key });
        }
    };

    return (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-6 border-b border-neutral-200/80 dark:border-white/10">
                <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-white/10 mb-3">
                        <Sparkles size={13} className="text-amber-500" />
                        Explore Chapuu Merchants
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
                        {filter === 'SHOP' ? 'Local Shops & Groceries' : filter === 'RESTAURANT' ? 'Popular Restaurants' : 'Restaurants & Shops'}
                    </h1>
                    <p className="text-sm sm:text-base text-neutral-500 dark:text-neutral-400 mt-1.5">
                        Handcrafted food, fresh groceries, and daily essentials delivered directly to you.
                    </p>
                </div>

                {/* Live count badge */}
                <div className="flex items-center gap-2 shrink-0">
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        {processedStores.length} spots available
                    </span>
                </div>
            </div>

            {/* Filter toolbar & unified search */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
                {/* Tabs */}
                <div className="flex flex-wrap items-center gap-2 p-1.5 bg-neutral-100 dark:bg-white/5 rounded-2xl border border-neutral-200 dark:border-white/10 shrink-0">
                    {[
                        { key: 'ALL', label: 'All Places', icon: <StoreIcon size={15} /> },
                        { key: 'RESTAURANT', label: 'Restaurants', icon: <Utensils size={15} /> },
                        { key: 'SHOP', label: 'Shops', icon: <ShoppingBag size={15} /> },
                        { key: 'SAVED', label: 'Favorites', icon: <Heart size={15} className={filter === 'SAVED' ? 'fill-red-500 text-red-500' : ''} /> }
                    ].map(tab => {
                        const active = filter === tab.key;
                        return (
                            <button
                                key={tab.key}
                                onClick={() => handleTabChange(tab.key)}
                                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                                    active
                                        ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 shadow-md scale-100'
                                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/5'
                                }`}
                            >
                                {tab.icon}
                                {tab.label}
                                {tab.key === 'SAVED' && safeSavedStores.length > 0 && (
                                    <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                                        active ? 'bg-neutral-800 text-white dark:bg-neutral-200 dark:text-neutral-900' : 'bg-neutral-200 dark:bg-white/10 text-neutral-700 dark:text-neutral-300'
                                    }`}>
                                        {safeSavedStores.length}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Search and Quick Filters */}
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 w-full lg:w-auto">
                    {/* Live Search */}
                    <div className="relative flex-1 sm:w-72">
                        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Filter by name or area..."
                            className="w-full pl-9 pr-4 py-2.5 rounded-xl text-xs sm:text-sm bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-neutral-900 dark:focus:ring-white transition-all"
                        />
                    </div>

                    {/* Open Now toggle */}
                    <button
                        onClick={() => setShowOpenOnly(!showOpenOnly)}
                        className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all border shrink-0 ${
                            showOpenOnly
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 shadow-sm'
                                : 'bg-neutral-100 dark:bg-white/5 border-neutral-200 dark:border-white/10 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                    >
                        <Clock size={15} className={showOpenOnly ? 'animate-pulse text-emerald-500' : ''} />
                        Open Now
                    </button>

                    {/* Sort selector */}
                    <div className="relative shrink-0">
                        <select
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as any)}
                            className="appearance-none pl-3.5 pr-8 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-neutral-100 dark:bg-white/5 border border-neutral-200 dark:border-white/10 text-neutral-800 dark:text-neutral-200 focus:outline-none cursor-pointer"
                        >
                            <option value="distance" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Nearest first</option>
                            <option value="rating" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Top rated</option>
                            <option value="name" className="bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white">Name (A-Z)</option>
                        </select>
                        <SlidersHorizontal size={13} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-neutral-400" />
                    </div>
                </div>
            </div>

            {/* Content Area */}
            {storesLoadingInit ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <div key={i} className="rounded-3xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-900/60 p-4 space-y-4 animate-pulse">
                            <div className="w-full aspect-[16/10] bg-neutral-200 dark:bg-white/5 rounded-2xl" />
                            <div className="h-5 bg-neutral-200 dark:bg-white/5 rounded-lg w-3/4" />
                            <div className="h-4 bg-neutral-200 dark:bg-white/5 rounded-lg w-1/2" />
                            <div className="h-4 bg-neutral-200 dark:bg-white/5 rounded-lg w-1/3" />
                        </div>
                    ))}
                </div>
            ) : processedStores.length === 0 ? (
                <div className="text-center py-20 px-4 bg-white dark:bg-white/5 rounded-3xl border border-neutral-200 dark:border-white/10">
                    <div className="w-16 h-16 rounded-2xl bg-neutral-100 dark:bg-white/10 mx-auto flex items-center justify-center text-neutral-400 mb-4">
                        <StoreIcon size={32} />
                    </div>
                    <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-2">No matching stores found</h3>
                    <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-md mx-auto mb-6">
                        {filter === 'SAVED'
                            ? "You haven't saved any favorites yet. Tap the heart on any store to quickly access it here."
                            : searchQuery
                            ? `No merchants match "${searchQuery}". Try a different keyword or reset filters.`
                            : "No stores match your selected criteria. Try toggling off 'Open Now' or selecting 'All Places'."}
                    </p>
                    <button
                        onClick={() => {
                            setFilter('ALL');
                            setSearchQuery('');
                            setShowOpenOnly(false);
                            searchParams.delete('type');
                            setSearchParams(searchParams);
                        }}
                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 hover:opacity-90 transition-opacity"
                    >
                        Reset All Filters
                    </button>
                </div>
            ) : (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {processedStores.map((store) => {
                            const isSaved = safeSavedStores.includes(store.id);
                            return (
                                <motion.div
                                    key={store.id}
                                    whileHover={{ y: -4 }}
                                    transition={{ duration: 0.2 }}
                                    onClick={() => handleSelectStore(store)}
                                    className="group relative flex flex-col bg-white dark:bg-neutral-900/80 rounded-3xl border border-neutral-200/90 dark:border-white/10 hover:border-neutral-400 dark:hover:border-white/25 overflow-hidden shadow-sm hover:shadow-xl transition-all cursor-pointer"
                                >
                                    {/* Store Cover Image */}
                                    <div className="relative w-full aspect-[16/10] bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                                        {store.image_url ? (
                                            <OptimizedImage
                                                src={store.image_url}
                                                alt={store.name}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                                wrapperClassName="w-full h-full"
                                                placeholderType="store"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-neutral-100 to-neutral-200 dark:from-neutral-800 dark:to-neutral-900">
                                                <StoreIcon size={44} className="text-neutral-400 dark:text-white/20" />
                                            </div>
                                        )}

                                        {/* Gradient shadow overlay */}
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60" />

                                        {/* Store Type Badge */}
                                        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
                                            <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-lg backdrop-blur-md border ${
                                                store.store_type === 'SHOP'
                                                    ? 'bg-purple-600/90 border-purple-400/40 text-white'
                                                    : 'bg-neutral-900/85 border-white/20 text-white'
                                            }`}>
                                                {store.store_type || 'RESTAURANT'}
                                            </span>

                                            {store.distance_km !== undefined && store.distance_km !== null && (
                                                <span className="text-[10px] font-bold px-2 py-1 rounded-lg backdrop-blur-md bg-neutral-900/85 border border-white/15 text-neutral-200 flex items-center gap-1">
                                                    <MapPin size={10} className="text-orange-400" />
                                                    {store.distance_km < 0.3 ? "Nearby" : `${store.distance_km} km`}
                                                </span>
                                            )}
                                        </div>

                                        {/* Favorite Heart Button */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                triggerHaptic(hapticPatterns.light);
                                                if (!token) {
                                                    toast.error("Please log in to save favorites.");
                                                    navigate('/login');
                                                    return;
                                                }
                                                toggleSaveStore(store.id);
                                                if (isSaved) {
                                                    toast.success(`Removed ${store.name} from favorites`);
                                                } else {
                                                    toast.success(`Saved ${store.name} to favorites`);
                                                }
                                            }}
                                            className="absolute top-3 right-3 z-20 p-2 rounded-xl bg-neutral-900/70 backdrop-blur-md border border-white/15 hover:bg-neutral-900 hover:scale-110 active:scale-95 transition-all text-white/80 group/heart shadow-sm"
                                            title={isSaved ? "Remove from Favorites" : "Save to Favorites"}
                                        >
                                            <Heart size={15} className={`transition-colors ${isSaved ? 'fill-red-500 text-red-500' : 'hover:text-red-400'}`} />
                                        </button>

                                        {/* Closed Overlay */}
                                        {!store.is_open && (
                                            <div className="absolute inset-0 bg-neutral-950/70 z-10 flex items-center justify-center backdrop-blur-[2px]">
                                                <span className="bg-red-500/95 text-white font-extrabold px-3 py-1 rounded-xl text-xs uppercase tracking-widest shadow-lg shadow-red-500/25 border border-red-400/30 transform -rotate-3">
                                                    Closed Now
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Store Details Body */}
                                    <div className="p-5 flex flex-col flex-1 justify-between text-left">
                                        <div>
                                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors line-clamp-1">
                                                    {store.name}
                                                </h3>
                                                <div className="flex items-center gap-1 text-xs font-bold text-neutral-800 dark:text-neutral-200 shrink-0 bg-neutral-100 dark:bg-white/10 px-2 py-0.5 rounded-md">
                                                    <Star size={12} className="text-amber-500 fill-current" />
                                                    <span>{store.avgRating}</span>
                                                    {store.reviewCount > 0 && (
                                                        <span className="text-[10px] text-neutral-400 font-normal">({store.reviewCount})</span>
                                                    )}
                                                </div>
                                            </div>

                                            <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1 line-clamp-1 mb-2">
                                                <MapPin size={12} className="shrink-0 text-neutral-400" />
                                                {store.location || 'Dar es Salaam, Tanzania'}
                                            </p>

                                            {store.working_hours && (
                                                <p className="text-[11px] text-neutral-400 dark:text-neutral-500 flex items-center gap-1.5 line-clamp-1">
                                                    <Clock size={11} className="shrink-0" />
                                                    {store.working_hours}
                                                </p>
                                            )}
                                        </div>

                                        {/* Bottom Action Footer */}
                                        <div className="flex items-center justify-between mt-4 pt-3.5 border-t border-neutral-100 dark:border-white/5">
                                            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                                                {store.store_type === 'SHOP' ? 'Shop catalogue' : 'View full menu'}
                                            </span>
                                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-900 dark:text-white group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors">
                                                <span>Explore</span>
                                                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>

                    <InfiniteScrollTrigger
                        loadMore={loadMoreStores}
                        hasMore={hasMoreStores}
                        isLoading={storesLoadingInit}
                        isLoadingMore={storesLoadingMore}
                    />
                </>
            )}
        </div>
    );
}
