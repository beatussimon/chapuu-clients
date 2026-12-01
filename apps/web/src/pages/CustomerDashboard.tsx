import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import { 
    ShoppingCart, ChefHat, Plus, Minus, UtensilsCrossed, 
    ArrowLeft, Star, Search, ShoppingBag, X, Phone, Mail, 
    ChevronLeft, ChevronRight, Clock, Heart, MapPin, Share2, Navigation
} from 'lucide-react';
import { useCurrency } from '../utils/useCurrency';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import OptimizedImage from '../components/OptimizedImage';
import { Store, Product, Review } from '../types';
import { ProductDetailsModal } from '../components/ProductDetailsModal';

export default function CustomerDashboard() {
    const [products, setProducts] = useState<Product[]>([]);
    const [reviews, setReviews] = useState<Review[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [userPoints, setUserPoints] = useState<number>(0);
    const [searchQuery, setSearchQuery] = useState<string>('');
    const [activeCategory, setActiveCategory] = useState<string | null>(null);
    const [isCategorySearchOpen, setIsCategorySearchOpen] = useState<boolean>(false);
    const [previewImageProduct, setPreviewImageProduct] = useState<Product | null>(null);
    const [previewImageIndex, setPreviewImageIndex] = useState<number>(0);
    const [cartCollapsed, setCartCollapsed] = useState<boolean>(false);
    const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
    const [lightboxIndex, setLightboxIndex] = useState<number>(0);

    const [searchParams] = useSearchParams();
    const initialTab = searchParams.get('tab') || 'menu';
    const [activeTab, setActiveTab] = useState<string>(initialTab);

    const [reviewPage, setReviewPage] = useState<number>(1);
    const [reviewsCount, setReviewsCount] = useState<number>(0);
    const [reviewsAvgRating, setReviewsAvgRating] = useState<string | number>('New');
    const [starCountsState, setStarCountsState] = useState<{ [key: number]: number }>({ 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });

    const { 
        cart, addToCart, updateQuantity, 
        selectedStore, setSelectedStore, 
        savedStores, toggleSaveStore, token 
    } = useAppStore();

    const navigate = useNavigate();
    const location = useLocation();
    const { formatPrice } = useCurrency();
    const categoryRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
    const lastScrollY = useRef<number>(0);

    // Auto-collapse cart pill on scroll
    useEffect(() => {
        if (cart.length === 0) return;
        const handleScroll = () => {
            const y = window.scrollY;
            if (y > lastScrollY.current + 30) {
                setCartCollapsed(true);
            } else if (y < lastScrollY.current - 15) {
                setCartCollapsed(false);
            }
            lastScrollY.current = y;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, [cart.length]);

    // Fetch user points
    useEffect(() => {
        apiClient.get('/auth/users/me/')
            .then(res => setUserPoints(res.data.loyalty_points || 0))
            .catch(() => console.error("Could not fetch user profile"));
    }, []);

    // Gallery keyboard navigation
    useEffect(() => {
        if (!lightboxOpen || !selectedStore?.gallery_images?.length) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setLightboxOpen(false);
            } else if (e.key === 'ArrowRight') {
                setLightboxIndex((prev) => (prev === (selectedStore.gallery_images?.length || 1) - 1 ? 0 : prev + 1));
            } else if (e.key === 'ArrowLeft') {
                setLightboxIndex((prev) => (prev === 0 ? (selectedStore.gallery_images?.length || 1) - 1 : prev - 1));
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [lightboxOpen, selectedStore]);

    // Auto-fetch store if navigated directly via /menu?store=:id
    useEffect(() => {
        const storeParam = searchParams.get('store');
        if (!selectedStore && storeParam) {
            apiClient.get(`/stores/${storeParam}/`)
                .then(res => {
                    if (res.data) {
                        setSelectedStore(res.data);
                    }
                })
                .catch(err => {
                    console.error("Failed to load store:", err);
                    navigate('/stores');
                });
        }
    }, [selectedStore, searchParams, setSelectedStore, navigate]);

    // Fetch products
    useEffect(() => {
        if (!selectedStore) return;

        const fetchStoreData = () => {
            apiClient.get(`/products/?store=${selectedStore.id}`)
                .then(res => {
                    const data = res.data?.results || (Array.isArray(res.data) ? res.data : []);
                    const unique = Array.from(new Map(data.map((item: Product) => [item.id, item])).values()) as Product[];
                    setProducts(unique);
                    setLoading(false);
                })
                .catch(err => {
                    console.error("Failed to load menu: " + err.message);
                    setLoading(false);
                });
        };

        fetchStoreData();
        const interval = setInterval(fetchStoreData, 45000);
        return () => clearInterval(interval);
    }, [selectedStore]);

    useEffect(() => {
        setReviewPage(1);
    }, [selectedStore]);

    // Fetch reviews
    useEffect(() => {
        if (!selectedStore) return;

        const fetchReviews = () => {
            apiClient.get(`/stores/${selectedStore.id}/reviews/?page=${reviewPage}`)
                .then(res => {
                    const data = res.data || {};
                    if (data.results) {
                        setReviews(data.results);
                        setReviewsCount(data.count || 0);
                        setReviewsAvgRating(data.avg_rating !== null && data.avg_rating !== undefined ? data.avg_rating : 'New');
                        setStarCountsState(data.star_counts || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 });
                    } else {
                        const list = Array.isArray(data) ? data : [];
                        setReviews(list);
                        setReviewsCount(list.length);
                        const avg = list.length > 0 ? (list.reduce((sum: number, r: Review) => sum + r.rating, 0) / list.length).toFixed(1) : 'New';
                        setReviewsAvgRating(avg);

                        const counts: { [key: number]: number } = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
                        list.forEach((r: Review) => {
                            const key = Math.min(5, Math.max(1, Math.round(r.rating)));
                            counts[key] = (counts[key] || 0) + 1;
                        });
                        setStarCountsState(counts);
                    }
                })
                .catch(err => console.error("Failed to load reviews", err));
        };

        fetchReviews();
        const interval = setInterval(fetchReviews, 45000);
        return () => clearInterval(interval);
    }, [selectedStore, reviewPage]);

    // Highlight product from search or navigation state
    useEffect(() => {
        if (!loading && products.length > 0 && location.state?.highlightProductId) {
            const product = products.find(p => p.id === location.state.highlightProductId);
            if (product) {
                setPreviewImageProduct(product);
                setPreviewImageIndex(0);

                const cat = product.category_name || 'Uncategorized';
                setActiveCategory(cat);

                setTimeout(() => {
                    if (categoryRefs.current[cat]) {
                        categoryRefs.current[cat]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                }, 100);

                window.history.replaceState({}, document.title);
            }
        }
    }, [loading, products, location.state]);

    if (!selectedStore) {
        return (
            <div className="w-full max-w-6xl mx-auto py-16 px-4 text-center animate-pulse space-y-6">
                <div className="h-64 bg-neutral-200 dark:bg-neutral-800 rounded-3xl max-w-5xl mx-auto" />
                <div className="h-8 w-64 bg-neutral-200 dark:bg-neutral-800 rounded-xl mx-auto" />
                <div className="h-4 w-96 bg-neutral-200 dark:bg-neutral-800 rounded-md mx-auto" />
            </div>
        );
    }

    const isShop = selectedStore?.store_type === 'SHOP';
    const productsArray = Array.isArray(products) ? products : [];
    const cartTotal = (cart || []).reduce((sum, item) => sum + Number(item.product.price) * item.quantity, 0);

    // Filter products
    const filteredProducts = productsArray.filter(p => {
        const matchesSearch = !searchQuery || 
            p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
            (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()));
        const matchesCategory = !activeCategory || (p.category_name || 'Uncategorized') === activeCategory;
        return matchesSearch && matchesCategory;
    });

    // Group filtered products
    const groupedProducts = filteredProducts.reduce((acc: { [key: string]: Product[] }, product) => {
        const catName = product.category_name || 'Uncategorized';
        if (!acc[catName]) acc[catName] = [];
        acc[catName].push(product);
        return acc;
    }, {});

    const categories = [...new Set(productsArray.map(p => p.category_name || 'Uncategorized'))];

    const scrollToCategory = (cat: string) => {
        setActiveCategory(activeCategory === cat ? null : cat);
        if (categoryRefs.current[cat]) {
            categoryRefs.current[cat]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    };

    const isSaved = Array.isArray(savedStores) && savedStores.includes(selectedStore.id);

    return (
        <div className="w-full relative pb-36 md:pb-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* STORE COVER & HERO HEADER */}
            <div className="relative rounded-3xl overflow-hidden mb-8 border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
                {/* Cover Image */}
                <div className="relative h-44 sm:h-60 md:h-72 w-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    {selectedStore.image_url ? (
                        <OptimizedImage
                            src={selectedStore.image_url}
                            alt={selectedStore.name}
                            className="w-full h-full object-cover"
                            wrapperClassName="w-full h-full"
                            placeholderType="store"
                            eager
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-neutral-100 dark:bg-neutral-800">
                            {isShop ? (
                                <ShoppingBag className="w-16 h-16 text-neutral-300 dark:text-neutral-700" />
                            ) : (
                                <ChefHat className="w-16 h-16 text-neutral-300 dark:text-neutral-700" />
                            )}
                        </div>
                    )}
                    {/* Subtle gradient scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />

                    {/* Top Action Floating Controls */}
                    <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
                        <button
                            onClick={() => navigate('/stores')}
                            className="p-2.5 rounded-full bg-white/90 dark:bg-neutral-900/90 text-neutral-900 dark:text-white backdrop-blur-md shadow-md hover:scale-105 transition-all cursor-pointer"
                            title="Back to Stores"
                        >
                            <ArrowLeft size={18} />
                        </button>

                        <div className="flex items-center gap-2">
                            {/* Share button */}
                            <button
                                onClick={() => {
                                    if (navigator.share) {
                                        navigator.share({ title: selectedStore.name, url: window.location.href });
                                    } else {
                                        navigator.clipboard.writeText(window.location.href);
                                        toast.success("Link copied to clipboard!");
                                    }
                                }}
                                className="p-2.5 rounded-full bg-white/90 dark:bg-neutral-900/90 text-neutral-900 dark:text-white backdrop-blur-md shadow-md hover:scale-105 transition-all cursor-pointer"
                                title="Share"
                            >
                                <Share2 size={16} />
                            </button>

                            {/* Favorite Heart button */}
                            <button
                                onClick={() => {
                                    triggerHaptic(hapticPatterns.light);
                                    if (!token) {
                                        toast.error("Please log in to save favorites.");
                                        navigate('/login');
                                        return;
                                    }
                                    toggleSaveStore(selectedStore.id);
                                    if (isSaved) {
                                        toast.success(`Removed ${selectedStore.name} from favorites`);
                                    } else {
                                        toast.success(`Saved ${selectedStore.name} to favorites`);
                                    }
                                }}
                                className="p-2.5 rounded-full bg-white/90 dark:bg-neutral-900/90 text-neutral-900 dark:text-white backdrop-blur-md shadow-md hover:scale-105 transition-all cursor-pointer"
                                title={isSaved ? "Remove from Favorites" : "Save to Favorites"}
                            >
                                <Heart size={18} className={isSaved ? 'fill-rose-500 text-rose-500' : 'text-neutral-700 dark:text-neutral-300'} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Store Meta Card */}
                <div className="p-6 sm:p-8">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                        <div className="space-y-3 flex-1 min-w-0">
                            {/* Badges row - sleek single line on mobile */}
                            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 whitespace-nowrap text-xs">
                                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 border shrink-0 ${
                                    selectedStore.is_open 
                                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' 
                                        : 'bg-neutral-200 dark:bg-neutral-800 border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400'
                                }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${selectedStore.is_open ? 'bg-emerald-500 animate-pulse' : 'bg-neutral-400'}`} />
                                    {selectedStore.is_open ? 'Open Now' : 'Closed'}
                                </span>

                                <span className="px-2.5 py-1 rounded-full text-[10px] font-semibold text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 shrink-0">
                                    <Clock size={11} className="text-neutral-500" />
                                    {selectedStore.working_hours || '08:00 AM - 10:00 PM'}
                                </span>

                                {selectedStore.avg_rating && selectedStore.avg_rating !== 'New' && (
                                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold text-neutral-900 dark:text-white bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 flex items-center gap-1 shrink-0">
                                        <Star size={11} className="text-neutral-900 dark:text-white fill-neutral-900 dark:fill-white" />
                                        {selectedStore.avg_rating}
                                        {selectedStore.review_count ? ` (${selectedStore.review_count})` : ''}
                                    </span>
                                )}

                                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 shrink-0">
                                    {isShop ? 'Retail Shop' : 'Restaurant'}
                                </span>
                            </div>

                            {/* Store Name - HIGH CONTRAST */}
                            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-neutral-900 dark:text-white tracking-tight">
                                {selectedStore.name}
                            </h1>

                            {/* Google Maps Navigate to Spot Action */}
                            {selectedStore.location && (
                                <div>
                                    <a 
                                        href={
                                            selectedStore.latitude && selectedStore.longitude
                                                ? `https://www.google.com/maps/dir/?api=1&destination=${selectedStore.latitude},${selectedStore.longitude}`
                                                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedStore.name + ' ' + selectedStore.location + ' Dar es Salaam')}`
                                        }
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-bold transition-all cursor-pointer shadow-2xs group"
                                    >
                                        <Navigation size={13} className="text-emerald-500 group-hover:rotate-45 transition-transform" />
                                        <span>Navigate to Spot (Google Maps)</span>
                                    </a>
                                </div>
                            )}

                            {/* Address and quick contacts */}
                            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400">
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
                                        <span>Email</span>
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* Right: Points Badge (Desktop) */}
                        <div className="hidden sm:flex flex-col items-center justify-center p-3 rounded-2xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 min-w-[90px]">
                            <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500 dark:text-neutral-400">Reward Points</span>
                            <span className="text-xl font-black text-neutral-900 dark:text-white mt-0.5">{userPoints}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* TAB SWITCHER */}
            <div className="flex border-b border-neutral-200 dark:border-neutral-800 mb-6 overflow-x-auto no-scrollbar gap-1">
                {[
                    { id: 'menu', label: isShop ? 'Products' : 'Menu', count: products.length },
                    { id: 'reviews', label: 'Reviews', count: reviewsCount },
                    { id: 'info', label: 'Info & Gallery', count: selectedStore.gallery_images?.length || 0 }
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => {
                            triggerHaptic(hapticPatterns.light);
                            setActiveTab(tab.id);
                        }}
                        className={`px-5 py-3 text-sm font-bold border-b-2 transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                            activeTab === tab.id
                                ? 'border-neutral-900 text-neutral-900 dark:border-white dark:text-white font-black'
                                : 'border-transparent text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                        }`}
                    >
                        <span>{tab.label}</span>
                        {tab.count > 0 && (
                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                                activeTab === tab.id
                                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                                    : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                            }`}>
                                {tab.count}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* TAB CONTENT: MENU */}
            {activeTab === 'menu' && (
                <>
                    {/* Category Quick Navigation Bar with Inline Search before 'All' */}
                    {categories.length > 1 && (
                        <div className="py-2.5 mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar">
                            {/* Inline Expandable Search Button / Input (Placed BEFORE 'All') */}
                            <div className="shrink-0 flex items-center">
                                {isCategorySearchOpen ? (
                                    <div className="flex items-center gap-1.5 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-full px-3 py-1.5 text-xs shadow-xs">
                                        <Search size={13} className="text-neutral-400" />
                                        <input
                                            type="text"
                                            autoFocus
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Search items..."
                                            className="bg-transparent text-xs text-neutral-900 dark:text-white outline-none w-28 sm:w-44"
                                        />
                                        {searchQuery && (
                                            <button 
                                                onClick={() => setSearchQuery('')} 
                                                className="text-neutral-400 hover:text-white cursor-pointer"
                                                title="Clear search"
                                            >
                                                <X size={12} />
                                            </button>
                                        )}
                                        <button 
                                            onClick={() => { setIsCategorySearchOpen(false); setSearchQuery(''); }}
                                            className="p-0.5 rounded-full text-neutral-400 hover:text-white cursor-pointer ml-1"
                                            title="Close search"
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => setIsCategorySearchOpen(true)}
                                        className="p-2 rounded-full bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 transition-all cursor-pointer shadow-2xs"
                                        title="Search store items"
                                    >
                                        <Search size={14} />
                                    </button>
                                )}
                            </div>

                            {/* 'All' Category Pill */}
                            <button
                                onClick={() => setActiveCategory(null)}
                                className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                    !activeCategory
                                        ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-sm'
                                        : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 hover:text-neutral-900 dark:hover:text-white'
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
                                        onClick={() => scrollToCategory(cat)}
                                        className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                                            activeCategory === cat
                                                ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-sm'
                                                : 'bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800 hover:text-neutral-900 dark:hover:text-white'
                                        }`}
                                    >
                                        {cat} ({count})
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {/* Product Grid */}
                    {loading ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                                <div key={i} className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl overflow-hidden flex flex-col h-[320px] animate-pulse">
                                    <div className="w-full aspect-[4/3] bg-neutral-200 dark:bg-neutral-800" />
                                    <div className="p-5 flex-grow space-y-3">
                                        <div className="h-5 w-3/4 bg-neutral-200 dark:bg-neutral-800 rounded" />
                                        <div className="h-3.5 w-1/2 bg-neutral-200 dark:bg-neutral-800 rounded" />
                                        <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex justify-between">
                                            <div className="h-4 w-16 bg-neutral-200 dark:bg-neutral-800 rounded" />
                                            <div className="h-7 w-12 bg-neutral-200 dark:bg-neutral-800 rounded-xl" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div className="py-16 text-center text-neutral-500 dark:text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-3xl p-8 bg-white/50 dark:bg-neutral-900/50">
                            <UtensilsCrossed className="mx-auto h-12 w-12 mb-3 opacity-40 text-neutral-400" />
                            <p className="font-semibold text-sm">
                                {searchQuery ? `No items found matching "${searchQuery}"` : 'No items currently available in this store.'}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-12">
                            {Object.entries(groupedProducts).map(([category, items]) => (
                                <div key={category} ref={el => { categoryRefs.current[category] = el; }}>
                                    {/* Clean Category Heading (No vertical bar, no divider line) */}
                                    <div className="flex items-center gap-2 mb-4">
                                        <h2 className="text-xl font-black text-neutral-900 dark:text-white tracking-tight">
                                            {category}
                                        </h2>
                                        <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                                            ({items.length})
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                        {items.map(p => {
                                            const cartArray = Array.isArray(cart) ? cart : [];
                                            const cartItem = cartArray.find(i => i.product.id === p.id);
                                            const isAvailable = p.computed_is_available !== undefined ? p.computed_is_available : p.is_active;

                                            return (
                                                <motion.div
                                                    whileHover={{ y: -4 }}
                                                    key={p.id}
                                                    className={`bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl overflow-hidden hover:border-neutral-400 dark:hover:border-neutral-600 hover:shadow-lg transition-all flex flex-col group relative ${
                                                        !isAvailable ? 'opacity-60 grayscale-[40%]' : ''
                                                    }`}
                                                >
                                                    {/* Product Image */}
                                                    <div 
                                                        className="relative w-full aspect-[4/3] bg-neutral-100 dark:bg-neutral-800 border-b border-neutral-200/60 dark:border-neutral-800 overflow-hidden cursor-pointer"
                                                        onClick={() => { setPreviewImageIndex(0); setPreviewImageProduct(p); }}
                                                    >
                                                        {p.image_url ? (
                                                            <OptimizedImage 
                                                                src={p.image_url} 
                                                                alt={p.name} 
                                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                                                                wrapperClassName="w-full h-full" 
                                                                placeholderType="product" 
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center">
                                                                <UtensilsCrossed size={36} className="text-neutral-300 dark:text-neutral-700" />
                                                            </div>
                                                        )}

                                                        {!isAvailable && (
                                                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-10 backdrop-blur-xs">
                                                                <span className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold px-3 py-1 rounded-full text-xs shadow-md">
                                                                    Out of Stock
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Product Info */}
                                                    <div className="p-5 flex flex-col flex-grow text-left">
                                                        <h3 className="text-base font-bold text-neutral-900 dark:text-white group-hover:text-neutral-600 dark:group-hover:text-neutral-300 transition-colors line-clamp-1">
                                                            {p.name}
                                                        </h3>

                                                        {p.requires_inventory && p.stock_quantity !== null && (
                                                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full w-fit mt-1.5">
                                                                {p.stock_quantity} left in stock
                                                            </span>
                                                        )}

                                                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-2 line-clamp-2 leading-relaxed flex-grow">
                                                            {p.description || 'Freshly prepared and made with premium ingredients.'}
                                                        </p>

                                                        <div className="flex items-center justify-between mt-4 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                                                            <span className="text-base font-black text-neutral-900 dark:text-white tracking-tight">
                                                                {formatPrice(p.price)}
                                                            </span>

                                                            {!isAvailable ? (
                                                                <span className="text-xs font-bold text-rose-500 dark:text-rose-400">
                                                                    Unavailable
                                                                </span>
                                                            ) : cartItem ? (
                                                                <div className="flex items-center gap-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-xl p-1 border border-neutral-200 dark:border-neutral-700">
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
                                                                        addToCart(p, 1);
                                                                        toast.success(`Added ${p.name}`, { position: 'bottom-center', duration: 1500 });
                                                                    }}
                                                                    className="bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 rounded-xl p-2 transition-all cursor-pointer shadow-xs hover:scale-105 active:scale-95"
                                                                    title="Add to Cart"
                                                                >
                                                                    <Plus size={16} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}

            {/* TAB CONTENT: REVIEWS */}
            {activeTab === 'reviews' && (() => {
                const totalReviews = reviewsCount;
                const avgRating = reviewsAvgRating;
                const starCounts = starCountsState;

                const REVIEWS_PER_PAGE = 5;
                const totalPages = Math.ceil(totalReviews / REVIEWS_PER_PAGE);
                const currentPage = Math.min(reviewPage, Math.max(1, totalPages));
                const paginatedReviews = reviews;

                return (
                    <div className="space-y-8 max-w-4xl mx-auto">
                        {/* Summary Rating Card */}
                        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row gap-8 items-center shadow-xs">
                            <div className="flex flex-col items-center justify-center md:border-r border-neutral-200 dark:border-neutral-800 md:pr-8 text-center min-w-[140px]">
                                <span className="text-4xl sm:text-5xl font-black text-neutral-900 dark:text-white tracking-tight">
                                    {avgRating}
                                </span>
                                <div className="flex gap-1 my-2">
                                    {[1, 2, 3, 4, 5].map(i => {
                                        const ratingNum = typeof avgRating === 'number' ? avgRating : parseFloat(String(avgRating)) || 0;
                                        return (
                                            <Star 
                                                key={i} 
                                                size={16} 
                                                className={i <= Math.round(ratingNum) ? 'text-neutral-900 dark:text-white fill-neutral-900 dark:fill-white' : 'text-neutral-300 dark:text-neutral-700'} 
                                            />
                                        );
                                    })}
                                </div>
                                <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                                    Based on {totalReviews} reviews
                                </span>
                            </div>

                            {/* Breakdown bars */}
                            <div className="flex-1 w-full space-y-2">
                                {[5, 4, 3, 2, 1].map(stars => {
                                    const count = starCounts[stars] || 0;
                                    const pct = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
                                    return (
                                        <div key={stars} className="flex items-center gap-3 text-xs">
                                            <span className="w-8 font-bold text-neutral-700 dark:text-neutral-300 flex items-center gap-0.5">
                                                {stars} <Star size={10} className="fill-current" />
                                            </span>
                                            <div className="flex-1 h-2 bg-neutral-100 dark:bg-neutral-800 rounded-full overflow-hidden">
                                                <div 
                                                    className="h-full bg-neutral-900 dark:bg-white rounded-full transition-all duration-500" 
                                                    style={{ width: `${pct}%` }} 
                                                />
                                            </div>
                                            <span className="w-8 text-right font-mono text-neutral-500 dark:text-neutral-400">
                                                {count}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Reviews List */}
                        {paginatedReviews.length === 0 ? (
                            <div className="text-center py-12 text-neutral-500 dark:text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-3xl p-8 bg-white/50 dark:bg-neutral-900/50">
                                <p className="font-semibold text-sm">No reviews yet for this store.</p>
                                <p className="text-xs text-neutral-400 mt-1">Order and be the first customer to leave feedback!</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {paginatedReviews.map((r, idx) => (
                                    <div 
                                        key={idx} 
                                        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col gap-3 text-left"
                                    >
                                        <div className="flex justify-between items-start">
                                            <div className="flex items-center gap-3">
                                                {r.customer_profile_picture ? (
                                                    <OptimizedImage 
                                                        src={r.customer_profile_picture} 
                                                        alt={r.customer_name || 'Customer'} 
                                                        className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-700" 
                                                        wrapperClassName="w-10 h-10 rounded-full"
                                                        placeholderType="avatar"
                                                        eager
                                                    />
                                                ) : (
                                                    <div className="w-10 h-10 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold flex items-center justify-center text-sm">
                                                        {(r.customer_name || r.customer_username || 'C')[0].toUpperCase()}
                                                    </div>
                                                )}
                                                <div>
                                                    <h4 className="text-sm font-bold text-neutral-900 dark:text-white">
                                                        {r.customer_name || r.customer_username || 'Customer'}
                                                    </h4>
                                                    <div className="flex gap-0.5 mt-0.5">
                                                        {[...Array(5)].map((_, i) => (
                                                            <Star 
                                                                key={i} 
                                                                size={11} 
                                                                className={i < r.rating ? 'text-neutral-900 dark:text-white fill-neutral-900 dark:fill-white' : 'text-neutral-300 dark:text-neutral-700'} 
                                                            />
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            <span className="text-[10px] text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-2.5 py-1 rounded-full font-mono">
                                                {new Date(r.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                            </span>
                                        </div>

                                        <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed italic">
                                            "{r.comment || 'Great experience and delicious food!'}"
                                        </p>

                                        {r.items_reviewed && r.items_reviewed.length > 0 && (
                                            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex flex-wrap gap-1.5 items-center">
                                                <span className="text-[10px] font-bold uppercase text-neutral-500 dark:text-neutral-400 tracking-wider mr-1">
                                                    Ordered:
                                                </span>
                                                {r.items_reviewed.map((item, itemIdx) => (
                                                    <span 
                                                        key={itemIdx} 
                                                        className="text-[10px] font-semibold text-neutral-800 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-2 py-0.5 rounded-full"
                                                    >
                                                        {item}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}

                                {totalPages > 1 && (
                                    <div className="flex items-center justify-center gap-3 mt-6 pt-4 border-t border-neutral-200 dark:border-neutral-800">
                                        <button
                                            disabled={currentPage === 1}
                                            onClick={() => {
                                                triggerHaptic(hapticPatterns.light);
                                                setReviewPage(prev => Math.max(1, prev - 1));
                                            }}
                                            className="p-2 bg-neutral-100 dark:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                                            title="Previous Page"
                                        >
                                            <ChevronLeft size={16} />
                                        </button>

                                        <div className="flex items-center gap-1.5 px-3 py-1 bg-neutral-100 dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700">
                                            <span className="text-xs font-mono font-bold text-neutral-900 dark:text-white">{currentPage}</span>
                                            <span className="text-xs font-mono text-neutral-400">/</span>
                                            <span className="text-xs font-mono text-neutral-500 dark:text-neutral-400">{totalPages}</span>
                                        </div>

                                        <button
                                            disabled={currentPage === totalPages}
                                            onClick={() => {
                                                triggerHaptic(hapticPatterns.light);
                                                setReviewPage(prev => Math.min(totalPages, prev + 1));
                                            }}
                                            className="p-2 bg-neutral-100 dark:bg-neutral-800 disabled:opacity-30 disabled:pointer-events-none rounded-xl text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                                            title="Next Page"
                                        >
                                            <ChevronRight size={16} />
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })()}

            {/* TAB CONTENT: INFO & GALLERY */}
            {activeTab === 'info' && (
                <div className="space-y-8 text-left max-w-5xl mx-auto">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xs">
                            <h3 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                                Store Information
                            </h3>
                            <div className="space-y-3 text-sm">
                                <div className="flex justify-between items-center py-1">
                                    <span className="text-neutral-500 dark:text-neutral-400 font-medium">Type</span>
                                    <span className="font-bold text-neutral-900 dark:text-white">{isShop ? 'Retail / Shop' : 'Restaurant / Kitchen'}</span>
                                </div>
                                <div className="flex justify-between items-center py-1 border-t border-neutral-100 dark:border-neutral-800">
                                    <span className="text-neutral-500 dark:text-neutral-400 font-medium">Hours</span>
                                    <span className="font-bold text-neutral-900 dark:text-white">{selectedStore.working_hours || '08:00 AM - 10:00 PM'}</span>
                                </div>
                                <div className="flex justify-between items-center py-1 border-t border-neutral-100 dark:border-neutral-800">
                                    <span className="text-neutral-500 dark:text-neutral-400 font-medium">Status</span>
                                    <span className={`font-bold ${selectedStore.is_open ? 'text-emerald-600 dark:text-emerald-400' : 'text-neutral-500'}`}>
                                        {selectedStore.is_open ? 'Open Now' : 'Closed'}
                                    </span>
                                </div>
                                {selectedStore.contact_phone && (
                                    <div className="flex justify-between items-center py-1 border-t border-neutral-100 dark:border-neutral-800">
                                        <span className="text-neutral-500 dark:text-neutral-400 font-medium">Phone</span>
                                        <a href={`tel:${selectedStore.contact_phone}`} className="font-bold text-neutral-900 dark:text-white hover:underline">
                                            {selectedStore.contact_phone}
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xs">
                            <h3 className="text-base font-bold text-neutral-900 dark:text-white flex items-center gap-2 pb-3 border-b border-neutral-200 dark:border-neutral-800">
                                Location & Directions
                            </h3>
                            <div className="space-y-3 text-sm">
                                <p className="text-neutral-700 dark:text-neutral-300">
                                    {selectedStore.location || 'Local address available upon ordering.'}
                                </p>
                                {selectedStore.directions && (
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 p-3 rounded-2xl">
                                        Note: {selectedStore.directions}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Gallery section */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-neutral-200 dark:border-neutral-800">
                            <h3 className="text-lg font-black text-neutral-900 dark:text-white tracking-tight">
                                Store Gallery
                            </h3>
                            <span className="text-xs text-neutral-500 dark:text-neutral-400 font-mono">
                                {selectedStore.gallery_images?.length || 0} Photos
                            </span>
                        </div>

                        {(!selectedStore.gallery_images || selectedStore.gallery_images.length === 0) ? (
                            <div className="text-center py-12 text-neutral-500 dark:text-neutral-400 border border-dashed border-neutral-300 dark:border-neutral-700 rounded-3xl p-8 bg-white/50 dark:bg-neutral-900/50">
                                <p className="text-sm font-semibold">No gallery photos uploaded yet.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                                {selectedStore.gallery_images.map((img, idx) => (
                                    <button
                                        key={img.id || idx}
                                        onClick={() => {
                                            triggerHaptic(hapticPatterns.medium);
                                            setLightboxIndex(idx);
                                            setLightboxOpen(true);
                                        }}
                                        className="w-full aspect-[4/3] rounded-2xl overflow-hidden border border-neutral-200 dark:border-neutral-800 hover:scale-[1.02] transition-all cursor-pointer shadow-xs group relative"
                                    >
                                        <OptimizedImage
                                            src={img.image_url || img.image || ''}
                                            alt={img.caption || 'Store image'}
                                            className="w-full h-full object-cover"
                                            wrapperClassName="w-full h-full"
                                            placeholderType="store"
                                        />
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* MOBILE FLOATING CART BAR */}
            {cart && cart.length > 0 && (
                <div className={`fixed lg:hidden z-40 transition-all duration-300 ease-out ${
                    cartCollapsed
                        ? 'bottom-24 right-4 left-auto'
                        : 'bottom-20 left-4 right-4'
                }`}>
                    {cartCollapsed ? (
                        <button
                            onClick={() => setCartCollapsed(false)}
                            className="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold w-14 h-14 rounded-full flex items-center justify-center shadow-2xl relative cursor-pointer"
                        >
                            <ShoppingCart size={20} />
                            <span className="absolute -top-1 -right-1 bg-white text-neutral-900 dark:bg-neutral-900 dark:text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-neutral-900 dark:border-white shadow-sm">
                                {cart.reduce((s, i) => s + i.quantity, 0)}
                            </span>
                        </button>
                    ) : (
                        <button
                            onClick={() => navigate('/cart')}
                            className="w-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold py-4 px-6 rounded-2xl flex items-center justify-between shadow-2xl cursor-pointer hover:opacity-95 transition-opacity"
                        >
                            <div className="flex items-center gap-3">
                                <div className="p-1.5 rounded-lg bg-white/20 dark:bg-black/10">
                                    <ShoppingCart size={18} />
                                </div>
                                <span className="text-sm">{cart.reduce((s, i) => s + i.quantity, 0)} items</span>
                            </div>
                            <span className="text-base font-black">{formatPrice(cartTotal)} →</span>
                        </button>
                    )}
                </div>
            )}            {/* FULLSCREEN CUSTOMIZABLE PRODUCT DETAIL MODAL */}
            <AnimatePresence>
                {previewImageProduct && (
                    <ProductDetailsModal
                        product={previewImageProduct}
                        store={selectedStore}
                        onClose={() => setPreviewImageProduct(null)}
                        formatPrice={formatPrice}
                    />
                )}
            </AnimatePresence>

            {/* LIGHTBOX FOR STORE GALLERY */}
            <AnimatePresence>
                {lightboxOpen && selectedStore?.gallery_images && selectedStore.gallery_images.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setLightboxOpen(false)}
                        className="fixed inset-0 z-50 flex flex-col justify-between bg-black/90 backdrop-blur-md select-none p-4"
                    >
                        <div className="flex items-center justify-between w-full max-w-4xl mx-auto pt-2" onClick={e => e.stopPropagation()}>
                            <span className="text-white text-xs font-mono font-bold">
                                {lightboxIndex + 1} / {selectedStore.gallery_images.length}
                            </span>
                            <button
                                onClick={() => setLightboxOpen(false)}
                                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="flex items-center justify-between w-full max-w-5xl mx-auto my-auto" onClick={e => e.stopPropagation()}>
                            <button
                                onClick={() => {
                                    triggerHaptic(hapticPatterns.light);
                                    setLightboxIndex((prev) => (prev === 0 ? (selectedStore.gallery_images?.length || 1) - 1 : prev - 1));
                                }}
                                className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer mr-2"
                            >
                                <ChevronLeft size={24} />
                            </button>

                            <div className="max-w-3xl max-h-[70vh] flex items-center justify-center overflow-hidden rounded-2xl">
                                <OptimizedImage
                                    src={selectedStore.gallery_images[lightboxIndex].image_url || selectedStore.gallery_images[lightboxIndex].image || ''}
                                    alt={selectedStore.gallery_images[lightboxIndex].caption || 'Store image'}
                                    className="max-w-full max-h-[70vh] object-contain rounded-2xl"
                                    wrapperClassName="w-full h-full flex items-center justify-center"
                                    placeholderType="store"
                                    eager
                                />
                            </div>

                            <button
                                onClick={() => {
                                    triggerHaptic(hapticPatterns.light);
                                    setLightboxIndex((prev) => (prev === (selectedStore.gallery_images?.length || 1) - 1 ? 0 : prev + 1));
                                }}
                                className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer ml-2"
                            >
                                <ChevronRight size={24} />
                            </button>
                        </div>

                        <div className="w-full text-center pb-4" onClick={e => e.stopPropagation()}>
                            {selectedStore.gallery_images[lightboxIndex].caption && (
                                <p className="text-white text-sm font-medium">
                                    {selectedStore.gallery_images[lightboxIndex].caption}
                                </p>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
