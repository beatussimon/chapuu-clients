import { useState } from 'react';
import { Heart, Plus } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import type { Product, CartItem } from '../types';

export function ProductFavorite({ product, toolbar = false }: { product: Product; toolbar?: boolean }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [pending, setPending] = useState(false);
    const saved = useAppStore(state => !!state.currentUser?.favorite_products?.includes(product.id));
    async function toggle() {
        const { token } = useAppStore.getState();
        if (!token) return navigate('/login', { state: { from: location } });
        setPending(true);
        try {
            const url = '/products/' + (product.public_id ?? product.id) + '/favorite/';
            if (saved) await apiClient.delete(url);
            else await apiClient.put(url);
            useAppStore.setState(state => {
                if (state.token !== token) return state;
                const ids = (state.currentUser?.favorite_products ?? []).filter((id: number) => id !== product.id);
                if (!saved) ids.push(product.id);
                return { currentUser: { ...state.currentUser, favorite_products: ids } };
            });
        } catch {
            toast.error('Could not update favorites. Try again.');
        } finally {
            setPending(false);
        }
    }
    return <button type="button" disabled={pending} onClick={toggle} aria-pressed={saved}
        aria-label={'Favorite ' + product.name}
        className={'grid place-items-center rounded-full disabled:opacity-60 ' +
            (toolbar ? 'ml-auto size-11 hover:bg-ui-inset' : 'absolute right-2 top-2 z-10 size-9 bg-black/60 text-white')}>
        <Heart size={toolbar ? 21 : 18} className={saved ? 'fill-rose-500 text-rose-500' : ''} />
    </button>;
}

export function QuickAdd({ product, onSelect }: { product: Product; onSelect: (product: Product) => void }) {
    const [pending, setPending] = useState(false);
    const count = useAppStore(state => state.cart.reduce((sum: number, item: CartItem) =>
        item.product.id === product.id ? sum + item.quantity : sum, 0));
    const choose = product.has_options || !!product.options?.length;
    async function add() {
        if (choose) return onSelect(product);
        setPending(true);
        try {
            const { data: fresh } = await apiClient.get('/products/' + (product.public_id ?? product.id) + '/');
            const seller = fresh.store_id ?? fresh.store;
            if (!seller || fresh.id !== product.id || fresh.options?.length || !fresh.is_active ||
                fresh.computed_is_available === false || Number(fresh.price) !== Number(product.price)) {
                return onSelect(product);
            }
            const { data: store } = await apiClient.get('/stores/' + seller + '/');
            if (store.id !== seller || store.is_open === false ||
                !useAppStore.getState().addToCart(fresh, 1, store)) onSelect(product);
        } catch {
            onSelect(product);
        } finally {
            setPending(false);
        }
    }
    return <button type="button" disabled={pending} aria-label={(choose ? 'Choose options for ' : 'Add ') + product.name}
        onClick={add} className="relative inline-flex min-h-9 items-center gap-1 rounded-full bg-emerald-700 px-2.5 text-xs font-semibold text-white hover:bg-emerald-800">
        <Plus size={14} /><span aria-live="polite">{pending ? 'Adding...' : choose ? 'Choose' : count ? count + ' in cart' : 'Add'}</span>
    </button>;
}
