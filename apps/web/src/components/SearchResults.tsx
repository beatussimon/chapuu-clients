import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Store as StoreIcon, Star, ShoppingBag, Utensils, Tag,
    MapPin, Sparkles, Navigation, Search, Plus, Check, Clock, Bike,
    SlidersHorizontal, Flame, Heart
} from 'lucide-react';
import OptimizedImage from './OptimizedImage';
import { useCurrency } from '../utils/useCurrency';
import { Store } from '../types';
import { useAppStore } from '../store/useStore';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import toast from 'react-hot-toast';

interface SearchResultsProps {
    results?: {
        products?: any[];
        stores?: any[];
        categories?: any[];
    };
    loading?: boolean;
    query?: string;
    onSelectStore: (store: Store) => void;
    onSelectProduct: (product: any) => void;
    onSelectCategory: (categoryId: number | string) => void;
    onIncreaseRadius: () => void;
}

export default function SearchResults({
    results = {},
    loading = false,
    query = '',
    onSelectStore,
    onSelectProduct,
    onSelectCategory,
    onIncreaseRadius
}: SearchResultsProps) {
    const { formatPrice } = useCurrency();
    const { addToCart, cart } = useAppStore();

    // Local in-search quick filters
    const [filterVegOnly, setFilterVegOnly] = useState<boolean>(false);
    const [filterHighRated, setFilterHighRated] = useState<boolean>(false);
    const [filterFastDelivery, setFilterFastDelivery] = useState<boolean>(false);
    const [filterUnder10k, setFilterUnder10k] = useState<boolean>(false);

    const safeCart = Array.isArray(cart) ? cart : [];

    const rawProducts = results.products || [];
    const rawStores = results.stores || [];
    const categories = results.categories || [];

    // Filter products based on search chips
    const products = useMemo(() => {
        return rawProducts.filter(p => {
            if (filterVegOnly) {
                const isVeg = p.is_vegetarian ||
                    p.name?.toLowerCase().includes('salad') ||
                    p.name?.toLowerCase().includes('veg') ||
                    p.category_name?.toLowerCase().includes('salad') ||
                    p.category_name?.toLowerCase().includes('healthy');
                if (!isVeg) return false;
            }
            if (filterHighRated && p.avg_rating && Number(p.avg_rating) < 4.5) {
                return false;
            }
            if (filterFastDelivery && p.estimated_prep_time_minutes && p.estimated_prep_time_minutes > 30) {
                return false;
            }
            if (filterUnder10k && Number(p.price) > 10000) {
                return false;
            }
            return true;
        });
    }, [rawProducts, filterVegOnly, filterHighRated, filterFastDelivery, filterUnder10k]);

    // Filter stores based on search chips
    const stores = useMemo(() => {
        return rawStores.filter(s => {
            if (filterHighRated && s.avg_rating && Number(s.avg_rating) < 4.5) {
                return false;
            }
            return true;
        });
    }, [rawStores, filterHighRated]);

    const hasResults = rawProducts.length > 0 || rawStores.length > 0 || categories.length > 0;

    const handleAddToCart = (prod: any, e: React.MouseEvent) => {
        e.stopPropagation();
        triggerHaptic(hapticPatterns.medium);
        addToCart({
            id: prod.id,
            name: prod.name,
            price: prod.price,
            store: prod.store_id || prod.store,
            store_id: prod.store_id || prod.store,
            image_url: prod.image_url || prod.image,
            store_name: prod.store_name,
            requires_inventory: prod.requires_inventory,
            stock_quantity: prod.stock_quantity,
            is_active: true
        }, 1);
        toast.success(`Added ${prod.name} to cart!`);
    };

    const getItemQuantityInCart = (productId: number | string) => {
        const item = safeCart.find(i => i.product?.id === productId);
        return item ? item.quantity : 0;
    };

    if (loading) {
        return (
            <div className="w-full py-8 space-y-6">
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-8 w-24 bg-neutral-100 dark:bg-neutral-800 rounded-full animate-pulse shrink-0" />
                    ))}
                </div>
                <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="h-28 bg-neutral-100 dark:bg-neutral-800 rounded-2xl animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    if (!query) return null;

    if (!hasResults) {
        return (
            <div className="text-center py-12 px-4 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-4 shadow-xs">
                <div className="w-12 h-12 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
                    <Search size={22} />
                </div>
                <div>
                    <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                        No matches found for "{query}"
                    </h3>
                    <p className="text-neutral-500 dark:text-neutral-400 text-xs mt-1 max-w-sm mx-auto">
                        We couldn't find any dishes, restaurants, or categories matching your search. Try expanding your radius.
                    </p>
                </div>
                <div className="flex justify-center gap-3 pt-2">
                    <button
                        onClick={onIncreaseRadius}
                        className="flex items-center gap-2 bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold px-5 py-2.5 rounded-full text-xs transition-transform hover:-translate-y-0.5 cursor-pointer shadow-md"
                    >
                        <Search size={14} />
                        Expand Search Radius
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full space-y-6 py-2">
            {/* Top Search Filter Chips (Veg, 4.5+, Fast Delivery, Under 10k) */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                <button
                    onClick={() => {
                        triggerHaptic(hapticPatterns.light);
                        setFilterVegOnly(!filterVegOnly);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                        filterVegOnly
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                    }`}
                >
                    <span className="w-3 h-3 rounded-xs border border-emerald-600 flex items-center justify-center bg-white">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    </span>
                    <span>Veg only</span>
                </button>

                <button
                    onClick={() => {
                        triggerHaptic(hapticPatterns.light);
                        setFilterHighRated(!filterHighRated);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                        filterHighRated
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                            : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                    }`}
                >
                    <Star size={12} className={filterHighRated ? 'text-amber-400 fill-amber-400' : 'text-neutral-400'} />
                    <span>★ 4.5+</span>
                </button>

                <button
                    onClick={() => {
                        triggerHaptic(hapticPatterns.light);
                        setFilterFastDelivery(!filterFastDelivery);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                        filterFastDelivery
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                            : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                    }`}
                >
                    <Bike size={12} className={filterFastDelivery ? 'text-amber-400' : 'text-neutral-400'} />
                    <span>Fast (&lt; 30m)</span>
                </button>

                <button
                    onClick={() => {
                        triggerHaptic(hapticPatterns.light);
                        setFilterUnder10k(!filterUnder10k);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shrink-0 transition-all cursor-pointer ${
                        filterUnder10k
                            ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                            : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800'
                    }`}
                >
                    <Tag size={12} className={filterUnder10k ? 'text-emerald-400' : 'text-neutral-400'} />
                    <span>Under TSh 10,000</span>
                </button>

                {(filterVegOnly || filterHighRated || filterFastDelivery || filterUnder10k) && (
                    <button
                        onClick={() => {
                            setFilterVegOnly(false);
                            setFilterHighRated(false);
                            setFilterFastDelivery(false);
                            setFilterUnder10k(false);
                        }}
                        className="text-xs font-bold text-[#EB4D2D] hover:underline px-2 cursor-pointer shrink-0"
                    >
                        Reset filters
                    </button>
                )}
            </div>

            {/* ========================================================
                1. FOOD & DISHES SECTION (ALWAYS FIRST AS REQUESTED)
               ======================================================== */}
            {products.length > 0 && (
                <div className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                            <Utensils size={15} className="text-[#EB4D2D]" />
                            <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                                Matching Dishes ({products.length})
                            </h3>
                        </div>
                        <span className="text-xs text-neutral-400 font-semibold">
                            Food first
                        </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {products.map(prod => {
                            const inCartQty = getItemQuantityInCart(prod.id);
                            const isVeg = prod.is_vegetarian ||
                                prod.name?.toLowerCase().includes('salad') ||
                                prod.name?.toLowerCase().includes('veg') ||
                                prod.category_name?.toLowerCase().includes('salad') ||
                                prod.category_name?.toLowerCase().includes('healthy');

                            return (
                                <motion.div
                                    key={prod.id}
                                    whileHover={{ y: -2 }}
                                    onClick={() => onSelectProduct(prod)}
                                    className="cursor-pointer bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 p-3 rounded-2xl flex gap-3.5 items-center transition-all group relative shadow-xs hover:shadow-md"
                                >
                                    {/* Left Product Thumbnail */}
                                    <div className="h-20 w-20 sm:h-22 sm:w-22 bg-neutral-100 dark:bg-neutral-800 rounded-xl overflow-hidden shrink-0 relative">
                                        {prod.image_url || prod.image ? (
                                            <OptimizedImage
                                                src={prod.image_url || prod.image}
                                                alt={prod.name}
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                wrapperClassName="w-full h-full"
                                                placeholderType="product"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                                <Utensils size={22} />
                                            </div>
                                        )}

                                        {/* Veg / Non-veg dot tag */}
                                        <div className="absolute top-1.5 left-1.5 w-4 h-4 rounded-xs bg-white/95 dark:bg-neutral-900/95 border border-neutral-300 dark:border-neutral-700 flex items-center justify-center shadow-xs">
                                            {isVeg ? (
                                                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                            ) : (
                                                <span className="w-2 h-2 rounded-full bg-rose-600" />
                                            )}
                                        </div>
                                    </div>

                                    {/* Product Details */}
                                    <div className="flex-1 min-w-0 space-y-1">
                                        <div className="flex items-start justify-between gap-1">
                                            <div>
                                                <h4 className="font-bold text-neutral-900 dark:text-white text-sm truncate group-hover:text-[#EB4D2D] transition-colors">
                                                    {prod.name}
                                                </h4>
                                                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate flex items-center gap-1 mt-0.5">
                                                    <span>{prod.store_name}</span>
                                                    {prod.distance_km !== null && prod.distance_km !== undefined && (
                                                        <>
                                                            <span>•</span>
                                                            <span className="text-amber-600 dark:text-amber-400 font-semibold">{prod.distance_km} km</span>
                                                        </>
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Price and Add Button */}
                                        <div className="flex items-center justify-between pt-1.5">
                                            <div className="flex items-baseline gap-1.5">
                                                <span className="font-mono font-black text-sm text-neutral-900 dark:text-white">
                                                    {formatPrice(prod.price)}
                                                </span>
                                                {prod.estimated_prep_time_minutes > 0 && (
                                                    <span className="text-[10px] text-neutral-400 flex items-center gap-0.5">
                                                        <Clock size={10} />
                                                        {prod.estimated_prep_time_minutes}m
                                                    </span>
                                                )}
                                            </div>

                                            {/* Green ADD + Action Button */}
                                            <button
                                                onClick={(e) => handleAddToCart(prod, e)}
                                                className={`px-3 py-1 rounded-full text-xs font-black flex items-center gap-1 transition-all shadow-xs cursor-pointer active:scale-95 ${
                                                    inCartQty > 0
                                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                                                        : 'bg-emerald-600 hover:bg-emerald-500 text-white hover:shadow-md'
                                                }`}
                                            >
                                                {inCartQty > 0 ? (
                                                    <>
                                                        <Check size={12} />
                                                        <span>{inCartQty} in cart</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Plus size={13} />
                                                        <span>ADD</span>
                                                    </>
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ========================================================
                2. MATCHING RESTAURANTS & STORES SECTION (SECOND)
               ======================================================== */}
            {stores.length > 0 && (
                <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                            <StoreIcon size={15} className="text-amber-500" />
                            <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                                Matching Spots & Restaurants ({stores.length})
                            </h3>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {stores.map(store => (
                            <motion.div
                                key={store.id}
                                whileHover={{ y: -2 }}
                                onClick={() => onSelectStore(store)}
                                className="cursor-pointer bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 p-3.5 rounded-2xl flex gap-3.5 items-center transition-all group relative shadow-xs hover:shadow-md"
                            >
                                {/* Store Thumbnail / Logo */}
                                <div className="h-16 w-16 bg-neutral-100 dark:bg-neutral-800 rounded-xl overflow-hidden shrink-0 relative">
                                    {store.image_url || store.logo ? (
                                        <OptimizedImage
                                            src={store.image_url || store.logo}
                                            alt={store.name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                            wrapperClassName="w-full h-full"
                                            placeholderType="store"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                            <StoreIcon size={22} />
                                        </div>
                                    )}
                                </div>

                                {/* Store Info */}
                                <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <h4 className="font-bold text-neutral-900 dark:text-white text-sm truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                                            {store.name}
                                        </h4>
                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                                            store.is_open 
                                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20' 
                                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                                        }`}>
                                            {store.is_open ? 'Open' : 'Closed'}
                                        </span>
                                    </div>

                                    {/* Rating & Distance */}
                                    <div className="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400 font-bold">
                                        <div className="flex items-center gap-1">
                                            <Star size={11} className="text-amber-500 fill-amber-500" />
                                            <span>{parseFloat(store.avg_rating || 4.5).toFixed(1)}</span>
                                        </div>
                                        <span>•</span>
                                        {store.distance_km !== null && store.distance_km !== undefined ? (
                                            <span className="flex items-center gap-0.5 font-bold text-amber-600 dark:text-amber-400">
                                                <MapPin size={11} />
                                                {store.distance_km} km
                                            </span>
                                        ) : (
                                            <span className="truncate text-neutral-500">
                                                {store.location?.split(',')[0]}
                                            </span>
                                        )}
                                    </div>

                                    {/* Base Delivery Fee */}
                                    <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-neutral-400 pt-0.5">
                                        <span className="flex items-center gap-1">
                                            <Bike size={11} />
                                            {store.base_delivery_fee !== undefined
                                                ? formatPrice(store.base_delivery_fee) + ' delivery'
                                                : 'Standard delivery'}
                                        </span>
                                        <span className="text-xs font-bold text-neutral-900 dark:text-white group-hover:underline">
                                            View Menu &rarr;
                                        </span>
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            )}

            {/* ========================================================
                3. MATCHING CATEGORIES SECTION (THIRD)
               ======================================================== */}
            {categories.length > 0 && (
                <div className="space-y-3 pt-2">
                    <h3 className="text-xs uppercase font-bold tracking-wider text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5 px-1">
                        <Tag size={12} className="text-amber-500" />
                        Related Categories ({categories.length})
                    </h3>
                    <div className="flex flex-wrap gap-2">
                        {categories.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => onSelectCategory(cat.id)}
                                className="flex items-center gap-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-white text-xs font-bold px-3.5 py-1.5 rounded-full transition-all cursor-pointer shadow-2xs"
                            >
                                <Tag size={11} className="text-[#EB4D2D]" />
                                <span>{cat.name}</span>
                                {cat.product_count !== undefined && (
                                    <span className="text-[10px] px-1.5 py-0.2 bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300 rounded-full font-medium">
                                        {cat.product_count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
