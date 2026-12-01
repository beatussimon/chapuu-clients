import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import apiClient from '../api/client';
import { useLocation } from '../hooks/useLocation';
import { useCurrency } from '../utils/useCurrency';
import SearchResults from '../components/SearchResults';
import {
    Search, ArrowLeft, X, Clock, Sparkles, Flame,
    TrendingUp, MapPin, Store as StoreIcon, Utensils
} from 'lucide-react';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';

export default function SearchPage() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const urlQuery = searchParams.get('q') || '';

    const [searchInput, setSearchInput] = useState<string>(urlQuery);
    const [debouncedQuery, setDebouncedQuery] = useState<string>(urlQuery);
    const [loading, setLoading] = useState<boolean>(false);
    const [results, setResults] = useState<{ products: any[]; stores: any[]; categories: any[] }>({
        products: [],
        stores: [],
        categories: []
    });

    const { location } = useLocation();
    const inputRef = useRef<HTMLInputElement>(null);

    // Recent Searches from localStorage
    const [recentSearches, setRecentSearches] = useState<string[]>(() => {
        try {
            const saved = localStorage.getItem('chapuu_recent_searches');
            return saved ? JSON.parse(saved) : ['Biryani', 'Pizza', 'Burgers', 'Milkshake'];
        } catch {
            return ['Biryani', 'Pizza', 'Burgers', 'Milkshake'];
        }
    });

    const addRecentSearch = (term: string) => {
        const trimmed = term.trim();
        if (!trimmed) return;
        setRecentSearches(prev => {
            const updated = [trimmed, ...prev.filter(t => t.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
            try {
                localStorage.setItem('chapuu_recent_searches', JSON.stringify(updated));
            } catch {}
            return updated;
        });
    };

    const clearRecentSearches = () => {
        setRecentSearches([]);
        try {
            localStorage.removeItem('chapuu_recent_searches');
        } catch {}
    };

    // Auto-focus input on mount
    useEffect(() => {
        if (inputRef.current) {
            inputRef.current.focus();
        }
    }, []);

    // Sync URL param
    useEffect(() => {
        if (urlQuery !== searchInput) {
            setSearchInput(urlQuery);
            setDebouncedQuery(urlQuery);
        }
    }, [urlQuery]);

    // Debounce typing input
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedQuery(searchInput.trim());
            const newParams = new URLSearchParams(searchParams);
            if (searchInput.trim()) {
                newParams.set('q', searchInput.trim());
                addRecentSearch(searchInput.trim());
            } else {
                newParams.delete('q');
            }
            setSearchParams(newParams, { replace: true });
        }, 350);
        return () => clearTimeout(handler);
    }, [searchInput]);

    // Fetch search results when debounced query changes
    useEffect(() => {
        if (!debouncedQuery) {
            setResults({ products: [], stores: [], categories: [] });
            setLoading(false);
            return;
        }

        setLoading(true);

        const storeParams: any = { search: debouncedQuery };
        if (location?.lat && location?.lng) {
            storeParams.lat = location.lat;
            storeParams.lng = location.lng;
        }

        Promise.all([
            apiClient.get('/products/', { params: { search: debouncedQuery } }).catch(() => ({ data: [] })),
            apiClient.get('/stores/', { params: storeParams }).catch(() => ({ data: [] })),
            apiClient.get('/categories/').catch(() => ({ data: [] }))
        ]).then(([prodRes, storeRes, catRes]) => {
            const rawProds = Array.isArray(prodRes.data?.results) ? prodRes.data.results : (Array.isArray(prodRes.data) ? prodRes.data : []);
            const rawStores = Array.isArray(storeRes.data?.results) ? storeRes.data.results : (Array.isArray(storeRes.data) ? storeRes.data : []);
            const rawCats = Array.isArray(catRes.data) ? catRes.data : [];

            // Filter matching categories
            const matchingCats = rawCats.filter((c: any) =>
                c.name.toLowerCase().includes(debouncedQuery.toLowerCase())
            );

            setResults({
                products: rawProds,
                stores: rawStores,
                categories: matchingCats
            });
        }).finally(() => {
            setLoading(false);
        });
    }, [debouncedQuery, location?.lat, location?.lng]);

    // Popular trending chips
    const trendingChips = ['Biryani', 'Chicken Supreme Pizza', 'Double Cheese Burger', 'Sushi Roll', 'Milkshake', 'Avocado Salad', 'Karanga'];

    return (
        <div className="w-full min-h-screen pb-24 text-neutral-900 dark:text-neutral-100 bg-neutral-50/50 dark:bg-neutral-950">
            {/* Top Sticky Search Bar */}
            <div className="sticky top-0 z-40 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 shadow-xs">
                <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2 -ml-1 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 transition-colors cursor-pointer"
                        title="Go back"
                    >
                        <ArrowLeft size={20} />
                    </button>

                    <div className="relative flex-1">
                        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400" />
                        <input
                            ref={inputRef}
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search dishes, groceries, or restaurants..."
                            className="w-full pl-10 pr-10 py-2.5 rounded-full bg-neutral-100 dark:bg-neutral-800/80 border border-transparent focus:border-neutral-300 dark:focus:border-neutral-700 text-sm font-medium text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-hidden transition-all shadow-inner"
                        />
                        {searchInput && (
                            <button
                                onClick={() => setSearchInput('')}
                                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer p-0.5"
                                title="Clear search"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4">
                {debouncedQuery ? (
                    <SearchResults
                        results={results}
                        loading={loading}
                        query={debouncedQuery}
                        onSelectStore={(store) => navigate(`/menu?store=${store.id}`)}
                        onSelectProduct={(prod) => navigate(`/menu?store=${prod.store_id || prod.store}`)}
                        onSelectCategory={(catId) => navigate(`/?category=${encodeURIComponent(catId)}`)}
                        onIncreaseRadius={() => {}}
                    />
                ) : (
                    /* Initial / Empty State: Recent searches & Trending */
                    <div className="space-y-6 pt-2">
                        {/* Recent Searches */}
                        {recentSearches.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                        <Clock size={13} />
                                        <span>Recent Searches</span>
                                    </div>
                                    <button
                                        onClick={clearRecentSearches}
                                        className="text-xs font-bold text-[#EB4D2D] hover:underline cursor-pointer"
                                    >
                                        Clear all
                                    </button>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {recentSearches.map((term, i) => (
                                        <button
                                            key={i}
                                            onClick={() => setSearchInput(term)}
                                            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 text-xs font-semibold text-neutral-800 dark:text-neutral-200 transition-all cursor-pointer shadow-2xs"
                                        >
                                            <Clock size={11} className="text-neutral-400" />
                                            <span>{term}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Trending Near You */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                <TrendingUp size={13} className="text-[#EB4D2D]" />
                                <span>Trending Searches</span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                {trendingChips.map((chip, i) => (
                                    <button
                                        key={i}
                                        onClick={() => setSearchInput(chip)}
                                        className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 text-xs font-semibold text-neutral-800 dark:text-neutral-200 transition-all cursor-pointer shadow-2xs group"
                                    >
                                        <Flame size={12} className="text-[#EB4D2D] group-hover:scale-110 transition-transform" />
                                        <span>{chip}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Quick category cues */}
                        <div className="p-4 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-2 shadow-xs">
                            <h4 className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                                <Sparkles size={14} className="text-amber-500" />
                                Looking for something specific?
                            </h4>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                You can search by dish name, ingredient, dietary type (e.g. "vegan", "gluten-free"), or restaurant name.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
