import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ShoppingBag, ArrowRight, ArrowLeft, Calendar, Clock, AlertCircle,
    CheckCircle2, Phone, RotateCcw, Star, ChevronRight, HelpCircle,
    Bike, ChefHat, Check, Utensils, Receipt, Sparkles, Navigation
} from 'lucide-react';
import { useCurrency } from '../utils/useCurrency';
import toast from 'react-hot-toast';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import InfiniteScrollTrigger from '../components/InfiniteScrollTrigger';
import { useAppStore } from '../store/useStore';
import { Order, Reservation } from '../types';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';

export default function CustomerOrders() {
    const [selectedTab, setSelectedTab] = useState<'ACTIVE' | 'PAST' | 'RESERVATIONS'>('ACTIVE');
    const [ratingModalOrder, setRatingModalOrder] = useState<Order | null>(null);
    const [ratingScore, setRatingScore] = useState<number>(5);
    const [ratingComment, setRatingComment] = useState<string>('');

    const navigate = useNavigate();
    const { formatPrice } = useCurrency();
    const { addToCart } = useAppStore();

    // Use infinite scroll hooks
    const {
        items: orders,
        loadMore: loadMoreOrders,
        hasMore: hasMoreOrders,
        isLoading: ordersLoadingInit,
        isLoadingMore: ordersLoadingMore,
    } = useInfiniteScroll('/orders/');

    const {
        items: reservations,
        loadMore: loadMoreReservations,
        hasMore: hasMoreReservations,
        isLoading: reservationsLoadingInit,
        isLoadingMore: reservationsLoadingMore,
        refresh: refreshReservations
    } = useInfiniteScroll('/reservations/');

    // Separate orders into active vs past
    const activeOrders = useMemo(() => {
        return orders.filter(o => {
            const status = o.status?.toUpperCase();
            return status === 'PENDING' || status === 'CONFIRMED' || status === 'PREPARING' || status === 'IN_DELIVERY' || status === 'READY';
        });
    }, [orders]);

    const pastOrders = useMemo(() => {
        return orders.filter(o => {
            const status = o.status?.toUpperCase();
            return status === 'COMPLETED' || status === 'DELIVERED' || status === 'CANCELLED' || status === 'REJECTED';
        });
    }, [orders]);

    // Count this month
    const thisMonthOrdersCount = useMemo(() => {
        const now = new Date();
        return orders.filter(o => {
            if (!o.created_at) return false;
            const d = new Date(o.created_at);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        }).length;
    }, [orders]);

    const handleReorder = (order: Order, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (!order.items || order.items.length === 0) {
            toast.error("No items available to reorder");
            return;
        }
        triggerHaptic(hapticPatterns.medium);
        order.items.forEach(item => {
            if (item.product) {
                addToCart(item.product, item.quantity);
            }
        });
        toast.success("Items added to cart!");
        navigate('/cart');
    };

    const handleOpenRating = (order: Order, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        triggerHaptic(hapticPatterns.light);
        setRatingModalOrder(order);
        setRatingScore(5);
        setRatingComment('');
    };

    const handleSubmitRating = async () => {
        if (!ratingModalOrder) return;
        if (!ratingComment.trim()) {
            toast.error("Please add a comment to your review.");
            return;
        }
        const toastId = toast.loading("Submitting your review...");
        try {
            await apiClient.post('/reviews/', {
                store: ratingModalOrder.store,
                order: ratingModalOrder.id,
                rating: ratingScore,
                comment: ratingComment.trim()
            });
            triggerHaptic(hapticPatterns.success);
            toast.success(`Thank you for reviewing ${ratingModalOrder.store_name || "your order"}!`, { id: toastId });
            setRatingModalOrder(null);
            setRatingComment("");
        } catch (err: any) {
            const errorMsg = err.response?.data?.detail || err.response?.data?.comment || "Failed to submit review";
            toast.error(typeof errorMsg === "string" ? errorMsg : "Failed to submit review", { id: toastId });
        }
    };

    const handleCancelReservation = (id: number) => {
        if (!window.confirm("Are you sure you want to cancel this reservation?")) return;
        const tid = toast.loading("Cancelling reservation...");
        apiClient.post(`/reservations/${id}/cancel/`)
            .then(() => {
                toast.success("Reservation cancelled successfully.", { id: tid });
                refreshReservations();
            })
            .catch(err => {
                const msg = err.response?.data?.error || err.response?.data?.detail || "Could not cancel reservation.";
                toast.error(msg, { id: tid });
            });
    };

    // Calculate progress step (0 to 3) for the 4-step stepper
    const getProgressStep = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'PENDING':
                return 0; // Confirmed / Received
            case 'CONFIRMED':
            case 'PREPARING':
                return 1; // Kitchen preparing
            case 'READY':
            case 'IN_DELIVERY':
                return 2; // Rider on the way
            case 'COMPLETED':
            case 'DELIVERED':
                return 3; // Delivered
            default:
                return 1;
        }
    };

    const getStatusLabel = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'PENDING':
                return 'Order Received';
            case 'CONFIRMED':
            case 'PREPARING':
                return 'Preparing in Kitchen';
            case 'READY':
                return 'Ready for Pickup';
            case 'IN_DELIVERY':
                return 'Rider on the Way';
            case 'COMPLETED':
            case 'DELIVERED':
                return 'Delivered';
            case 'CANCELLED':
            case 'REJECTED':
                return 'Cancelled';
            default:
                return status || 'Active';
        }
    };

    return (
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-neutral-900 dark:text-neutral-100">
            {/* Header with Navigation and Summary */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-2.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer shadow-xs"
                        title="Back"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white tracking-tight">
                            Orders
                        </h1>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 flex items-center gap-2">
                            <span>{activeOrders.length} active</span>
                            <span>•</span>
                            <span>{thisMonthOrdersCount} this month</span>
                        </p>
                    </div>
                </div>

                {/* 3-Tab Segmented Switcher (Active, Past, Reservations) */}
                <div className="flex bg-neutral-100 dark:bg-neutral-800/80 p-1 rounded-full border border-neutral-200 dark:border-neutral-700/60 self-start sm:self-auto shadow-inner">
                    <button
                        onClick={() => {
                            triggerHaptic(hapticPatterns.light);
                            setSelectedTab('ACTIVE');
                        }}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                            selectedTab === 'ACTIVE'
                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                    >
                        <span>Active</span>
                        {activeOrders.length > 0 && (
                            <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        )}
                    </button>

                    <button
                        onClick={() => {
                            triggerHaptic(hapticPatterns.light);
                            setSelectedTab('PAST');
                        }}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                            selectedTab === 'PAST'
                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                    >
                        Past ({pastOrders.length})
                    </button>

                    <button
                        onClick={() => {
                            triggerHaptic(hapticPatterns.light);
                            setSelectedTab('RESERVATIONS');
                        }}
                        className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                            selectedTab === 'RESERVATIONS'
                                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 shadow-xs'
                                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                        }`}
                    >
                        Reservations ({reservations.length})
                    </button>
                </div>
            </div>

            {/* TAB CONTENT */}
            {selectedTab === 'ACTIVE' && (
                <div className="space-y-6">
                    {activeOrders.length === 0 ? (
                        <div className="text-center py-16 px-4 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-4 shadow-xs">
                            <div className="w-14 h-14 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
                                <ShoppingBag size={24} />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                                    No active orders right now
                                </h3>
                                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 max-w-sm mx-auto">
                                    When you place an order, live tracking, preparation milestones, and rider status will show here.
                                </p>
                            </div>
                            <button
                                onClick={() => navigate('/')}
                                className="px-5 py-2.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer shadow-md"
                            >
                                Explore Menus & Dishes
                            </button>
                        </div>
                    ) : (
                        activeOrders.map(order => {
                            const step = getProgressStep(order.status);
                            const itemsText = order.items?.map(i => `${i.quantity}x ${i.product_name || i.product?.name}`).join(', ') || 'Custom order';

                            return (
                                <div
                                    key={order.id}
                                    className="bg-neutral-950 text-white rounded-3xl p-5 sm:p-6 border border-neutral-800 shadow-xl space-y-5 relative overflow-hidden"
                                >
                                    {/* Top Row: Status pill & Order ID */}
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                                            <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                                                {getStatusLabel(order.status)}
                                            </span>
                                        </div>
                                        <span className="text-xs font-mono font-bold text-neutral-400">
                                            Order #{order.id}
                                        </span>
                                    </div>

                                    {/* Store Info & ETA */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
                                        <div className="flex items-center gap-3.5">
                                            <div className="w-12 h-12 rounded-2xl bg-neutral-800 flex items-center justify-center text-[#EB4D2D] font-black text-base shrink-0 overflow-hidden border border-neutral-700">
                                                {order.store?.logo ? (
                                                    <img src={order.store.logo} alt="" className="w-full h-full object-cover" />
                                                ) : (
                                                    <Utensils size={20} />
                                                )}
                                            </div>
                                            <div>
                                                <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                                                    {order.store_name || order.store?.name || 'Restaurant'}
                                                </h3>
                                                <p className="text-xs text-neutral-400 line-clamp-1 max-w-md">
                                                    {itemsText}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="text-left sm:text-right">
                                            <div className="text-xs text-neutral-400">Estimated Delivery</div>
                                            <div className="text-base sm:text-lg font-black text-emerald-400 flex items-center sm:justify-end gap-1.5 mt-0.5">
                                                <Clock size={15} />
                                                <span>25 - 35 mins</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 4-Step Interactive Progress Stepper */}
                                    <div className="pt-2 pb-1">
                                        <div className="relative">
                                            {/* Progress connecting bar */}
                                            <div className="absolute top-3.5 left-6 right-6 h-0.5 bg-neutral-800 -z-0" />
                                            <div
                                                className="absolute top-3.5 left-6 h-0.5 bg-emerald-500 transition-all duration-700 -z-0"
                                                style={{ width: `${(step / 3) * 100}%` }}
                                            />

                                            {/* Step nodes */}
                                            <div className="grid grid-cols-4 relative z-10 text-center">
                                                {/* Step 1: Confirmed */}
                                                <div className="flex flex-col items-center">
                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                                                        step >= 0 ? 'bg-emerald-500 text-neutral-950 font-bold shadow-md' : 'bg-neutral-800 text-neutral-500'
                                                    }`}>
                                                        <Check size={14} />
                                                    </div>
                                                    <span className={`text-[10px] sm:text-xs mt-2 font-bold ${
                                                        step >= 0 ? 'text-white' : 'text-neutral-500'
                                                    }`}>
                                                        Confirmed
                                                    </span>
                                                </div>

                                                {/* Step 2: Kitchen */}
                                                <div className="flex flex-col items-center">
                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                                                        step >= 1 ? 'bg-emerald-500 text-neutral-950 font-bold shadow-md' : 'bg-neutral-800 text-neutral-500'
                                                    }`}>
                                                        {step > 1 ? <Check size={14} /> : <ChefHat size={14} />}
                                                    </div>
                                                    <span className={`text-[10px] sm:text-xs mt-2 font-bold ${
                                                        step >= 1 ? 'text-white' : 'text-neutral-500'
                                                    }`}>
                                                        Kitchen
                                                    </span>
                                                </div>

                                                {/* Step 3: Rider */}
                                                <div className="flex flex-col items-center">
                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                                                        step >= 2 ? 'bg-emerald-500 text-neutral-950 font-bold shadow-md' : 'bg-neutral-800 text-neutral-500'
                                                    }`}>
                                                        {step > 2 ? <Check size={14} /> : <Bike size={14} />}
                                                    </div>
                                                    <span className={`text-[10px] sm:text-xs mt-2 font-bold ${
                                                        step >= 2 ? 'text-white' : 'text-neutral-500'
                                                    }`}>
                                                        Rider
                                                    </span>
                                                </div>

                                                {/* Step 4: Delivered */}
                                                <div className="flex flex-col items-center">
                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                                                        step >= 3 ? 'bg-emerald-500 text-neutral-950 font-bold shadow-md' : 'bg-neutral-800 text-neutral-500'
                                                    }`}>
                                                        <CheckCircle2 size={14} />
                                                    </div>
                                                    <span className={`text-[10px] sm:text-xs mt-2 font-bold ${
                                                        step >= 3 ? 'text-white' : 'text-neutral-500'
                                                    }`}>
                                                        Delivered
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons: Track & Call */}
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-800/80">
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => navigate(`/order/track/${order.id}`)}
                                                className="px-5 py-2.5 rounded-full bg-white text-neutral-950 font-black text-xs hover:bg-neutral-200 transition-colors flex items-center gap-2 shadow-sm cursor-pointer"
                                            >
                                                <Navigation size={14} />
                                                <span>Track Order</span>
                                            </button>

                                            <a
                                                href={`tel:${order.store?.phone || '+255700000000'}`}
                                                className="px-4 py-2.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-neutral-300 font-bold text-xs border border-neutral-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                                            >
                                                <Phone size={13} />
                                                <span>Call Store</span>
                                            </a>
                                        </div>

                                        <Link
                                            to="/faq"
                                            className="text-xs text-neutral-400 hover:text-white flex items-center gap-1 transition-colors"
                                        >
                                            <HelpCircle size={13} />
                                            <span>Something wrong? Get help &gt;</span>
                                        </Link>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {/* PAST ORDERS TAB */}
            {selectedTab === 'PAST' && (
                <div className="space-y-4">
                    {pastOrders.length === 0 ? (
                        <div className="text-center py-16 px-4 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-3 shadow-xs">
                            <Receipt size={24} className="mx-auto text-neutral-400" />
                            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                                No past orders yet
                            </h3>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                Your past meals, receipts, and reorder options will appear here.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-3">
                                {pastOrders.map(order => {
                                    const itemsSummary = order.items?.map(i => `${i.quantity}x ${i.product_name || i.product?.name}`).join(', ') || 'Delivered dishes';
                                    const formattedDate = order.created_at
                                        ? new Date(order.created_at).toLocaleDateString(undefined, {
                                            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                                        })
                                        : 'Recent';

                                    return (
                                        <div
                                            key={order.id}
                                            className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-4 sm:p-5 transition-all shadow-xs hover:shadow-md space-y-3"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300 font-bold shrink-0 overflow-hidden border border-neutral-200 dark:border-neutral-700">
                                                        {order.store?.logo ? (
                                                            <img src={order.store.logo} alt="" className="w-full h-full object-cover" />
                                                        ) : (
                                                            <Utensils size={18} />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-sm sm:text-base font-black text-neutral-900 dark:text-white truncate">
                                                            {order.store_name || order.store?.name || 'Restaurant'}
                                                        </h4>
                                                        <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate mt-0.5">
                                                            {itemsSummary}
                                                        </p>
                                                        <p className="text-[11px] text-neutral-400 mt-0.5">
                                                            {formattedDate} • Order #{order.id}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="text-right shrink-0">
                                                    <div className="text-xs sm:text-sm font-mono font-black text-neutral-900 dark:text-white">
                                                        {formatPrice(order.total_amount)}
                                                    </div>
                                                    <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400">
                                                        {order.status}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Action Buttons: Reorder & Rate */}
                                            <div className="flex items-center justify-between pt-2 border-t border-neutral-100 dark:border-neutral-800">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={(e) => handleReorder(order, e)}
                                                        className="px-3.5 py-1.5 rounded-full bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold hover:opacity-90 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                                                    >
                                                        <RotateCcw size={12} />
                                                        <span>Reorder</span>
                                                    </button>

                                                    <button
                                                        onClick={(e) => handleOpenRating(order, e)}
                                                        className="px-3 py-1.5 rounded-full bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                                    >
                                                        <Star size={12} className="text-amber-500 fill-amber-500" />
                                                        <span>Rate</span>
                                                    </button>
                                                </div>

                                                <button
                                                    onClick={() => navigate(`/order/confirmation/${order.id}`)}
                                                    className="text-xs font-bold text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center gap-0.5"
                                                >
                                                    <span>View details</span>
                                                    <ChevronRight size={13} />
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <InfiniteScrollTrigger
                                loadMore={loadMoreOrders}
                                hasMore={hasMoreOrders}
                                isLoading={ordersLoadingInit}
                                isLoadingMore={ordersLoadingMore}
                            />
                        </>
                    )}
                </div>
            )}

            {/* RESERVATIONS TAB */}
            {selectedTab === 'RESERVATIONS' && (
                <div className="space-y-4">
                    {reservations.length === 0 ? (
                        <div className="text-center py-16 px-4 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 space-y-3 shadow-xs">
                            <Calendar size={24} className="mx-auto text-neutral-400" />
                            <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                                No table reservations yet
                            </h3>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                You can reserve VIP tables, outdoor seats, or dining spots in advance.
                            </p>
                            <button
                                onClick={() => navigate('/reserve')}
                                className="px-5 py-2.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 font-bold text-xs hover:opacity-90 transition-opacity cursor-pointer shadow-md"
                            >
                                Book a Table Now
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="space-y-3">
                                {reservations.map(res => (
                                    <div
                                        key={res.id}
                                        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-5 shadow-xs space-y-3"
                                    >
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h4 className="font-bold text-base text-neutral-900 dark:text-white">
                                                    {res.store?.name || 'Restaurant Table'}
                                                </h4>
                                                <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-2 mt-0.5">
                                                    <span className="flex items-center gap-1">
                                                        <Calendar size={12} />
                                                        {res.reservation_date}
                                                    </span>
                                                    <span>•</span>
                                                    <span className="flex items-center gap-1">
                                                        <Clock size={12} />
                                                        {res.reservation_time}
                                                    </span>
                                                    <span>•</span>
                                                    <span>{res.party_size} guests</span>
                                                </p>
                                            </div>

                                            <span className={`px-2.5 py-1 rounded-full text-xs font-black uppercase ${
                                                res.status === 'CONFIRMED'
                                                    ? 'bg-emerald-500/10 text-emerald-600'
                                                    : 'bg-amber-500/10 text-amber-600'
                                            }`}>
                                                {res.status}
                                            </span>
                                        </div>

                                        {res.status !== 'CANCELLED' && (
                                            <div className="flex justify-end pt-2 border-t border-neutral-100 dark:border-neutral-800">
                                                <button
                                                    onClick={() => handleCancelReservation(res.id)}
                                                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                                                >
                                                    Cancel Reservation
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <InfiniteScrollTrigger
                                loadMore={loadMoreReservations}
                                hasMore={hasMoreReservations}
                                isLoading={reservationsLoadingInit}
                                isLoadingMore={reservationsLoadingMore}
                            />
                        </>
                    )}
                </div>
            )}

            {/* RATING MODAL */}
            {ratingModalOrder && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 max-w-sm w-full space-y-4 shadow-2xl">
                        <div className="text-center space-y-1">
                            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                                Rate your order
                            </h3>
                            <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                How was your food from {ratingModalOrder.store_name || 'the restaurant'}?
                            </p>
                        </div>

                        {/* Star Rating Select */}
                        <div className="flex items-center justify-center gap-2 py-2">
                            {[1, 2, 3, 4, 5].map(star => (
                                <button
                                    key={star}
                                    onClick={() => {
                                        triggerHaptic(hapticPatterns.light);
                                        setRatingScore(star);
                                    }}
                                    className="p-1 cursor-pointer transition-transform hover:scale-110"
                                >
                                    <Star
                                        size={28}
                                        className={star <= ratingScore ? "text-amber-500 fill-amber-500" : "text-neutral-300 dark:text-neutral-700"}
                                    />
                                </button>
                            ))}
                        </div>

                        <textarea
                            value={ratingComment}
                            onChange={(e) => setRatingComment(e.target.value)}
                            placeholder="Add a comment about the dishes, taste, or delivery speed..."
                            className="w-full p-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-hidden"
                            rows={3}
                        />

                        <div className="flex gap-2 pt-2">
                            <button
                                onClick={() => setRatingModalOrder(null)}
                                className="flex-1 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSubmitRating}
                                className="flex-1 py-2 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold hover:opacity-90 transition-opacity shadow-xs"
                            >
                                Submit Rating
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
