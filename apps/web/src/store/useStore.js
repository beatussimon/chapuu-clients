import { lineKey, mergeCart, validOptions } from '../utils/productOptions';
import toast from 'react-hot-toast';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { withLocation } from '../utils/branchSelection';
import apiClient, { BACKEND_URL } from '../api/client';

let profileRevision = 0;

export const useAppStore = create(
    persist(
        (set, get) => ({
            cart: [],
            addToCart: (product, quantity = 1, store = null, selected_options = {}, previous) => {
                let added = false;
                set(state => {
                    const item = { product, quantity, store: store ?? state.selectedStore, selected_options };
                    const cart = mergeCart(Array.isArray(state.cart) ? state.cart : [], item, previous);
                    if (!cart) {
                        toast.error(!validOptions(product, selected_options)
                            ? 'Review the choices for ' + product.name
                            : 'Check the available quantity for ' + product.name);
                        return state;
                    }
                    added = true;
                    return { cart };
                });
                return added;
            },
            removeFromCart: (productId) => set((state) => ({
                cart: (Array.isArray(state.cart) ? state.cart : []).filter(item => lineKey(item) !== productId)
            })),
            clearCart: () => set({ cart: [] }),
            clearStoreCart: (storeId) => set((state) => ({
                cart: (Array.isArray(state.cart) ? state.cart : []).filter(item => item.store?.id !== storeId)
            })),
            updateQuantity: (productId, qty) => set((state) => {
                const safeCart = Array.isArray(state.cart) ? state.cart : [];
                if (qty < 1) return { cart: safeCart.filter(item => lineKey(item) !== productId) };
                const item = safeCart.find(i => lineKey(i) === productId);
                if (!item) return state;
                const cart = mergeCart(safeCart, { ...item, quantity: qty }, item);
                if (!cart) toast.error('Check the available quantity and options for ' + item.product.name);
                return cart ? { cart } : state;
            }),

            // Auth
            token: null,
            userRole: null,

            login: async (username, password) => {
                ++profileRevision;
                // 1. CLEAN SLATE
                localStorage.removeItem('access_token');
                localStorage.removeItem('refresh_token');
                
                // 2. NUCLEAR OPTION: Use native browser FETCH to bypass ALL axios logic/interceptors
                const response = await fetch(`${BACKEND_URL}/api/token/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ username, password })
                });

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.detail || errorData.error || 'Invalid credentials');
                }

                const data = await response.json();
                const { access, refresh } = data;

                localStorage.setItem('access_token', access);
                localStorage.setItem('refresh_token', refresh);

                // 3. Fetch role and profile (using main client is safe now)
                let role;
                let favorites = [];
                let userData = null;
                try {
                    const meRes = await apiClient.get('/auth/users/me/');
                    userData = meRes.data;
                    if (!userData.role) throw new Error('Missing account role');
                    role = userData.role;
                    const rawFavorites = userData.favorite_stores || [];
                    favorites = rawFavorites.map(s => typeof s === 'object' ? s.id : s);
                } catch {
                    if (localStorage.getItem('access_token') === access) get().clearAuth();
                    throw new Error('Could not load your workspace. Sign in again.');
                }

                set({ signedOut: false, token: access, userRole: role, savedStores: favorites, currentUser: userData });
                return role;
            },

            clearAuth: (signedOut = false) => {
                ++profileRevision;
                localStorage.removeItem('access_token');
                localStorage.removeItem('refresh_token');
                set({ signedOut, token: null, userRole: null, currentUser: null, savedStores: [], activeReservation: null, selectedStore: null });
            },

            currentUser: null,
            setCurrentUser: (user) => set({ currentUser: user }),

            refreshUserRole: async () => {
                const request = ++profileRevision;
                const token = localStorage.getItem('access_token');
                if (!token) return;
                try {
                    const res = await fetch(`${BACKEND_URL}/api/auth/users/me/`, {
                        headers: { Authorization: `Bearer ${token}` }
                    });
                    const current = () => request === profileRevision && token === localStorage.getItem('access_token') && token === get().token;
                    if (!current()) return;
                    if (res.status === 401 || res.status === 403) {
                        get().clearAuth(true);
                        return;
                    }
                    if (res.ok) {
                        const data = await res.json();
                        if (!current() || !data.role) return;
                        const changed = data.role !== get().userRole || data.employed_store !== get().currentUser?.employed_store;
                        const rawFavorites = data.favorite_stores || [];
                        const favorites = rawFavorites.map(s => typeof s === 'object' ? s.id : s);
                        set({ 
                            ...(changed ? { activeReservation: null, selectedStore: null } : {}),
                            userRole: data.role,
                            savedStores: favorites,
                            currentUser: data
                        });
                    }
                } catch (e) {
                    console.error("Failed to refresh user role", e);
                }
            },

            // Multi-Vendor
            selectedStore: null,
            setSelectedStore: (store) => set({ selectedStore: store }),

            // Reservations
            activeReservation: null,
            setActiveReservation: (resId) => set({ activeReservation: resId }),
            clearActiveReservation: () => set({ activeReservation: null }),

            currencyPreference: 'auto',
            setCurrencyPreference: (currencyPreference) => set({ currencyPreference }),

            // Location Slice
            userLocation: { lat: null, lng: null, name: null, granted: false },
            locationRadius: null,
            setUserLocation: (loc) => set((state) => ({
                userLocation: { ...state.userLocation, ...loc }
            })),
            setLocationRadius: (radius) => set({ locationRadius: radius }),
            clearUserLocation: () => set({
                userLocation: { lat: null, lng: null, name: null, granted: false }
            }),

            // Favorites Slice
            savedStores: [],
            toggleSaveStore: (storeId) => {
                const token = localStorage.getItem('access_token');
                if (!token) return;

                let isCurrentlySaved = false;
                // Optimistic UI update
                set((state) => {
                    const safeSaved = Array.isArray(state.savedStores) ? state.savedStores : [];
                    isCurrentlySaved = safeSaved.includes(storeId);
                    if (isCurrentlySaved) {
                        return { savedStores: safeSaved.filter(id => id !== storeId) };
                    }
                    return { savedStores: [...safeSaved, storeId] };
                });
                
                // Background API Sync
                let syncPromise;
                if (isCurrentlySaved) {
                    syncPromise = apiClient.delete(`/auth/users/me/favorites/?store_id=${storeId}`);
                } else {
                    syncPromise = apiClient.post('/auth/users/me/favorites/', { store_id: storeId });
                }
                syncPromise.catch(err => {
                    if (token !== localStorage.getItem('access_token')) return;
                    console.error("Failed to sync favorite to backend", err);
                    // Revert optimistic update on failure
                    set((state) => {
                        const safeSaved = Array.isArray(state.savedStores) ? state.savedStores : [];
                        if (isCurrentlySaved) {
                            // Put it back if we removed it
                            const alreadyInList = safeSaved.includes(storeId);
                            return { savedStores: alreadyInList ? safeSaved : [...safeSaved, storeId] };
                        } else {
                            // Remove it if we added it
                            return { savedStores: safeSaved.filter(id => id !== storeId) };
                        }
                    });
                });
            }
        }),
        {
            name: 'chapuu-storage',
            partialize: (state) => ({
                token: state.token,
                userRole: state.userRole,
                cart: state.cart,
                selectedStore: state.selectedStore,
                activeReservation: state.activeReservation,
                userLocation: state.userLocation,
                locationRadius: state.locationRadius,
                currencyPreference: state.currencyPreference,
                savedStores: state.savedStores,
                currentUser: state.currentUser
            }),
        }
    )
);

apiClient.interceptors.request.use(config =>
    withLocation(config, useAppStore.getState().currentUser, sessionStorage));
