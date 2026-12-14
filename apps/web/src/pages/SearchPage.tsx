import { useLanguage } from '../useLanguage';
import { RowsSkeleton } from '../components/LoadingSkeleton';
import { storePath } from '../utils/publicLinks';
import { StoreName } from '../components/SellerBadge';
import { useOpenProduct } from '../hooks/useOpenProduct';
import { createPortal } from 'react-dom';
import { useRef, useState } from 'react';
import { useLocation as useRoute, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpLeft, Check, Clock, MapPin, Search, SlidersHorizontal, TrendingUp, X } from 'lucide-react';
import { useLocation } from '../hooks/useLocation';
import { useCatalogSearch, useSearchSuggestions, type SearchChoice, type SearchProduct } from '../hooks/useCatalogSearch';
import { readSearches, rememberSearch, clearSearches } from '../utils/searchHistory';
import { useCurrency } from '../utils/useCurrency';
import { useAppStore } from '../store/useStore';
import apiClient from '../api/client';
import SearchResults from '../components/SearchResults';
import type { Category, Store } from '../types';
import './SearchPage.css';

const filters = ['diet', 'store_type', 'is_open', 'max_price', 'max_prep', 'min_rating', 'sort'] as const;
const kinds = { product: 'Product', store: 'Place', category: 'Category' };

function recordChoice({ id, kind }: SearchChoice) {
    // Send only the selected catalog reference. Typed text stays out of the trend counters.
    apiClient.post('/search/trending/', { id: Number(id), kind }).catch(() => undefined);
}

