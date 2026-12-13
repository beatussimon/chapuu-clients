import { useState, useRef, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAppStore } from '../store/useStore';
import { Lock, User, Loader2, Utensils, Phone, Mail, Scale, ShieldAlert, FileText, CheckCircle, X, ChevronRight, ChevronLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import apiClient from '../api/client';

export default function Signup() {
    // Multi-step state (1: Profile, 2: Account/Credentials, 3: Agreement)
    const [step, setStep] = useState(1);

    // Form inputs state
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    
    // Policy acceptance states
    const [acceptedPolicy, setAcceptedPolicy] = useState(false);
    const [showTermsModal, setShowTermsModal] = useState(false);
    const [scrolledToBottom, setScrolledToBottom] = useState(false);
    const [loading, setLoading] = useState(false);

    const scrollContainerRef = useRef(null);
    const login = useAppStore(state => state.login);
    const token = useAppStore(state => state.token);
    const userRole = useAppStore(state => state.userRole);
    const navigate = useNavigate();
    const location = useLocation();

    // Redirect if already logged in
    useEffect(() => {
        if (token) {
            if (userRole === 'CUSTOMER') {
                const destination = location.state?.from || '/';
                navigate(destination, { replace: true });
            } else {
                navigate('/seller', { replace: true });
            }
        }
    }, [token, userRole, navigate, location]);

    // Scroll tracker inside the T&C modal
    const handleTermsScroll = (e) => {
        const target = e.currentTarget;
        if (target.scrollHeight - target.scrollTop <= target.clientHeight + 30) {
            setScrolledToBottom(true);
        }
    };

    // Auto-scroll logic checks if content fits without scrolling
    useEffect(() => {
        if (showTermsModal && scrollContainerRef.current) {
            const el = scrollContainerRef.current;
            if (el.scrollHeight <= el.clientHeight) {
                setScrolledToBottom(true);
            }
        }
    }, [showTermsModal]);

    const handleAcceptTerms = () => {
        if (scrolledToBottom) {
            setAcceptedPolicy(true);
            setShowTermsModal(false);
            toast.success("Thank you for reading the liability policy!");
        }
    };

    // Form validations per step
    const validateStep1 = () => {
        if (!firstName.trim()) {
            toast.error("First name is required.");
            return false;
        }
        if (!lastName.trim()) {
            toast.error("Last name is required.");
            return false;
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email.trim() || !emailRegex.test(email)) {
            toast.error("A valid Email address is required.");
            return false;
        }
        return true;
    };

    const validateStep2 = () => {
        if (!phone.trim()) {
            toast.error("Phone number is required.");
            return false;
        }
        if (!username.trim()) {
            toast.error("Username is required.");
            return false;
        }
        if (password.length < 4) {
            toast.error("Password must be at least 4 characters long.");
            return false;
        }
        return true;
    };

    const handleNext = () => {
        if (step === 1) {
            if (validateStep1()) setStep(2);
        } else if (step === 2) {
            if (validateStep2()) setStep(3);
        }
    };

    const handleBack = () => {
        if (step > 1) setStep(step - 1);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (step < 3) return handleNext();
        if (!acceptedPolicy) {
            toast.error('You must accept the Terms & Conditions and Liability Policy to register.');
            return;
        }

        setLoading(true);
        const toastId = toast.loading('Creating your account...');

        try {
            await apiClient.post('/register/', {
                username: username,
                first_name: firstName,
                last_name: lastName,
                email: email,
                phone_number: phone,
                password: password,
                accepted_liability_policy: true
            });

            toast.success('Account created! Logging you in...', { id: toastId });

            try {
                await login(username, password);
            } catch {
                toast.error('Your account is ready. Please sign in.', { id: toastId });
                navigate('/login', { replace: true, state: location.state });
            }

        } catch (error) {
            const data = error.response?.data;
            if (data && typeof data === 'object') {
                const firstErrorField = Object.keys(data)[0];
                const firstErrorVal = data[firstErrorField];
                const firstErrorMessage = Array.isArray(firstErrorVal) ? firstErrorVal[0] : firstErrorVal;
                
                toast.error(`${firstErrorField.replace('_', ' ').toUpperCase()}: ${firstErrorMessage}`, { id: toastId });
            } else {
                toast.error('Registration failed. Please verify your details.', { id: toastId });
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-content auth-register">
            <div>
                <h1>Create an account</h1>
                <p className="mt-2 text-ui-muted" aria-live="polite">Step {step} of 3 · {['Your details', 'Account details', 'Review the agreement'][step - 1]}</p>
                <ol aria-label="Registration progress" className="my-6 flex gap-1.5">
                    {['Profile', 'Account', 'Agreement'].map((label, index) => (
                        <li key={label} aria-current={index + 1 === step ? 'step' : undefined}
                            className={'h-1 flex-1 rounded-full ' + (index < step ? 'bg-ui-primary' : 'bg-ui-inset')}>
                            <span className="sr-only">{label}</span>
                        </li>
                    ))}
                </ol>

                <form onSubmit={handleSubmit}>

                    {/* STEP 1: PERSONAL PROFILE */}
                    {step === 1 && (
                        <div
                            key="step-1"
                            className="space-y-4"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label htmlFor="signup-firstName" className="block text-sm font-semibold text-ui-text">First name <span className="text-ui-error-text">*</span></label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                            <User size={16} className="text-ui-muted" />
                                        </div>
                                        <input
                                            type="text"
                                            required
                                            id="signup-firstName" autoComplete="given-name"
                                            value={firstName}
                                            onChange={(e) => setFirstName(e.target.value)}
                                            className="w-full min-w-0 bg-ui-inset rounded-xl py-3 pl-10 pr-3 text-base text-ui-text placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                            placeholder="Amina"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label htmlFor="signup-lastName" className="block text-sm font-semibold text-ui-text">Last name <span className="text-ui-error-text">*</span></label>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                            <User size={16} className="text-ui-muted" />
                                        </div>
                                        <input
                                            type="text"
                                            required
                                            id="signup-lastName" autoComplete="family-name"
                                            value={lastName}
                                            onChange={(e) => setLastName(e.target.value)}
                                            className="w-full min-w-0 bg-ui-inset rounded-xl py-3 pl-10 pr-3 text-base text-ui-text placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                            placeholder="Juma"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="signup-email" className="block text-sm font-semibold text-ui-text">Email address <span className="text-ui-error-text">*</span></label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <Mail size={16} className="text-ui-muted" />
                                    </div>
                                    <input
                                        type="email"
                                        required
                                        id="signup-email" autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="w-full min-w-0 bg-ui-inset rounded-xl py-3 pl-10 pr-3 text-base text-ui-text placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                        placeholder="amina@example.com"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end pt-4">
                                <button
                                    type="button"
                                    onClick={handleNext}
                                    className="w-full sm:w-auto px-4 py-3 bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 font-bold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                >
                                    Continue <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: CREDENTIALS & SECURITY */}
                    {step === 2 && (
                        <div
                            key="step-2"
                            className="space-y-4"
                        >
                            <div className="space-y-2">
                                <label htmlFor="signup-phone" className="block text-sm font-semibold text-ui-text">Phone number <span className="text-ui-error-text">*</span></label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <Phone size={16} className="text-ui-muted" />
                                    </div>
                                    <input
                                        type="tel"
                                        required
                                        id="signup-phone" autoComplete="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        className="w-full min-w-0 bg-ui-inset rounded-xl py-3 pl-10 pr-3 text-base text-ui-text placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                        placeholder="0712 345 678"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="signup-username" className="block text-sm font-semibold text-ui-text">Username <span className="text-ui-error-text">*</span></label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <User size={16} className="text-ui-muted" />
                                    </div>
                                    <input
                                        type="text"
                                        required
                                        id="signup-username" autoComplete="username"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        className="w-full min-w-0 bg-ui-inset rounded-xl py-3 pl-10 pr-3 text-base text-ui-text placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                        placeholder="amina_juma"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <label htmlFor="signup-password" className="block text-sm font-semibold text-ui-text">Password <span className="text-ui-error-text">*</span></label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                        <Lock size={16} className="text-ui-muted" />
                                    </div>
                                    <input
                                        type="password"
                                        required
                                        id="signup-password" autoComplete="new-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        minLength={4}
                                        className="w-full min-w-0 bg-ui-inset rounded-xl py-3 pl-10 pr-3 text-base text-ui-text placeholder:text-ui-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                        placeholder="Create a password"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-stretch justify-between pt-4 gap-3">
                                <button
                                    type="button"
                                    onClick={handleBack}
                                    className="px-5 py-3 bg-ui-inset text-ui-text hover:bg-ui-border font-bold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                >
                                    <ChevronLeft size={16} /> Back
                                </button>
                                <button
                                    type="button"
                                    onClick={handleNext}
                                    className="px-4 py-3 bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 font-bold rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                >
                                    Continue <ChevronRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: LIABILITY POLICY AGREEMENT */}
                    {step === 3 && (
                        <div
                            key="step-3"
                            className="space-y-4"
                        >
                            <div className="bg-ui-inset rounded-2xl p-4 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 shrink-0 bg-ui-panel text-ui-info-text rounded-lg flex items-center justify-center">
                                        <Scale size={20} />
                                    </div>
                                    <div>
                                        <h2 className="font-bold text-ui-text text-lg">Mutual Liability Agreement</h2>
                                        <span className="text-sm text-ui-muted">Ensuring a fair ecosystem</span>
                                    </div>
                                </div>
                                <p className="text-base text-ui-muted leading-relaxed">
                                    Both customers and shops are legally bound to hold full liability for their transactional decisions. Stores are liable for food safety, pricing accuracy, and receipt validation. Customers are liable for reservations, table scanning check-ins, and accurate payments.
                                </p>
                            </div>

                            <div className="flex items-start gap-3 bg-ui-inset rounded-2xl p-4">
                                <div className="flex items-center h-6 shrink-0">
                                    <input
                                        id="policy-checkbox"
                                        type="checkbox"
                                        required
                                        checked={acceptedPolicy}
                                        onChange={(e) => setAcceptedPolicy(e.target.checked)}
                                        className="w-5 h-5 rounded accent-ui-primary cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                    />
                                </div>
                                <div className="text-base leading-relaxed text-ui-muted">
                                    <label htmlFor="policy-checkbox" className="cursor-pointer">
                                        I declare that I accept the{' '}
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setScrolledToBottom(false);
                                            setShowTermsModal(true);
                                        }}
                                        className="text-ui-info-text text-left font-semibold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                    >
                                        Terms & Mutual Liability Policy
                                    </button>
                                    <span className="text-ui-error-text ml-1">*</span>
                                    <p className="text-sm text-ui-muted mt-1">
                                        Click the policy link above to launch the mandatory reading review.
                                    </p>
                                </div>
                            </div>

                            <div className="flex flex-wrap items-stretch justify-between pt-4 gap-3">
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={handleBack}
                                    className="px-5 py-3 bg-ui-inset text-ui-text hover:bg-ui-border font-bold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus disabled:bg-ui-inset disabled:text-ui-muted"
                                >
                                    <ChevronLeft size={16} /> Back
                                </button>
                                <button
                                    type="submit"
                                    disabled={loading || !acceptedPolicy}
                                    className="px-4 py-3 bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 font-bold rounded-full transition-colors disabled:bg-ui-inset disabled:text-ui-muted disabled:cursor-not-allowed flex-1 basis-40 flex items-center justify-center gap-2 cursor-pointer text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                >
                                    {loading ? <Loader2 className="animate-spin" size={18} /> : "Create Account"}
                                </button>
                            </div>
                        </div>
                    )}

                </form>

                <div className="mt-6 text-center">
                    <p className="text-ui-muted text-sm">
                        Already have an account?{' '}
                        <Link to="/login" replace state={location.state} className="text-ui-text underline underline-offset-2 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus">
                            Sign in
                        </Link>
                    </p>
                </div>
            </div>

            {/* INTERACTIVE POPUP MODAL (Framer Motion) */}
            <AnimatePresence>
                {showTermsModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
                        {/* Overlay backdrop */}
                        <Motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowTermsModal(false)}
                            className="fixed inset-0 bg-black/60 backdrop-blur-md"
                        ></Motion.div>

                        {/* Modal Box */}
                        <Motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="signup-terms-title"
                            className="w-full max-w-2xl bg-ui-panel rounded-3xl shadow-2xl relative z-10 flex flex-col max-h-[calc(100dvh-1.5rem)] overflow-y-auto [overflow-wrap:anywhere]"
                        >
                            {/* Modal Header */}
                            <div className="px-4 sm:px-6 py-4 border-b border-ui-border flex items-start justify-between gap-2 bg-ui-inset">
                                <div className="flex items-start gap-2 min-w-0">
                                    <Scale className="shrink-0 text-ui-info-text" size={24} />
                                    <div>
                                        <h2 id="signup-terms-title" className="text-lg font-bold text-ui-text leading-snug">Terms & Mutual Liability Policy</h2>
                                        <span className="text-sm text-ui-muted">Chapuu Multi-Vendor Agreement</span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close terms"
                                    onClick={() => setShowTermsModal(false)}
                                    className="p-3 shrink-0 text-ui-text hover:bg-ui-border rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                >
                                    <X size={18} />
                                </button>
                            </div>

                            {/* Modal Scroll Content */}
                            <div
                                ref={scrollContainerRef}
                                onScroll={handleTermsScroll}
                                tabIndex={0}
                                aria-label="Terms and mutual liability policy"
                                className="p-4 sm:p-6 w-full max-w-[68ch] mx-auto overflow-y-auto min-h-[min(25dvh,7rem)] space-y-6 text-ui-text text-base leading-relaxed [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ui-focus"
                            >
                                <div className="bg-ui-info-bg rounded-xl p-3 flex gap-2 items-start">
                                    <ShieldAlert size={24} className="text-ui-info-text shrink-0 mt-0.5" />
                                    <p className="text-sm text-ui-info-text">
                                        <strong>Instruction:</strong> Please scroll to the bottom of the terms to activate the acceptance button. This ensures that you have reviewed the mutual liability parameters.
                                    </p>
                                </div>

                                <section className="space-y-2">
                                    <h3 className="text-lg font-bold text-ui-text flex items-start gap-2">
                                        <FileText size={16} className="text-ui-info-text shrink-0 mt-1" />
                                        1. Scope & Technology Nature
                                    </h3>
                                    <p>
                                        Chapuu is a multi-vendor digital booking and ordering platform that connects Customers with independent retail stores, food vendors, and restaurant venues.
                                        You understand and agree that Chapuu is a software facilitator and is not a merchant of record, food preparer, or table vendor.
                                    </p>
                                </section>

                                <section className="space-y-2">
                                    <h3 className="text-lg font-bold text-ui-text flex items-start gap-2">
                                        <User size={16} className="text-ui-info-text shrink-0 mt-1" />
                                        2. Customer & User Liability
                                    </h3>
                                    <p>
                                        By registering, customers assume exclusive liability for all transaction decisions, including:
                                    </p>
                                    <ul className="list-disc pl-5 space-y-1">
                                        <li>Ensuring order quantities, ingredient preferences, and selected stores are correct.</li>
                                        <li>Attending dine-in sessions or reservations. Unexcused No-Shows are logged and penalised.</li>
                                        <li>Proposing authentic payments and providing genuine transactional receipts.</li>
                                    </ul>
                                </section>

                                <section className="space-y-2">
                                    <h3 className="text-lg font-bold text-ui-text flex items-start gap-2">
                                        <Utensils size={16} className="text-ui-warning-text shrink-0 mt-1" />
                                        3. Merchant & Store Liability
                                    </h3>
                                    <p>
                                        Merchants hold exclusive, direct legal and product liability for:
                                    </p>
                                    <ul className="list-disc pl-5 space-y-1">
                                        <li>Providing and preparing fresh, sanitary, and accurately priced items.</li>
                                        <li>Listing allergen warnings and matching stock levels to inventory values.</li>
                                        <li>Validating customer payment proofs before processing orders.</li>
                                    </ul>
                                </section>

                                <section className="space-y-2">
                                    <h3 className="text-lg font-bold text-ui-text flex items-start gap-2">
                                        <Scale size={16} className="text-ui-error-text shrink-0 mt-1" />
                                        4. Limitation of Liability
                                    </h3>
                                    <p>
                                        Chapuu disclaims all liability for food safety, vendor operations, direct cash exchanges, or driver performance. In case of dispute, you agree to release Chapuu from any and all damages, claims, and demands.
                                    </p>
                                </section>
                            </div>

                            {/* Modal Footer */}
                            <div className="px-4 sm:px-6 py-4 border-t border-ui-border bg-ui-inset flex flex-wrap gap-3 items-center justify-between">
                                <div className="text-sm text-ui-muted flex items-center gap-1.5">
                                    {scrolledToBottom ? (
                                        <span className="text-ui-success-text flex items-center gap-1">
                                            <CheckCircle size={14} /> Ready to accept
                                        </span>
                                    ) : (
                                        <span>Scroll down to read the agreement</span>
                                    )}
                                </div>

                                <div className="flex flex-wrap gap-2 w-full">
                                    <button
                                        type="button"
                                        onClick={() => setShowTermsModal(false)}
                                        className="flex-1 px-4 py-3 bg-ui-panel hover:bg-ui-border text-ui-text font-semibold rounded-xl text-base cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        disabled={!scrolledToBottom}
                                        onClick={handleAcceptTerms}
                                        className="flex-1 basis-36 px-4 py-3 bg-ui-primary text-ui-on-primary hover:bg-ui-primary/85 font-bold rounded-xl text-base transition-all disabled:bg-ui-panel disabled:text-ui-muted disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-focus"
                                    >
                                        Read & Accept
                                    </button>
                                </div>
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
}
