import { useState, useEffect, useCallback } from 'react';
import apiClient from '../api/client';

export interface Currency {
    code: string;
    symbol: string;
    rate_to_base: string;
    is_default?: boolean;
}

let _currencyCache: Currency[] | null = null;
let _fetchPromise: Promise<Currency[]> | null = null;

export function useCurrency() {
    const [currencies, setCurrencies] = useState<Currency[]>(_currencyCache || []);
    const [ready, setReady] = useState(!!_currencyCache);

    useEffect(() => {
        if (_currencyCache) {
            setCurrencies(_currencyCache);
            setReady(true);
            return;
        }

        if (!_fetchPromise) {
            _fetchPromise = apiClient.get('/currencies/')
                .then(res => {
                    const data = Array.isArray(res.data) ? res.data : [];
                    _currencyCache = data;
                    return data;
                })
                .catch(err => {
                    console.error("Failed to load currencies", err);
                    _fetchPromise = null;
                    const fallback: Currency[] = [{ code: 'TZS', symbol: 'TSh', rate_to_base: '1.000000', is_default: true }];
                    return fallback;
                });
        }

        let isMounted = true;
        _fetchPromise.then(data => {
            if (isMounted) {
                const safeData = Array.isArray(data) ? data : [];
                setCurrencies(safeData);
                setReady(true);
            }
        });

        return () => { isMounted = false; };
    }, []);

    const currenciesArray = Array.isArray(currencies) ? currencies : [];
    const defaultCurrency: Currency = currenciesArray.find(c => c.is_default) || currenciesArray[0] || { code: 'TZS', symbol: 'TSh', rate_to_base: '1.000000' };

    const formatPrice = useCallback((amount: number | string | null | undefined, currencyCode?: string): string => {
        const num = Number(amount);
        if (isNaN(num)) return `${defaultCurrency.symbol} 0`;

        const target = currencyCode
            ? currenciesArray.find(c => c.code === currencyCode)
            : defaultCurrency;

        if (!target) return `TSh ${num.toLocaleString()}`;

        const rate = Number(target.rate_to_base);
        const converted = rate > 0 ? num / rate : num;
        const decimals = rate >= 10 ? 2 : 0;

        return `${target.symbol} ${converted.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        })}`;
    }, [currencies, defaultCurrency]);

    return { currencies, defaultCurrency, formatPrice, ready };
}

export function formatPriceStatic(amount: number | string | null | undefined): string {
    const num = Number(amount);
    if (isNaN(num)) return 'TSh 0';

    if (_currencyCache) {
        const def = _currencyCache.find(c => c.is_default) || _currencyCache[0];
        if (def) {
            const rate = Number(def.rate_to_base);
            const converted = rate > 0 ? num / rate : num;
            const decimals = rate >= 10 ? 2 : 0;
            return `${def.symbol} ${converted.toLocaleString(undefined, {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals
            })}`;
        }
    }

    return `TSh ${num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}
