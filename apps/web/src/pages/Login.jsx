import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAppStore } from '../store/useStore';

export function SignedOut() {
    const token = useAppStore(state => state.token);
    if (token) return <Navigate to="/" replace />;
    return <section className="auth-content text-center">
        <h1>Signed out</h1>
        <p className="mt-3 text-ui-muted">You can still browse stores and products.</p>
        <Link to="/" className="auth-primary mt-7">Continue browsing</Link>
        <Link to="/login" replace className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold hover:underline">Sign back in</Link>
    </section>;
}

export default function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [visible, setVisible] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const { login, token, userRole } = useAppStore();
    const { state } = useLocation();
    if (token) {
    const destination = { ADMIN: '/admin', SUPERUSER: '/admin', CHAPUUSTAFF: '/staff-portal', DELIVERY: '/delivery' };
    return <Navigate replace to={userRole === 'CUSTOMER' ? state?.from || '/' : destination[userRole] || '/seller'} />;
  }

    async function handleSubmit(event) {
        event.preventDefault();
        if (loading) return;
        setError('');
        setLoading(true);
        try {
            await login(username.trim(), password);
        } catch (failure) {
            setError(failure instanceof TypeError ? 'Could not connect. Check your connection and try again.'
                : failure.message || 'Check your username and password and try again.');
        } finally {
            setLoading(false);
        }
    }

    const destination = state?.from?.pathname || state?.from;
    return <section className="auth-content">
        <h1>Welcome back</h1>
        <p className="mt-2 text-ui-muted">{destination === '/favorites' ? 'Sign in to see your favorite places.'
            : destination === '/cart' ? 'Sign in to continue with your cart.' : 'Sign in to your Chapuu account.'}</p>
        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <div>
                <label htmlFor="login-username" className="mb-2 block text-sm font-semibold">Username</label>
                <input type="text" required id="login-username" name="username" placeholder="Enter your username" autoComplete="username" autoCapitalize="none"
                    spellCheck={false} value={username} onChange={e => setUsername(e.target.value)}
                    className="w-full rounded-xl bg-ui-inset px-4 py-3 text-base" />
            </div>
            <div>
                <label htmlFor="login-password" className="mb-2 block text-sm font-semibold">Password</label>
                <div className="relative">
                    <input type={visible ? 'text' : 'password'} required id="login-password" name="password" placeholder="Enter your password"
                        autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
                        className="w-full rounded-xl bg-ui-inset py-3 pl-4 pr-12 text-base" />
                    <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                        onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-ui-muted">
                        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                </div>
            </div>
            {error && <p role="alert" className="text-sm font-medium text-ui-error-text">{error}</p>}
            <button type="submit" className="auth-primary" disabled={loading}>
                {loading && <Loader2 aria-hidden="true" size={18} className="animate-spin" />}
                {loading ? 'Signing in…' : 'Sign in'}
            </button>
        </form>
        <p className="mt-6 text-center text-sm text-ui-muted">New to Chapuu?{' '}
            <Link to="/register" replace state={state} className="font-semibold text-ui-text underline underline-offset-4">Create an account</Link>
        </p>
    </section>;
}
