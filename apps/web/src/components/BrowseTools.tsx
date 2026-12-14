import { useLanguage } from '../useLanguage';
import CustomerSelect from './CustomerSelect';
import { useState } from 'react';
import { CategoryScroller } from './CategoryScroller';
import { MapPin, SlidersHorizontal, Shapes, Store as Shop, Utensils } from 'lucide-react';
import { useLocation as useRoute, useSearchParams } from 'react-router-dom';
import { useCurrency } from '../utils/useCurrency';
import { useLocation } from '../hooks/useLocation';
import { LocationModal } from './LocationModal';
import CatalogImage from './CatalogImage';
import type { Category } from '../types';

export const filterKeys = ['diet', 'is_open', 'min_rating', 'max_price', 'max_prep', 'store_type', 'sort'];
export function filterValues(params: URLSearchParams) {
    return Object.fromEntries(filterKeys.filter(key => params.has(key)).map(key => [key, params.get(key)]));
}

export function BrowseTools({ collection = false, places = false, refresh }: { collection?: boolean; places?: boolean; refresh?: () => void }) {
    const route = useRoute();
    const { t } = useLanguage();
    const [params, setParams] = useSearchParams();
    const [open, setOpen] = useState(false);
    const [locationOpen, setLocationOpen] = useState(false);
    const [nearbyRequested, setNearbyRequested] = useState(false);
    const { location, hasLocation, radius, setRadius } = useLocation();
    const { formatPrice } = useCurrency();
    const active = filterKeys.filter(key => params.has(key)).length + (hasLocation && radius ? 1 : 0);
    const change = (key: string, value: string) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        if (!collection && (next.has('max_price') || next.has('max_prep'))) next.set('type', 'products');
        next.delete('page');
        setParams(next, { state: route.state, replace: true, preventScrollReset: true });
    };
    const button = 'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-ui-inset px-4 text-sm font-medium text-ui-text hover:opacity-80 aria-pressed:bg-ui-primary aria-pressed:text-ui-on-primary';
    const choice = (key: string, value: string, label: string) => (
        <button type="button" className={button} aria-pressed={params.get(key) === value}
            onClick={() => change(key, params.get(key) === value ? '' : value)}>{label}</button>
    );
    return <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={button} aria-expanded={open} aria-controls="results-filters" onClick={() => setOpen(!open)}>
                <SlidersHorizontal size={16} />Filters{active > 0 && ' (' + active + ')'}
            </button>
            <CustomerSelect aria-label="Sort results" className="min-h-11 rounded-full bg-ui-inset text-sm font-medium text-ui-text"
                value={params.get('sort') || ''} onChange={event => change('sort', event.target.value)}>
                <option value="">{collection ? 'Recommended' : places ? (hasLocation ? 'Nearest first' : 'Default order') : 'Most relevant'}</option>
                {hasLocation && !places && <option value="distance">Nearest first</option>}
                <option value="rating">Top rated</option>
                <option value="popular">{collection ? 'Most ordered' : 'Most reviewed'}</option>
                <option value="name">Name (A–Z)</option>
            </CustomerSelect>
            {active > 0 && <button aria-label="Clear filters" className="min-h-10 px-1 text-sm font-semibold" onClick={() => {
                const next = new URLSearchParams(params);
                filterKeys.forEach(key => next.delete(key));
                next.delete('page');
                setRadius(null);
                setParams(next, { state: route.state, replace: true });
            }}>Clear<span className="hidden sm:inline"> filters</span></button>}
        </div>
        <div id="results-filters" hidden={!open}>
            <div className="flex flex-wrap gap-2">
                <button type="button" aria-pressed={Boolean(hasLocation && radius)} className={button} onClick={() => {
                    if (hasLocation) setRadius(radius ? null : 5);
                    else { setNearbyRequested(true); setLocationOpen(true); }
                    refresh?.();
                }}>Nearby</button>
                {choice('is_open', 'true', 'Open now')}
                {!places && choice('diet', 'vegetarian', t('vegetarian'))}
                {!places && choice('diet', 'vegan', t('vegan'))}
                {choice('min_rating', '4.5', 'Rated 4.5+')}
                {choice('store_type', 'RESTAURANT', 'Restaurants')}
                {choice('store_type', 'SHOP', 'Shops')}
                {!places && params.get('type') !== 'stores' && <>
                    {choice('max_prep', '30', 'Prep ≤ 30 min')}
                    <CustomerSelect aria-label="Maximum price" className="min-h-11 rounded-full bg-ui-inset text-sm text-ui-text"
                        value={params.get('max_price') || ''} onChange={e => change('max_price', e.target.value)}>
                        <option value="">Any price</option>
                        {[5000, 10000, 20000].map(price => <option key={price} value={price}>≤ {formatPrice(price)}</option>)}
                    </CustomerSelect>
                </>}
                {!places && <button type="button" className="inline-flex min-h-10 items-center gap-1 px-2 text-sm" onClick={() => setLocationOpen(true)}>
                    <MapPin size={15} />{hasLocation ? location.name + (radius ? ' · ' + radius + ' km' : '') : 'Set location'}
                </button>}
            </div>
        </div>
        <LocationModal isOpen={locationOpen} defaultNearby={nearbyRequested} onClose={() => {
            setLocationOpen(false); setNearbyRequested(false);
        }} />
    </div>;
}

