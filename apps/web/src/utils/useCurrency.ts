import { useCallback, useEffect, useSyncExternalStore } from 'react';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';

export interface Currency {
    code: string;
    symbol: string;
    rate_to_base: string;
    is_default?: boolean;
}

export const region = [
    ['TZ', 'Tanzania', 'TZS', 'TSh'],
    ['KE', 'Kenya', 'KES', 'KSh'],
    ['UG', 'Uganda', 'UGX', 'USh'],
    ['RW', 'Rwanda', 'RWF', 'RWF'],
    ['BI', 'Burundi', 'BIF', 'BIF'],
    ['CD', 'Democratic Republic of the Congo', 'CDF', 'CDF'],
    ['SS', 'South Sudan', 'SSP', 'SSP'],
    ['SO', 'Somalia', 'SOS', 'SOS'],
    ['ET', 'Ethiopia', 'ETB', 'ETB'],
];

const base: Currency = { code: 'TZS', symbol: 'TSh', rate_to_base: '1', is_default: true };
const listeners = new Set<() => void>();
let state = { currencies: [base], ready: false, date: '' };
let expires = 0;
let fetching = false;
const snapshot = () => state;
function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

async function loadRates() {
    if (fetching || Date.now() < expires) return;
    fetching = true;
    try {
        const { data } = await apiClient.get('/currencies/regional/');
        const currencies = [base];
        for (const [, , code, symbol] of region.slice(1)) {
            const multiplier = Number(data.per_tzs?.[code]);
            if (Number.isFinite(multiplier) && multiplier > 0) {
                currencies.push({ code, symbol, rate_to_base: String(1 / multiplier) });
            }
        }
        state = { currencies, ready: true, date: data.date || '' };
    } catch {
        state = { currencies: [base], ready: true, date: '' };
    } finally {
        fetching = false;
        expires = Date.now() + (state.date ? 3600000 : 60000);
        listeners.forEach(listener => listener());
    }
}

function display(amount: number | string | null | undefined, currency: Currency) {
    const price = Number(amount) / Number(currency.rate_to_base);
    const decimals = ['KES', 'ETB', 'CDF', 'SSP'].includes(currency.code) ? 2 : 0;
    return currency.symbol + ' ' + (Number.isFinite(price) ? price : 0).toLocaleString(undefined, {
        minimumFractionDigits: decimals, maximumFractionDigits: decimals,
    });
}

function localCode(location: { country?: string; countryCode?: string } | null) {
    const code = location?.countryCode?.toUpperCase();
    const name = location?.country?.trim().toLowerCase();
    return region.find(([iso]) => iso === code)?.[2] ||
        region.find(([iso, country]) => country.toLowerCase() === name || iso.toLowerCase() === name)?.[2] || 'TZS';
}

export function useCurrency(mode?: 'base') {
    const detected = useAppStore(s => localCode(s.userLocation));
    const preference = useAppStore(s => s.currencyPreference || 'auto');
    const requested = mode === 'base' ? 'TZS' : preference === 'auto' ? detected : preference;
    const { currencies, ready, date } = useSyncExternalStore(subscribe, snapshot);
    const defaultCurrency = currencies.find(c => c.code === requested) || base;
    useEffect(() => {
        if (requested === 'TZS') return;
        loadRates();
        window.addEventListener('focus', loadRates);
        return () => window.removeEventListener('focus', loadRates);
    }, [requested]);
    const formatPrice = useCallback((amount: number | string | null | undefined, code?: string) =>
        display(amount, code ? currencies.find(c => c.code === code) || base : defaultCurrency),
    [currencies, defaultCurrency]);
    return { currencies, defaultCurrency, formatPrice, ready: requested === 'TZS' || ready,
        preference, requested, detected, date };
}

// Static calls are seller operations and use the ledger amount.
export function formatPriceStatic(amount: number | string | null | undefined) {
    return display(amount, base);
}
