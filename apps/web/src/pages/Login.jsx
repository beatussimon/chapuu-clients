import { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAppStore } from '../store/useStore';
import { Lock, User, Loader2, Utensils } from 'lucide-react';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';

export default function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);

    const login = useAppStore(state => state.login);
    const token = useAppStore(state => state.token);
    const userRole = useAppStore(state => state.userRole);
    const navigate = useNavigate();
    const location = useLocation();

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

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const toastId = toast.loading('Authenticating...');

        try {
            const role = await login(username, password);
            toast.success(`Welcome back, ${username}!`, { id: toastId });

            if (role === 'CUSTOMER') {
                const destination = location.state?.from || '/';
                navigate(destination);
            } else {
                navigate('/seller');
            }
        } catch (error) {
            toast.error(error.message || 'Login failed', { id: toastId });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-[75vh] md:min-h-[80vh] w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 overflow-hidden relative">

            {/* Background decorative elements */}
            <div className="absolute top-1/4 left-1/4 w-64 h-64 sm:w-96 sm:h-96 bg-primary-500/20 rounded-full blur-[60px] sm:blur-[100px] pointer-events-none"></div>
            <div className="absolute bottom-1/4 right-1/4 w-64 h-64 sm:w-96 sm:h-96 bg-red-500/10 rounded-full blur-[60px] sm:blur-[100px] pointer-events-none"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md bg-white dark:bg-neutral-900 rounded-3xl p-6 sm:p-8 border border-neutral-200/80 dark:border-white/10 shadow-xl relative z-10"
            >
                <div className="flex flex-col items-center mb-6 sm:mb-8">
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-neutral-900 dark:text-white mb-2 text-center">Welcome Back</h2>
                    <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 text-center">Sign in to multi-vendor Chapuu Operations.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-neutral-700 dark:text-neutral-300 ml-1 text-xs font-bold uppercase tracking-wider">Username</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <User size={18} className="text-slate-500" />
                            </div>
                            <input
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-white/10 focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white rounded-xl py-3 pl-11 pr-4 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 transition-all outline-none text-sm"
                                placeholder="Username"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm font-medium text-neutral-700 dark:text-neutral-300 ml-1 text-xs font-bold uppercase tracking-wider">Password</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <Lock size={18} className="text-slate-500" />
                            </div>
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-white/10 focus:border-neutral-900 dark:focus:border-white focus:ring-1 focus:ring-neutral-900 dark:focus:ring-white rounded-xl py-3 pl-11 pr-4 text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-500 transition-all outline-none text-sm"
                                placeholder="Password"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full mt-4 sm:mt-6 bg-neutral-950 hover:bg-neutral-800 text-white dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-950 font-bold py-3.5 rounded-xl transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm uppercase tracking-wider"
                    >
                        {loading ? <Loader2 className="animate-spin" size={20} /> : "Sign In securely"}
                    </button>
                </form>

                <div className="mt-6 sm:mt-8 text-center">
                    <p className="text-neutral-500 dark:text-neutral-400 text-sm sm:text-base">
                        New to Chapuu?{' '}
                        <Link to="/register" state={{ from: location.state?.from }} className="text-neutral-900 dark:text-white hover:underline font-bold transition-colors">
                            Create an account
                        </Link>
                    </p>
                </div>
            </motion.div>
        </div>
    );
}
