import { LanguagePicker } from '../LanguagePicker'
import CurrencySetting from '../components/CurrencySetting';
import { useLocation as useSignOutLocation } from 'react-router-dom';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import apiClient, { BACKEND_URL } from '../api/client';
import {
    User, Mail, Phone, ArrowLeft, Save, Star, ShieldCheck, Camera,
    PenTool, X, CheckCircle, FileText, ShoppingBag, Award, Heart,
    ChevronRight, MapPin, CreditCard, Bell, Leaf, Globe, Moon, Sun,
    HelpCircle, Shield, LogOut, Sparkles, Edit3
} from 'lucide-react';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import { parseLocalPhoneNumber } from '../utils/phone';
import { resolveMediaUrl } from '../utils/imageUtils';
import { useAppStore } from '../store/useStore';
import { useTheme } from '../hooks/useTheme';

export default function CustomerProfile() {
    const signOutLocation = useSignOutLocation();
    const navigate = useNavigate();
    const { clearAuth, savedStores, setCurrentUser, userRole } = useAppStore();
    const merchant = userRole === 'SELLER';
    const safeSavedStores = Array.isArray(savedStores) ? savedStores : [];

    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [localPhone, setLocalPhone] = useState('');
    const [username, setUsername] = useState('');
    const [loyaltyPoints, setLoyaltyPoints] = useState(0);
    const [orderCount, setOrderCount] = useState(0);
    const [profilePicture, setProfilePicture] = useState('');
    const [profilePictureFile, setProfilePictureFile] = useState(null);
    const [profilePicturePreview, setProfilePicturePreview] = useState('');

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);

    // Preferences & Theme state
    const [vegMode, setVegMode] = useState(() => localStorage.getItem('chapuu_veg_mode') === 'true');
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const { appearance, choosePreference } = useTheme();
    const isDarkMode = appearance === 'dark';

    // Application state & Digital Signature
    const [myApplications, setMyApplications] = useState([]);
    const [showSignatureModal, setShowSignatureModal] = useState(false);
    const [activeApp, setActiveApp] = useState(null);
    const [isSigning, setIsSigning] = useState(false);
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);

    const startDrawing = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const context = canvas.getContext('2d');
        context.beginPath();
        context.moveTo(clientX - rect.left, clientY - rect.top);
        setIsDrawing(true);
    };

    const draw = (e) => {
        if (!isDrawing) return;
        if (e.cancelable && e.touches) e.preventDefault();
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const context = canvas.getContext('2d');
        context.lineTo(clientX - rect.left, clientY - rect.top);
        context.strokeStyle = '#0f172a';
        context.lineWidth = 2.5;
        context.lineCap = 'round';
        context.stroke();
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    const clearSignature = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d');
        context.clearRect(0, 0, canvas.width, canvas.height);
    };

    const submitSignature = async () => {
        const canvas = canvasRef.current;
        if (!canvas || !activeApp) return;

        const blankCanvas = document.createElement('canvas');
        blankCanvas.width = canvas.width;
        blankCanvas.height = canvas.height;
        if (canvas.toDataURL() === blankCanvas.toDataURL()) {
            toast.error("Please provide your signature before submitting.");
            return;
        }

        const dataUrl = canvas.toDataURL('image/png');
        setIsSigning(true);
        try {
            await apiClient.post(`/seller-applications/${activeApp.id}/sign/`, {
                digital_signature: dataUrl
            });
            triggerHaptic(hapticPatterns.success);
            toast.success("Contract signed successfully!");
            setShowSignatureModal(false);
            
        } catch (err) {
            console.error("Failed to submit signature", err);
            toast.error("Failed to submit signature.");
        } finally {
            setIsSigning(false);
        }
    };

    // Toggle Theme
    const handleToggleTheme = () => {
        triggerHaptic(hapticPatterns.light);
        choosePreference(isDarkMode ? 'light' : 'dark');
    };

    // Toggle Veg Mode
    const handleToggleVegMode = () => {
        triggerHaptic(hapticPatterns.light);
        const next = !vegMode;
        setVegMode(next);
        localStorage.setItem('chapuu_veg_mode', String(next));
        toast.success(next ? "Vegetarian Home enabled" : "Showing all items on Home");
    };

    // Fetch user data & orders count
    useEffect(() => {
        apiClient.get('/seller-applications/')
            .then(({ data }) => {
                const applications = data?.results || data;
                setMyApplications(Array.isArray(applications) ? applications : []);
            })
            .catch(err => console.error("Failed to load applications", err));

        Promise.all([
            apiClient.get('/auth/users/me/'),
            merchant ? { data: null } : apiClient.get('/orders/', { params: { page_size: 1 } }).catch(() => ({ data: null }))
        ]).then(([userRes, ordersRes]) => {
            const data = userRes.data || {};
            setFirstName(data.first_name || '');
            setLastName(data.last_name || '');
            setEmail(data.email || '');
            setUsername(data.username || '');
            setLoyaltyPoints(typeof data.loyalty_points === "number" ? data.loyalty_points : 0);
            setProfilePicture(data.profile_picture || '');

            if (data.phone_number) {
                setLocalPhone(parseLocalPhoneNumber(data.phone_number));
            }

            const ordersList = Array.isArray(ordersRes.data?.results) ? ordersRes.data.results : (Array.isArray(ordersRes.data) ? ordersRes.data : []);
            setOrderCount(ordersRes.data == null ? '—' : ordersRes.data.count ?? ordersList.length);
        }).catch(err => {
            console.error("Failed to load profile:", err);
            toast.error("Could not load profile details");
        }).finally(() => {
            setLoading(false);
        });
    }, [merchant]);

    // Save profile changes
    const handleSaveProfile = async (e) => {
        if (e) e.preventDefault();
        setSaving(true);
        const formData = new FormData();
        formData.append('first_name', firstName.trim());
        formData.append('last_name', lastName.trim());
        if (localPhone.trim()) {
            formData.append('phone_number', '+255' + localPhone.replace(/^0+/, '').trim());
        }
        if (profilePictureFile) {
            formData.append('profile_picture', profilePictureFile);
        }

        try {
            const res = await apiClient.patch('/auth/users/me/', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setCurrentUser(res.data);
            if (res.data.profile_picture) {
                setProfilePicture(res.data.profile_picture);
            }
            triggerHaptic(hapticPatterns.success);
            toast.success("Profile updated successfully!");
            setShowEditModal(false);
        } catch (err) {
            console.error(err);
            toast.error("Failed to update profile");
        } finally {
            setSaving(false);
        }
    };

    const handleLogout = () => {
        triggerHaptic(hapticPatterns.medium);
        clearAuth(signOutLocation.key);
        navigate('/signed-out', { replace: true });
    };

    const activeApplication = Array.isArray(myApplications) ? myApplications.find(app => ['AWAITING_SIGNATURE', 'PENDING_REVIEW', 'UNDER_REVIEW'].includes(app.status)) : null;
    const isAwaitingSignature = activeApplication?.status === 'AWAITING_SIGNATURE';

    const fullName = [firstName, lastName].filter(Boolean).join(' ') || username || 'Chapuu Customer';
    const avatarUrl = profilePicturePreview || (profilePicture ? resolveMediaUrl(profilePicture) : null);
    const pointsToNextReward = Math.max(0, 1000 - (loyaltyPoints % 1000));
    const rewardProgress = Math.min(100, Math.round(((loyaltyPoints % 1000) / 1000) * 100));

    if (loading) {
        return (
            <div className="w-full max-w-2xl mx-auto px-4 py-12 space-y-6">
                <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-neutral-200 dark:bg-neutral-800 animate-pulse" />
                    <div className="space-y-2 flex-1">
                        <div className="h-6 w-40 bg-neutral-200 dark:bg-neutral-800 rounded-md animate-pulse" />
                        <div className="h-4 w-60 bg-neutral-200 dark:bg-neutral-800 rounded-md animate-pulse" />
                    </div>
                </div>
                <div className="h-24 bg-neutral-200 dark:bg-neutral-800 rounded-3xl animate-pulse" />
                <div className="space-y-2">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-14 bg-neutral-200 dark:bg-neutral-800 rounded-2xl animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 text-neutral-900 dark:text-neutral-100 pb-24">
            {/* Top Navigation */}
            <div className="flex items-center justify-between">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer shadow-xs"
                    title="Back"
                >
                    <ArrowLeft size={18} />
                </button>
                <h1 className="text-lg font-bold tracking-tight text-ui-text">
                    Account & profile
                </h1>
                <button
                    onClick={() => setShowEditModal(true)}
                    className="p-2.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-neutral-400 dark:hover:border-neutral-600 text-neutral-800 dark:text-neutral-200 transition-colors cursor-pointer shadow-xs"
                    title="Edit Profile"
                >
                    <Edit3 size={18} />
                </button>
            </div>

            {/* Profile Header (Avatar, Name, Email, Gold Badge) */}
            <div className="rounded-2xl bg-ui-panel p-4 sm:p-6 flex flex-wrap items-center gap-3 sm:gap-5">
                <div className="relative shrink-0">
                    <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-ui-inset p-0.5">
                        {avatarUrl ? (
                            <img src={avatarUrl} alt={fullName} className="w-full h-full object-cover rounded-full" />
                        ) : (
                            <div className="w-full h-full rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-xl sm:text-2xl font-black text-neutral-700 dark:text-neutral-200">
                                {fullName.charAt(0).toUpperCase()}
                            </div>
                        )}
                    </div>
                    <button
                        onClick={() => setShowEditModal(true)}
                        className="absolute bottom-0 right-0 p-1.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 shadow-md cursor-pointer hover:scale-105 transition-transform"
                        title="Change Photo"
                    >
                        <Camera size={12} />
                    </button>
                </div>

                <div className="flex-1 basis-36 min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="text-lg sm:text-xl font-bold text-ui-text [overflow-wrap:anywhere]">
                            {fullName}
                        </h2>
                        {merchant ? <span className="text-sm text-ui-muted">Seller</span> : <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-ui-warning-bg text-ui-warning-text text-xs font-semibold max-w-full">
                            <Sparkles size={10} />
                            <span>Gold</span>
                        </span>}
                    </div>

                    <p className="text-sm text-ui-muted [overflow-wrap:anywhere]">
                        {email || 'No email provided'}
                    </p>
                    {localPhone && (
                        <p className="text-sm text-ui-muted font-mono">
                            +255 {localPhone}
                        </p>
                    )}
                </div>
            </div>

            {/* Seller Application Banner */}
            {activeApplication && (
                <div className={`rounded-2xl p-4 sm:p-5 space-y-3 [overflow-wrap:anywhere] ${
                    isAwaitingSignature
                        ? 'bg-ui-warning-bg text-ui-warning-text'
                        : 'bg-ui-info-bg text-ui-info-text'
                }`}>
                    <div className="flex items-start gap-3.5">
                        <div className="pt-0.5 shrink-0" aria-hidden="true">
                            {isAwaitingSignature ? <PenTool size={20} /> : <FileText size={20} />}
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="space-y-0.5">
                                <span className="block text-sm font-medium">
                                    Seller Application
                                </span>
                                <span className="block text-base font-bold">
                                    {activeApplication.store_name}
                                </span>
                            </div>
                            <h4 className="text-sm font-black mt-1">
                                {isAwaitingSignature ? 'Action Required: Sign Your Seller Contract' : 'Application Under Review'}
                            </h4>
                            <p className="text-sm mt-1">
                                {isAwaitingSignature
                                    ? `Your seller agreement for ${activeApplication.store_name} is ready. Sign electronically to proceed.`
                                    : `Your application for ${activeApplication.store_name} is currently being reviewed by the Chapuu onboarding team.`}
                            </p>
                        </div>
                    </div>

                    {isAwaitingSignature && (
                        <div className="pt-1 flex justify-end">
                            <button
                                onClick={() => {
                                    triggerHaptic(hapticPatterns.medium);
                                    setActiveApp(activeApplication);
                                    setShowSignatureModal(true);
                                }}
                                className="px-4 py-2 rounded-xl bg-neutral-950 text-white dark:bg-white dark:text-neutral-950 font-bold text-xs hover:opacity-90 transition-all flex items-center gap-2 shadow-xs cursor-pointer"
                            >
                                <PenTool size={13} />
                                <span>Review & Sign Agreement</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {!merchant && <>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-ui-panel p-1 [overflow-wrap:anywhere]">
                {/* Orders */}
                <button
                    onClick={() => navigate('/orders')}
                    className="min-w-0 rounded-xl p-2 sm:p-4 text-center space-y-1 hover:bg-ui-inset transition-colors cursor-pointer"
                >
                    <div className="flex justify-center text-ui-muted">
                        <ShoppingBag size={16} />
                    </div>
                    <div className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
                        {orderCount}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">
                        Orders
                    </div>
                </button>

                {/* Loyalty Points */}
                <div className="min-w-0 p-2 sm:p-4 text-center space-y-1">
                    <div className="flex justify-center text-ui-muted">
                        <Award size={16} />
                    </div>
                    <div className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
                        {loyaltyPoints}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">
                        Points
                    </div>
                </div>

                {/* Saved Spots (Real data from savedStores) */}
                <button
                    onClick={() => navigate('/?view=places')}
                    className="min-w-0 rounded-xl p-2 sm:p-4 text-center space-y-1 hover:bg-ui-inset transition-colors cursor-pointer"
                >
                    <div className="flex justify-center text-ui-muted">
                        <Heart size={16} />
                    </div>
                    <div className="text-base sm:text-lg font-black text-neutral-900 dark:text-white">
                        {safeSavedStores.length}
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 font-semibold">
                        Saved
                    </div>
                </button>
            </div>

            {/* Loyalty Rewards Progress Bar Card */}
            <div className="rounded-2xl bg-ui-warning-bg text-ui-warning-text p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Award size={18} className="shrink-0" />
                        <span className="text-sm font-semibold">
                            Chapuu Rewards
                        </span>
                    </div>
                    <span className="text-sm font-semibold">
                        {rewardProgress}% unlocked
                    </span>
                </div>

                <div>
                    <h3 className="text-base font-bold">
                        {pointsToNextReward} pts to your next free treat!
                    </h3>
                    <p className="text-sm mt-0.5">
                        Order your favorite dishes to earn 1 pt for every TSh 1,000 spent.
                    </p>
                </div>

                {/* Visual Progress Bar */}
                <div className="w-full h-2 rounded-full bg-ui-warning-border overflow-hidden">
                    <div
                        className="h-full bg-ui-warning-text transition-all duration-700"
                        style={{ width: `${rewardProgress}%` }}
                    />
                </div>
            </div>

            </>}
            {/* Grouped Settings Menus (ORDERING, PREFERENCES, APPEARANCE, SUPPORT) */}
            <div className="space-y-6">
                {!merchant && <>
                <div className="space-y-2">
                    <h3 className="px-3 text-sm font-semibold text-ui-text">
                        Ordering
                    </h3>
                    <div className="rounded-2xl bg-ui-panel divide-y divide-ui-border">
                        <button
                            onClick={() => navigate('/orders')}
                            className="w-full flex items-center justify-between gap-3 px-3 py-3.5 rounded-xl hover:bg-ui-inset transition-colors cursor-pointer text-left"
                        >
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    <ShoppingBag size={17} />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Your Orders & Receipts
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        Track active orders and review order history
                                    </div>
                                </div>
                            </div>
                            <ChevronRight size={16} className="shrink-0 text-ui-muted" />
                        </button>

                        <button
                            onClick={() => navigate('/orders?tab=reservations')}
                            className="w-full flex items-center justify-between gap-3 px-3 py-3.5 rounded-xl hover:bg-ui-inset transition-colors cursor-pointer text-left"
                        >
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    <Award size={17} />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Table Reservations
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        Book a table or view upcoming dining spots
                                    </div>
                                </div>
                            </div>
                            <ChevronRight size={16} className="shrink-0 text-ui-muted" />
                        </button>
                    </div>
                </div>

                </>}
                {/* 2. PREFERENCES SECTION */}
                <div className="space-y-2">
                    <h3 className="px-3 text-sm font-semibold text-ui-text">
                        Preferences
                    </h3>
                    <div className="rounded-2xl bg-ui-panel divide-y divide-ui-border">
                        <CurrencySetting />
                        {!merchant && <>
                        {/* Veg Mode Switch */}
                        <div className="flex items-center justify-between gap-3 px-3 py-3.5">
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    <Leaf size={17} />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Vegetarian Home
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        Show only seller-tagged vegetarian and vegan items on Home
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-label="Vegetarian Home"
                                aria-checked={vegMode}
                                onClick={handleToggleVegMode}
                                className={`w-11 h-6 shrink-0 rounded-full transition-colors relative cursor-pointer ${
                                    vegMode ? 'bg-ui-primary' : 'bg-ui-outline'
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-ui-on-primary transition-transform transform ${
                                    vegMode ? 'translate-x-5.5' : 'translate-x-0.5'
                                } shadow-xs`} />
                            </button>
                        </div>

                        </>}
                        {/* Notifications */}
                        <div className="flex items-center justify-between gap-3 px-3 py-3.5">
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    <Bell size={17} />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Order Notifications & SMS
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        Real-time delivery milestones and kitchen updates
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-label="Order notifications and SMS"
                                aria-checked={notificationsEnabled}
                                onClick={() => {
                                    triggerHaptic(hapticPatterns.light);
                                    setNotificationsEnabled(!notificationsEnabled);
                                    toast.success(!notificationsEnabled ? "Notifications enabled" : "Notifications muted");
                                }}
                                className={`w-11 h-6 shrink-0 rounded-full transition-colors relative cursor-pointer ${
                                    notificationsEnabled ? 'bg-ui-primary' : 'bg-ui-outline'
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-ui-on-primary transition-transform transform ${
                                    notificationsEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                                } shadow-xs`} />
                            </button>
                        </div>
                    </div>
                </div>

                {/* 3. APPEARANCE SECTION */}
                <div className="space-y-2">
                    <h3 className="px-3 text-sm font-semibold text-ui-text">
                        Appearance
                    </h3>
                    <div className="rounded-2xl bg-ui-panel divide-y divide-ui-border">
                        <div className="p-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    {isDarkMode ? <Moon size={17} /> : <Sun size={17} />}
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Dark Mode
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        {isDarkMode ? "Dark theme active" : "Light theme active"}
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                role="switch"
                                aria-label="Dark mode"
                                aria-checked={isDarkMode}
                                onClick={handleToggleTheme}
                                className={`w-11 h-6 shrink-0 rounded-full transition-colors relative cursor-pointer ${
                                    isDarkMode ? 'bg-ui-primary' : 'bg-ui-outline'
                                }`}
                            >
                                <div className={`w-5 h-5 rounded-full bg-ui-on-primary transition-transform transform ${
                                    isDarkMode ? 'translate-x-5.5' : 'translate-x-0.5'
                                } shadow-xs`} />
                            </button>
                        </div>
                        <LanguagePicker />
                    </div>
                </div>

                {/* 4. SUPPORT & LEGAL */}
                <div className="space-y-2">
                    <h3 className="px-3 text-sm font-semibold text-ui-text">
                        Support & Info
                    </h3>
                    <div className="rounded-2xl bg-ui-panel divide-y divide-ui-border">
                        <Link
                            to="/faq"
                            className="flex items-center justify-between gap-3 px-3 py-3.5 rounded-xl hover:bg-ui-inset transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    <HelpCircle size={17} />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Help Center & FAQs
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        Ordering guides, payments, and delivery help
                                    </div>
                                </div>
                            </div>
                            <ChevronRight size={16} className="shrink-0 text-ui-muted" />
                        </Link>

                        <Link
                            to="/terms"
                            className="flex items-center justify-between gap-3 px-3 py-3.5 rounded-xl hover:bg-ui-inset transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <div className="shrink-0 text-ui-muted">
                                    <Shield size={17} />
                                </div>
                                <div>
                                    <div className="text-sm font-semibold text-neutral-900 dark:text-white">
                                        Terms & Privacy Policy
                                    </div>
                                    <div className="text-sm text-ui-muted">
                                        User agreement and data security
                                    </div>
                                </div>
                            </div>
                            <ChevronRight size={16} className="shrink-0 text-ui-muted" />
                        </Link>
                    </div>
                </div>

                {/* LOG OUT BUTTON */}
                <div className="pt-2">
                    <button
                        onClick={handleLogout}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ui-error-bg px-4 text-sm font-semibold text-ui-error-text"
                    >
                        <LogOut size={16} />
                        <span>Sign out</span>
                    </button>
                </div>
            </div>

            {/* EDIT PROFILE MODAL */}
            {showEditModal && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                                Edit Profile
                            </h3>
                            <button
                                onClick={() => setShowEditModal(false)}
                                className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveProfile} className="space-y-4">
                            {/* Avatar Picker */}
                            <div className="flex items-center gap-4">
                                <div className="w-16 h-16 rounded-full overflow-hidden bg-neutral-100 dark:bg-neutral-800 shrink-0 border border-neutral-200 dark:border-neutral-700">
                                    {avatarUrl ? (
                                        <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-xl font-bold">
                                            {fullName.charAt(0)}
                                        </div>
                                    )}
                                </div>
                                <label className="px-3.5 py-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-white text-xs font-bold transition-colors cursor-pointer">
                                    <span>Upload New Photo</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0];
                                            if (file) {
                                                setProfilePictureFile(file);
                                                setProfilePicturePreview(URL.createObjectURL(file));
                                            }
                                        }}
                                    />
                                </label>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">First Name</label>
                                    <input
                                        type="text"
                                        value={firstName}
                                        onChange={(e) => setFirstName(e.target.value)}
                                        className="w-full p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">Last Name</label>
                                    <input
                                        type="text"
                                        value={lastName}
                                        onChange={(e) => setLastName(e.target.value)}
                                        className="w-full p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <label className="text-xs font-bold text-neutral-500 dark:text-neutral-400">Phone Number</label>
                                <div className="flex items-center rounded-xl bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 px-3 py-2">
                                    <span className="text-xs font-bold text-neutral-400 mr-2">+255</span>
                                    <input
                                        type="tel"
                                        value={localPhone}
                                        onChange={(e) => setLocalPhone(e.target.value)}
                                        placeholder="7XXXXXXXX"
                                        className="w-full bg-transparent text-xs font-semibold text-neutral-900 dark:text-white focus:outline-hidden"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowEditModal(false)}
                                    className="flex-1 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-xs font-bold hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex-1 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 text-xs font-bold hover:opacity-90 transition-opacity shadow-xs cursor-pointer"
                                >
                                    {saving ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* DIGITAL SIGNATURE MODAL */}
            <AnimatePresence>
                {showSignatureModal && activeApp && (
                    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
                        <Motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between p-5 border-b border-neutral-100 dark:border-neutral-800">
                                <div className="flex items-center gap-2">
                                    <FileText className="text-amber-500" size={20} />
                                    <h2 className="text-base sm:text-lg font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                                        Digital Seller Agreement
                                    </h2>
                                </div>
                                <button
                                    onClick={() => setShowSignatureModal(false)}
                                    className="p-1.5 rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-400 hover:text-neutral-700 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Scrollable Body */}
                            <div className="overflow-y-auto p-5 sm:p-6 space-y-5 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                                <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl">
                                    <p className="font-medium text-neutral-900 dark:text-white">
                                        This agreement is entered into between <strong className="text-amber-600 dark:text-amber-400">Chapuu</strong> (&quot;Platform&quot;) and <strong>{activeApp.applicant_name}</strong> (&quot;Seller&quot;), trading as <strong>{activeApp.store_name}</strong>.
                                    </p>
                                </div>

                                <div className="space-y-4">
                                    <div className="border-l-2 border-neutral-300 dark:border-neutral-700 pl-3.5">
                                        <h4 className="font-bold text-neutral-900 dark:text-white uppercase tracking-wider text-xs mb-1">
                                            Liability and Quality Compliance
                                        </h4>
                                        <p className="text-xs text-neutral-600 dark:text-neutral-400">
                                            The Seller acknowledges that all liability for the preparation, food safety, hygienic handling, and legality of items sold rests exclusively with the Seller. The Platform operates solely as an ordering conduit and marketplace.
                                        </p>
                                    </div>

                                    {activeApp.trial_period_days > 0 && (
                                        <div className="border-l-2 border-emerald-500 pl-3.5 bg-emerald-500/5 py-2 pr-2 rounded-r-xl">
                                            <h4 className="font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider text-xs mb-1 flex items-center gap-1.5">
                                                <Star size={13} /> Free Trial Period
                                            </h4>
                                            <p className="text-xs text-neutral-600 dark:text-neutral-400">
                                                The Seller is granted a {activeApp.trial_period_days}-day free trial period from account activation. During this period, Platform commission is 0%. Standard commissions ({activeApp.store_type === 'SHOP' ? '2%' : '7%'}) apply thereafter.
                                            </p>
                                        </div>
                                    )}

                                    <div className="border-l-2 border-neutral-300 dark:border-neutral-700 pl-3.5">
                                        <h4 className="font-bold text-neutral-900 dark:text-white uppercase tracking-wider text-xs mb-1">
                                            Electronic Binding Signature
                                        </h4>
                                        <p className="text-xs text-neutral-600 dark:text-neutral-400">
                                            By signing below, you agree to all terms of this Agreement. This digital signature is legally binding under the Electronic Transactions Act of Tanzania.
                                        </p>
                                    </div>
                                </div>

                                {/* Signature Canvas */}
                                <div className="space-y-2 pt-2">
                                    <div className="flex items-center justify-between">
                                        <label className="text-xs font-bold uppercase tracking-wider text-neutral-900 dark:text-white">
                                            Draw Your Signature Below:
                                        </label>
                                        <button
                                            type="button"
                                            onClick={clearSignature}
                                            className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white underline font-semibold cursor-pointer"
                                        >
                                            Clear
                                        </button>
                                    </div>
                                    <div className="bg-white rounded-2xl overflow-hidden border border-neutral-300 dark:border-neutral-700 shadow-inner">
                                        <canvas
                                            ref={canvasRef}
                                            width={550}
                                            height={160}
                                            className="w-full touch-none cursor-crosshair bg-white"
                                            onMouseDown={startDrawing}
                                            onMouseMove={draw}
                                            onMouseUp={stopDrawing}
                                            onMouseLeave={stopDrawing}
                                            onTouchStart={startDrawing}
                                            onTouchMove={draw}
                                            onTouchEnd={stopDrawing}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="p-4 border-t border-neutral-100 dark:border-neutral-800 flex justify-end gap-3 bg-neutral-50 dark:bg-neutral-950">
                                <button
                                    onClick={() => setShowSignatureModal(false)}
                                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={submitSignature}
                                    disabled={isSigning}
                                    className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black text-xs transition-all disabled:opacity-50 shadow-md cursor-pointer flex items-center gap-2"
                                >
                                    {isSigning ? "Signing..." : "Sign & Agree"}
                                </button>
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
