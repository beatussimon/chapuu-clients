import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import apiClient from '../api/client';

const emptyPage = { metadata: null, items: [], count: null, page: 0, hasMore: false, error: null, isLoadingMore: false };

export default function useInfiniteScroll(endpoint, params = {}, enabled = true) {
    const [result, setResult] = useState(null);
    const [revision, setRevision] = useState(0);
    const activeRequest = useRef(null);
    const paramsKey = JSON.stringify(params);
    const query = useMemo(() => ({ endpoint, paramsKey, revision, enabled }), [endpoint, paramsKey, revision, enabled]);

    const fetchPage = useCallback((request, page, previous = emptyPage) => {
        const { query, controller } = request;
        request.pending = true;

        apiClient.get(query.endpoint, {
            params: { ...JSON.parse(query.paramsKey), page },
            signal: controller.signal,
        }).then(({ data }) => {
            if (controller.signal.aborted) return;

            const { results, ...metadata } = Array.isArray(data) ? { results: data } : data ?? {};
            const items = Array.isArray(results) ? results : [];
            setResult({
                query,
                page,
                items: [...previous.items, ...items],
                metadata: page === 1 ? metadata : previous.metadata,
                count: data?.count ?? previous.items.length + items.length,
                hasMore: Boolean(data?.next),
                error: null,
                isLoadingMore: false,
            });
        }).catch(error => {
            if (controller.signal.aborted) return;

            // DRF uses 404 for an out-of-range page.
            const failure = page > 1 && error.response?.status === 404 ? null : error;
            setResult({ ...previous, query, hasMore: false, error: failure, isLoadingMore: false });
        }).finally(() => {
            request.pending = false;
        });
    }, []);

    useEffect(() => {
        if (!query.enabled) return;
        const request = { query, controller: new AbortController(), pending: false };
        activeRequest.current = request;
        fetchPage(request, 1);

        return () => {
            request.controller.abort();
            activeRequest.current = null;
        };
    }, [query, fetchPage]);

    const current = enabled && result?.query === query ? result : emptyPage;
    const loadMore = useCallback(() => {
        const request = activeRequest.current;
        if (request?.query === query && !request.pending && current.hasMore) {
            setResult({ ...current, isLoadingMore: true });
            fetchPage(request, current.page + 1, current);
        }
    }, [query, current, fetchPage]);

    const refresh = useCallback(() => {
        setRevision(previous => previous + 1);
    }, []);

    return {
        items: current.items,
        count: current.count,
        metadata: current.metadata,
        loadMore,
        hasMore: current.hasMore,
        isLoading: enabled && current === emptyPage,
        isLoadingMore: current.isLoadingMore,
        error: current.error,
        refresh,
    };
}
