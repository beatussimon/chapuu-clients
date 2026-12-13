import { useAvailability } from './useBillingLive';
import { useEffect, useState } from 'react';
import apiClient from '../api/client';
import type { Category, Product, Store } from '../types';

export type SearchProduct = Product & { store_id: number; store_is_open?: boolean };
export type SearchChoice = { is_business?: boolean; store_name?: string; store_is_business?: boolean; id: number | string; name: string; kind: 'store' | 'product' | 'category' };
export type Matches = { products: SearchProduct[]; stores: Store[]; categories: Category[] };

const empty: Matches = { products: [], stores: [], categories: [] };
const pageSize = 15;

function merge<T extends { id: number | string }>(previous: T[], next: T[] = []) {
    return [...new Map([...previous, ...next].map(item => [item.id, item])).values()];
}

type Page = { matches: Matches; hasMore: boolean; error: boolean; offset: number; key: string };

export function useCatalogSearch(key: string) {
    const [page, setPage] = useState<Page>();
    const [request, setRequest] = useState({ key: '', offset: 0, revision: 0 });
    useEffect(() => {
        const restart = () => setRequest(last => ({ key, offset: 0, revision: last.revision + 1 }));
        window.addEventListener('chapuu:availability', restart);
        return () => window.removeEventListener('chapuu:availability', restart);
    }, [key]);
    const current = page?.key === key ? page : undefined;
    // Only append a later page if the preceding results for this query still exist.
    const offset = current && request.key === key ? request.offset : 0;

    useEffect(() => {
        if (!key) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const { data } = await apiClient.get('/search/', {
                    params: { ...JSON.parse(key), offset, limit: pageSize },
                    signal: controller.signal,
                });
                if (controller.signal.aborted) return;
                if (!data?.results) throw new Error('Search unavailable');
                const rows: Partial<Matches> = data.results;
                setPage(last => {
                    const base = offset && last?.key === key ? last.matches : empty;
                    return {
                        key, offset, error: false,
                        matches: {
                            products: merge(base.products, rows.products),
                            stores: merge(base.stores, rows.stores),
                            categories: merge(base.categories, rows.categories),
                        },
                        hasMore: Boolean(data.next) && Object.values(rows).some(group => group.length >= pageSize),
                    };
                });
            } catch {
                if (!controller.signal.aborted) setPage(last => ({
                    key, offset, matches: offset && last?.key === key ? last.matches : empty, error: true, hasMore: false,
                }));
            }
        }, offset ? 0 : 230);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [key, offset, request.revision]);

    const load = (start: number) => {
        if (current?.error) setPage(start ? { ...current, error: false, offset: start - pageSize } : undefined);
        setRequest({ key, offset: start, revision: request.revision + 1 });
    };
    return {
        matches: current?.matches ?? empty,
        pending: Boolean(key) && current?.offset !== offset,
        error: current?.error,
        hasMore: current?.hasMore,
        loadMore: () => load(offset + pageSize),
        retry: () => load(offset),
        resetPage: () => setRequest({ key: '', offset: 0, revision: 0 }),
    };
}

export function useSearchSuggestions() {
    const availability = useAvailability();
    const [suggestions, setSuggestions] = useState<{ trends: SearchChoice[]; popular: SearchChoice[]; categories: Category[] }>();
    useEffect(() => {
        const controller = new AbortController();
        const config = { signal: controller.signal };
        Promise.allSettled([
            apiClient.get('/search/trending/', config),
            apiClient.get('/stats/billboard/', config),
            apiClient.get('/categories/', config),
        ]).then(([trends, popular, categories]) => {
            if (controller.signal.aborted) return;
            const list = categories.status === 'fulfilled' ? categories.value.data : [];
            const items = popular.status === 'fulfilled' ? popular.value.data.trending_items ?? [] : [];
            setSuggestions({
                trends: trends.status === 'fulfilled' ? trends.value.data.results ?? [] : [],
                popular: items.slice(0, 6).map((p: Product) => ({ id: p.id, name: p.name, kind: 'product' })),
                categories: (list?.results ?? list ?? []).slice(0, 8),
            });
        });
        return () => controller.abort();
    }, [availability]);
    return suggestions;
}