export function CategoryRail({ categories, view, selected, choose }: {
    view: string;
    categories: Category[]; selected: string; choose: (name: string) => void;
}) {
    const [, setParams] = useSearchParams();
    const places = [
        { key: 'restaurants', name: 'Restaurants', Icon: Utensils },
        { key: 'shops', name: 'Stores', Icon: Shop },
    ];
    const parent = categories.find(category => category.name === selected || category.subcategories?.some(sub => sub.name === selected));
    return <nav aria-label="Categories" className="min-w-0">
        <CategoryScroller variant="circles">
            {places.map(({ key, name, Icon }) => {
                return <button key={key} type="button" aria-pressed={view === key}
                    onClick={() => { setParams(view === key ? {} : { view: key }); window.scrollTo(0, 0); }}
                    className="group flex w-[5.5rem] shrink-0 snap-start flex-col items-center gap-1.5 text-center text-xs font-medium text-ui-text sm:w-28 sm:text-sm">
                    <span className="grid size-18 place-items-center overflow-hidden rounded-full bg-ui-inset transition-transform group-hover:scale-105 group-aria-pressed:ring-2 group-aria-pressed:ring-ui-primary sm:size-24">
                        <Icon size={28} aria-hidden="true" />
                    </span>
                    <span className="leading-tight group-aria-pressed:font-bold">{name}</span>
                </button>;
            })}
            {categories.map(category => (
                <button key={category.id} type="button" aria-pressed={parent?.id === category.id}
                    aria-label={category.name} onClick={() => choose(category.name)}
                    className="group flex w-[5.5rem] shrink-0 snap-start flex-col items-center gap-1.5 text-center text-xs font-medium text-ui-text sm:w-28 sm:text-sm">
                    <span className="grid size-18 place-items-center overflow-hidden rounded-full bg-ui-inset transition-transform group-hover:scale-105 group-aria-pressed:ring-2 group-aria-pressed:ring-ui-primary sm:size-24">
                        <CatalogImage
                            src={category.image_url}
                            thumbnailUrl={null}
                            alt=""
                            fallback={<Shapes size={28} aria-hidden="true" />}
                        />
                    </span>
                    <span className="line-clamp-2 leading-tight [overflow-wrap:anywhere] group-aria-pressed:font-bold">{category.name}</span>
                </button>
            ))}
        </CategoryScroller>
        {!!parent?.subcategories?.length && <div className="scrollbar-none flex gap-2 overflow-x-auto pt-2">
            {[parent, ...parent.subcategories].map(category => <button type="button" key={category.id}
                className="min-h-10 shrink-0 rounded-full bg-ui-inset px-4 text-sm font-medium aria-pressed:bg-ui-primary aria-pressed:text-ui-on-primary"
                aria-pressed={selected === category.name} onClick={() => choose(category.name)}>
                {category.id === parent.id ? 'All ' + parent.name : category.name}
            </button>)}
        </div>}
    </nav>;
}