export default function SearchPage({ onChooseLocation, searchHost }: { onChooseLocation: () => void; searchHost: HTMLElement | null }) {
    const { text: localize, t } = useLanguage();
    const [params, setParams] = useSearchParams();
    const { location, radius, hasLocation, setRadius } = useLocation();
    const navigate = useNavigate();
    const { setSelectedStore } = useAppStore();
    const { formatPrice } = useCurrency();
    const input = useRef<HTMLInputElement>(null);
    const [recent, setRecent] = useState(readSearches);
    const [editing, setEditing] = useState(!params.get('q'));
    const route = useRoute();
    const [open, setOpen] = useState(Boolean(route.state?.showFilters));
    const [active, setActive] = useState(-1);
    const openProduct = useOpenProduct();
    const suggestions = useSearchSuggestions();
    const text = params.get('q') || '';
    const query = text.trim();
    const count = filters.filter(key => params.has(key)).length + Number(Boolean(hasLocation && radius));
    const type = params.get('type') || 'all';
    const exploring = Boolean(query || count || type !== 'all');
    const request = {
        q: query, type,
        ...Object.fromEntries(filters.filter(key => params.has(key)).map(key => [key, params.get(key)])),
        ...(hasLocation ? { lat: location?.lat, lng: location?.lng, radius: radius ?? 0 } : {}),
    };
    const { matches, pending, error, retry, hasMore, loadMore, resetPage } = useCatalogSearch(exploring ? JSON.stringify(request) : '');
    const { products, stores, categories } = matches;
    const empty = !products.length && !stores.length && !categories.length;
    const choices: SearchChoice[] = [
        ...products.slice(0, 4).map(product => ({ ...product, kind: 'product' as const })),
        ...stores.slice(0, 3).map(store => ({ ...store, kind: 'store' as const })),
        ...categories.slice(0, 2).map(category => ({ ...category, kind: 'category' as const })),
    ].sort((a, b) => Number(b.name.toLowerCase().startsWith(query.toLowerCase())) - Number(a.name.toLowerCase().startsWith(query.toLowerCase()))).slice(0, 5);
    const showChoices = editing && query && !open && choices.length > 0;
    const popular = suggestions?.trends.length ? suggestions.trends : suggestions?.popular ?? [];
    const back = () => window.history.state?.idx ? navigate(-1) : navigate('/');

    function change(values: Record<string, string>) {
        const next = new URLSearchParams(params);
        for (const [key, value] of Object.entries(values)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        if (next.has('max_price') || next.has('max_prep')) next.set('type', 'products');
        resetPage();
        setActive(-1);
        setParams(next, { replace: true });
    }
    function reset() {
        if (hasLocation && radius) setRadius(null);
        change({ diet: '', sort: '', type: '', store_type: '', is_open: '', min_rating: '', max_price: '', max_prep: '' });
    }
    function search(term: string) {
        const value = term.trim();
        if (value) setRecent(rememberSearch(value));
        if (!value && !exploring) return;
        const next = new URLSearchParams(params);
        next.set('q', value);
        navigate('/?' + next, { replace: true });
    }
    function picked(choice: SearchChoice) {
        recordChoice(choice);
        setRecent(rememberSearch(choice.name));
    }
    function selectStore(store: Store) {
        picked({ ...store, kind: 'store' });
        setSelectedStore(store);
        navigate(storePath(store));
    }
    function selectProduct(product: SearchProduct) {
        picked({ ...product, kind: 'product' });
        openProduct(product);
    }
    function selectCategory(category: Category) {
        picked({ ...category, kind: 'category' });
        navigate('/?category=' + encodeURIComponent(category.name), { replace: true });
    }
    function complete(choice: SearchChoice) {
        if (choice.kind === 'store') return selectStore(stores.find(s => s.id === choice.id)!);
        if (choice.kind === 'product') return selectProduct(products.find(p => p.id === choice.id)!);
        selectCategory(categories.find(c => c.id === choice.id)!);
    }
    function toggle(key: typeof filters[number], value: string, label: string) {
        const selected = params.get(key) === value;
        return <button key={key + value} className="search-chip" aria-pressed={selected}
            onClick={() => change({ [key]: selected ? '' : value })}>{selected && <Check size={15} />}{label}</button>;
    }

    const controls = (
        <div className="flex items-center gap-1">
            <button className="search-icon" aria-label="Close search" onClick={back}><ArrowLeft size={21} /></button>
            <form role="search" className="search-field" onSubmit={e => {
                e.preventDefault();
                if (showChoices && choices[active]) complete(choices[active]);
                else search(text);
            }}>
                <Search className="shrink-0 text-ui-muted" size={18} />
                <input ref={input} type="text" role="combobox" enterKeyHint="search" maxLength={255}
                    autoComplete="off" autoFocus={!query && !open} aria-autocomplete="list" aria-label="Search meals and places"
                    aria-expanded={Boolean(showChoices)} aria-controls={showChoices ? 'suggestions' : undefined}
                    aria-activedescendant={showChoices && choices[active] ? 'suggestion-' + active : undefined}
                    className="min-w-0 flex-1 h-11 bg-transparent text-base focus-visible:outline-none"
                    placeholder={t('searchHint')} value={text}
                    onFocus={() => { setEditing(true); setOpen(false); }}
                    onChange={e => { change({ q: e.target.value }); setEditing(true); }}
                    onKeyDown={e => {
                        if (e.nativeEvent.isComposing) return;
                        if (e.key === 'Escape') {
                            if (showChoices) setEditing(false);
                            else back();
                        }
                        if (showChoices && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
                            e.preventDefault();
                            const step = e.key === 'ArrowDown' ? 1 : -1;
                            setActive(i => i < 0 && step === -1 ? choices.length - 1 : (i + step + choices.length) % choices.length);
                        }
                    }} />
                {text && <button type="button" className="search-icon" aria-label="Clear search"
                    onClick={() => { change({ q: '' }); input.current?.focus(); }}><X size={18} /></button>}
                <button type="button" aria-controls="search-filters" aria-expanded={open} className="search-icon search-filter-toggle text-ui-text" aria-label="Search filters"
                onClick={() => { setEditing(false); setOpen(!open); }}>
                    <SlidersHorizontal size={19} />
                    {count > 0 && <span className="text-xs font-semibold tabular-nums">{count}</span>}
                </button>
            </form>
        </div>
    );

    return <div className="catalog-search">
        <div className="search-toolbar">
            {searchHost ? createPortal(controls, searchHost) : controls}
            <div className="search-types">
                {['all', 'products', 'stores'].map((key, i) => <button key={key} aria-pressed={type === key}
                    onClick={() => {
                        setEditing(false);
                        change({ type: key === 'all' ? '' : key, ...(key !== 'products' ? { max_price: '', max_prep: '' } : {}) });
                    }}>{[localize('All','Zote','全部'),localize('Products','Bidhaa','商品'),localize('Places','Maeneo','店铺')][i]}</button>)}
                {count > 0 && !open && <button className="ml-auto" onClick={reset}>{localize('Reset','Weka upya','重置')}</button>}
            </div>
        </div>
        <section id="search-filters" hidden={!open} aria-label="Search filters" className="pb-4 pt-2">
            <div className="flex items-center justify-between gap-2">
                <h2>{localize('Filters','Vichujio','筛选')}</h2>
                <button className="min-h-11 text-sm font-semibold disabled:text-ui-muted" disabled={!count && type === 'all'} onClick={reset}>{localize('Clear filters','Ondoa vichujio','清除筛选')}</button>
            </div>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">Sort by
                    <select className="min-h-11 rounded-full bg-ui-panel px-3 font-medium" value={params.get('sort') || ''}
                        onChange={e => change({ sort: e.target.value })}>
                        <option value="">Most relevant</option>
                        {hasLocation && <option value="distance">Nearest first</option>}
                        <option value="rating">Top rated</option>
                        <option value="popular">Most reviewed</option>
                        <option value="name">Name (A–Z)</option>
                    </select>
                </label>
                <fieldset className="min-w-0">
                    <legend>Location</legend>
                    <div className="search-chips">
                        <button type="button" className="search-chip" aria-pressed={Boolean(hasLocation && radius)}
                            onClick={() => {
                                if (!hasLocation) onChooseLocation();
                                else setRadius(radius ? null : 5);
                                resetPage();
                            }}>{hasLocation && radius && <Check size={15} />}Nearby</button>
                        <button onClick={onChooseLocation} className="inline-flex min-h-11 min-w-0 flex-1 items-center gap-1 text-left text-sm font-medium">
                            <MapPin size={16} className="shrink-0" /><span className="truncate">{hasLocation ? location?.name + (radius ? ' · ' + radius + ' km' : '') : 'Set location'}</span>
                        </button>
                    </div>
                </fieldset>
                <fieldset>
                    <legend>Place type</legend>
                    <div className="search-chips">
                        {toggle('store_type', 'RESTAURANT', 'Restaurants')}
                        {toggle('store_type', 'SHOP', 'Shops')}
                    </div>
                </fieldset>
                <fieldset>
                    <legend>Availability and rating</legend>
                    <div className="search-chips">
                        {toggle('diet', 'vegetarian', t('vegetarian'))}
                        {toggle('diet', 'vegan', t('vegan'))}
                        {toggle('is_open', 'true', 'Open now')}
                        {toggle('min_rating', '4.5', 'Rated 4.5+')}
                    </div>
                </fieldset>
                {type !== 'stores' && <>
                    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-semibold">Maximum product price
                        <select className="min-h-11 rounded-full bg-ui-panel px-3 font-medium" value={params.get('max_price') || ''}
                            onChange={e => change({ max_price: e.target.value })}>
                            <option value="">Any price</option>
                            {[5000,10000,20000].map(amount => <option key={amount} value={amount}>{formatPrice(amount)}</option>)}
                        </select>
                    </label>
                    <fieldset>
                        <legend>Preparation time</legend>
                        <div className="search-chips">
                            {toggle('max_prep', '15', '≤ 15 min')}
                            {toggle('max_prep', '30', '≤ 30 min')}
                        </div>
                    </fieldset>
                </>}
            </div>
        </section>
        {!exploring ? <div className="space-y-6 pt-4">
            {recent.length > 0 && <section>
                <div className="flex justify-between items-center">
                    <h2>Recent searches</h2>
                    <button className="min-h-11 text-sm font-medium text-ui-muted" onClick={() => { clearSearches(); setRecent([]); }}>Clear all</button>
                </div>
                {recent.map(term => <button key={term} className="search-row" onClick={() => search(term)}>
                    <Clock size={17} /><span className="flex-1">{term}</span><ArrowUpLeft size={18} />
                </button>)}
            </section>}
            {popular.length > 0 && <section>
                <h2 className="flex items-center gap-2 mb-3"><TrendingUp size={20} />{suggestions?.trends.length ? 'Trending searches' : 'Popular dishes'}</h2>
                <div className="search-chips">{popular.map(choice => <button key={choice.kind + choice.id} className="search-chip"
                    onClick={() => search(choice.name)}>{choice.kind === 'store' ? <StoreName business={choice.is_business}>{choice.name}</StoreName> : choice.name}</button>)}</div>
            </section>}
            {Boolean(suggestions?.categories.length) && <section>
                <h2 className="mb-3">{localize('Browse categories','Vinjari makundi','浏览分类')}</h2>
                <div className="search-chips">{suggestions?.categories.map(c => <button className="search-chip" key={c.id} onClick={() => search(c.name)}>{c.name}</button>)}</div>
            </section>}
            {!suggestions && <RowsSkeleton label="Loading suggestions" />}
            {suggestions && !popular.length && !suggestions.categories.length && <p className="text-ui-muted">{localize('Search by product, category or store name, or open filters to browse.','Tafuta bidhaa, kundi au duka, au tumia vichujio.','按商品、分类或店名搜索，或使用筛选功能。')}</p>}
        </div> : <div className="pt-4">
            {showChoices && <div role="listbox" id="suggestions" aria-label="Suggestions" className="mb-5">
                {choices.map((choice, index) => <button role="option" aria-selected={active === index}
                    key={choice.kind + choice.id} id={'suggestion-' + index} className="search-row"
                    onClick={() => complete(choice)}>
                    <Search size={16} /><span className="flex-1 font-medium">{choice.kind === 'store' ? <StoreName business={choice.is_business}>{choice.name}</StoreName> : choice.name}</span>
                    <span className="text-sm text-ui-muted">{choice.kind === 'product' ? <StoreName truncate business={choice.store_is_business}>{choice.store_name}</StoreName> : kinds[choice.kind]}</span>
                    <ArrowUpLeft size={17} />
                </button>)}
            </div>}
            {query && !empty && !pending && <button type="button" onClick={() => search(query)}
                className="mb-3 flex min-h-11 w-full items-center gap-2 rounded-xl bg-ui-inset px-3 text-left text-sm font-semibold text-ui-text">
                <Search size={16} className="shrink-0" /><span className="truncate">See all results for “{query}”</span>
            </button>}
            {error && <p role="alert" className="text-ui-error-text">Could not load results. <button onClick={retry} className="min-h-11 px-2 underline">Retry</button></p>}
            {empty && !pending && !error && <div className="py-5">
                <h2>{localize('No matches found','Hakuna matokeo','未找到匹配项')}</h2>
                <p className="text-ui-muted mt-2">{localize('Try another search or change your filters.','Tafuta tena au badili vichujio.','请尝试其他关键词或调整筛选条件。')}</p>
                <button className="search-chip mt-3" onClick={count ? reset : onChooseLocation}>{count ? 'Clear filters' : 'Change location or radius'}</button>
            </div>}
            <SearchResults results={matches} onSelectStore={selectStore} onSelectProduct={selectProduct}
                onSelectCategory={selectCategory} onAdded={p => picked({ ...p, kind: 'product' })} />
            {pending && <p role="status" className="text-ui-muted py-4">Searching…</p>}
            {hasMore && !pending && <button onClick={loadMore} className="search-chip mx-auto mt-5">Load more</button>}
        </div>}
    </div>;
}
