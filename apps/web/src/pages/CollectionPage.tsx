import { useAvailability } from '../hooks/useBillingLive';
import { useOpenProduct } from '../hooks/useOpenProduct';
import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { Navigate, useLocation as useRoute, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import apiClient from '../api/client';
import { BrowseTools, filterValues } from '../components/BrowseTools';
import { DiscoveryProducts, responsiveProductColumns } from '../components/DiscoveryCards';
import { useLocation } from '../hooks/useLocation';
import type { Product } from '../types';

export const collectionLabels = { quick: 'Quick Bites', popular: 'Popular Dishes', rated: 'Highly Rated' };
const pageSize = 16;
type Collection = keyof typeof collectionLabels;

export default function CollectionPage() {
    const { collection } = useParams();
    if (!collection || !Object.prototype.hasOwnProperty.call(collectionLabels, collection)) return <Navigate to="/" replace />;
    return <CollectionList key={collection} collection={collection as Collection} />;
}

function CollectionList({ collection }: { collection: Collection }) {
    const route = useRoute();
    const navigate = useNavigate();
    const [params, setParams] = useSearchParams();
    const { hasLocation, location, radius } = useLocation();
    const openProduct = useOpenProduct();
    const availability = useAvailability();
    const [retry, setRetry] = useState(0);
    const requested = Number(params.get('page'));
    const page = Number.isSafeInteger(requested) && requested > 0 ? requested : 1;
    const request = JSON.stringify({
        collection, page, page_size: pageSize, ...filterValues(params),
        ...(hasLocation ? { lat: location.lat, lng: location.lng, radius: radius || 15 } : {}),
    });
    const [data, setData] = useState<{ request: string; results: Product[]; count: number; failed?: boolean }>();
    const current = data?.request === request ? data : undefined;
    const pages = Math.ceil((current?.count || 0) / pageSize);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        apiClient.get('/stats/billboard/', { signal, params: JSON.parse(request) })
            .then(({ data }) => {
                if (signal.aborted) return;
                if (!Array.isArray(data.results)) throw new Error('Invalid page');
                setData({ request, results: data.results, count: data.count });
            })
            .catch(error => {
                if (signal.aborted) return;
                if (page > 1 && error.response?.status === 404) {
                    setParams(previous => { const next = new URLSearchParams(previous); next.delete('page'); return next; }, { replace: true, state: route.state });
                } else setData({ request, failed: true, results: [], count: 0 });
            });
        return () => controller.abort();
    }, [request, retry, availability]);

    useEffect(() => { window.scrollTo(0, 0); }, [page, collection]);
    const go = (number: number) => {
        const next = new URLSearchParams(params);
        if (number <= 1) next.delete('page');
        else next.set('page', String(number));
        setParams(next, { replace: true, state: route.state });
    };
    const back = () => route.state?.fromHome ? navigate(-1) : navigate('/', { replace: true });
    return <div className="mx-auto max-w-7xl space-y-5 pb-8 lg:-mt-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
                <button type="button" aria-label="Back to home" className="grid size-11 place-items-center rounded-full hover:bg-ui-inset" onClick={back}>
                    <ArrowLeft size={20} />
                </button>
                <div>
                    <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{collectionLabels[collection]}</h1>
                    <p className="text-sm text-ui-muted" aria-live="polite">
                        {current && !current.failed && current.count.toLocaleString() + (current.count === 1 ? ' product' : ' products')}
                        {hasLocation && ((current && !current.failed ? ' · ' : '') + location.name + ' · ' + (radius || 15) + ' km')}
                    </p>
                </div>
            </div>
            <BrowseTools collection refresh={() => go(1)} />
        </div>
        {!current ? <div role="status" aria-label="Loading collection" className={'grid grid-cols-2 gap-x-3 gap-y-5 lg:gap-x-5 ' + responsiveProductColumns}>
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-square rounded-xl bg-ui-inset motion-safe:animate-pulse" />)}
        </div> : current.failed ? <div role="alert">Unable to load this collection.
            <button className="min-h-11 px-3 font-semibold" onClick={() => { setData(undefined); setRetry(value => value + 1); }}>Try again</button>
        </div> : current.count === 0 ? <p className="py-12 text-center text-ui-muted">No products match this collection in your area. Try a different location or filter.</p>
        : <DiscoveryProducts items={current.results} shelf={collection} onSelect={openProduct} />}
        {pages > 1 && <nav aria-label="Collection pages" className="flex flex-wrap items-center justify-center gap-1 py-3">
            <button type="button" aria-label="Previous page" disabled={page === 1} onClick={() => go(page - 1)}
                className="grid size-11 place-items-center rounded-full hover:bg-ui-inset disabled:opacity-30"><ChevronLeft size={18} /></button>
            <label className="flex items-center gap-2 text-sm font-medium sm:hidden">
                Page
                <select value={page} onChange={event => go(Number(event.target.value))} aria-label="Go to page"
                    className="min-h-11 rounded-full bg-ui-inset px-3 tabular-nums">
                    {Array.from({ length: pages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
                of {pages}
            </label>
            {Array.from(new Set([1, page - 1, page, page + 1, pages])).filter(n => n >= 1 && n <= pages)
                .map((n, i, list) => <span key={n} className="hidden items-center sm:flex">
                    {i > 0 && n - list[i - 1] > 1 && <span aria-hidden="true">…</span>}
                    <button type="button" onClick={() => go(n)} aria-label={'Page ' + n} aria-current={page === n ? 'page' : undefined}
                        className="grid size-10 place-items-center rounded-full text-sm font-semibold hover:bg-ui-inset aria-[current=page]:bg-ui-primary aria-[current=page]:text-ui-on-primary">{n}</button>
                </span>)}
            <button type="button" aria-label="Next page" disabled={page === pages} onClick={() => go(page + 1)}
                className="grid size-11 place-items-center rounded-full hover:bg-ui-inset disabled:opacity-30"><ChevronRight size={18} /></button>
        </nav>}
    </div>;
}
