import { disposeSocket } from '../utils/liveSocket';
import { useEffect, useState } from 'react';
import { getWebSocketURL } from '../api/client';
import { useAppStore } from '../store/useStore';

// The socket carries invalidations only. HTTP remains authoritative for access and prices.
export function useBillingLive(token, workspaceKey) {
    useEffect(() => {
        let socket, retry, billing, catalog, stopped = false, disconnected = false;
        let delay = 1000;
        function refreshBilling() {
            clearTimeout(billing);
            billing = setTimeout(() => {
                const state = useAppStore.getState();
                if (state.token !== token) return;
                if (state.userRole === 'SELLER' || state.currentUser?.billing_paused) state.refreshUserRole();
                window.dispatchEvent(new Event('chapuu:billing'));
            }, 120);
        }
        function refreshCatalog() {
            clearTimeout(catalog);
            catalog = setTimeout(() => window.dispatchEvent(new Event('chapuu:availability')), 180);
        }
        function connect() {
            if (stopped) return;
            socket = new WebSocket(getWebSocketURL('/ws/billing/'));
            socket.onmessage = event => {
                const { type } = JSON.parse(event.data);
                if (stopped || useAppStore.getState().token !== token) return;
                if (type === 'access_revoked' && token) {
                    useAppStore.getState().clearAuth(true);
                }
                if (type === 'access_changed') {
                    useAppStore.getState().refreshUserRole();
                    window.dispatchEvent(new Event('chapuu:agreement'));
                }
                if (type === 'directory_changed') window.dispatchEvent(new Event('chapuu:directory'));
                if (type === 'team') window.dispatchEvent(new Event('chapuu:team'));
                if (type === 'payment_numbers') window.dispatchEvent(new Event('chapuu:payment-numbers'));
                if (type === 'billing') refreshBilling();
                if (type === 'availability') refreshCatalog();
            };
            socket.onopen = () => {
                delay = 1000;
                if (token) useAppStore.getState().refreshUserRole();
                if (disconnected) {
                    window.dispatchEvent(new Event('chapuu:directory'));
                    window.dispatchEvent(new Event('chapuu:team'));
                    refreshBilling();
                    refreshCatalog();
                    disconnected = false;
                }
            };
            socket.onclose = () => {
                if (stopped) return;
                disconnected = true;
                retry = setTimeout(connect, delay);
                delay = Math.min(delay * 2, 30000);
            };
        }
        retry = setTimeout(connect, 0);
        return () => {
            stopped = true;
            clearTimeout(retry);
            clearTimeout(billing);
            clearTimeout(catalog);
            disposeSocket(socket);
        };
    }, [token, workspaceKey]);
}

export function useAvailability() {
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const reload = () => setRevision(n => n + 1);
        window.addEventListener('chapuu:availability', reload);
        return () => window.removeEventListener('chapuu:availability', reload);
    }, []);
    return revision;
}
