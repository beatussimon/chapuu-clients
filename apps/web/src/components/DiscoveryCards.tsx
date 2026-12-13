import SalePrice from './SalePrice';
import { StoreName } from './SellerBadge';
import { ProductFavorite, QuickAdd } from './ProductActions';
import { Clock, Heart, TrendingUp } from 'lucide-react';
import { ReviewStar } from './ReviewStars';
import type { Product, Store } from '../types';
import { distanceLabel } from '../utils/discovery';
import { useCurrency } from '../utils/useCurrency';
import CatalogImage from './CatalogImage';

type Item = Product & { times_ordered?: number; store_is_open?: boolean };

export function ProductRating({ product, overlay = false }: { product: Product; overlay?: boolean }) {
    const rating = Number(product.avg_rating ?? product.rating);
    const count = product.review_count || 0;
    if (count < 1 || !Number.isFinite(rating) || rating <= 0) return null;
    return <span aria-label={rating.toFixed(1) + ' out of 5 from ' + count + ' reviews'}
        className={'inline-flex items-center gap-1 text-xs font-semibold tabular-nums ' +
            (overlay ? 'absolute bottom-2 left-2 rounded-full bg-black/75 px-2 py-1 text-white' : 'text-ui-muted')}>
        <ReviewStar size={12} />{rating.toFixed(1)} ({count.toLocaleString()})
    </span>;
}

export const responsiveProductColumns = 'min-[600px]:grid-cols-3 lg:grid-cols-5';

// Three rows of two on phones, two rows of three on tablets and two of five on desktop.
export const homepagePreviewSize = 10;

export function homepagePreviewVisibility(index: number) {
    return index >= 6 ? 'hidden lg:block' : '';
}

export function DiscoveryProducts({ items, onSelect, shelf, preview = false, twoColumns = false }: {
    items: Item[];
    onSelect: (item: Product) => void;
    shelf?: string;
    preview?: boolean;
    twoColumns?: boolean;
}) {
    const { formatPrice } = useCurrency();
    return <div className={'grid grid-cols-2 gap-x-3 gap-y-5 lg:gap-x-5 ' + (twoColumns ? '' : responsiveProductColumns)}>
        {items.map((item, index) => {
            const distance = distanceLabel(item.distance_km);
            const prep = item.estimated_prep_time_minutes || item.prep_time_minutes;
            const badge = shelf === 'quick' && prep ? <><Clock size={13} />{prep} min prep</>
                : shelf === 'popular' && item.times_ordered ? <><TrendingUp size={13} />{item.times_ordered} ordered</>
                : null;
            const unavailable = item.store_is_open === false ? 'Closed' : item.computed_is_available === false ? 'Sold out' : '';
            return <article key={item.id} className={'relative min-w-0 space-y-2 ' + (preview ? homepagePreviewVisibility(index) : '')}>
                <div className="relative aspect-square overflow-hidden rounded-xl bg-ui-inset">
                    <CatalogImage src={item.image_url || item.image} thumbnailUrl={item.thumbnail_url} alt={item.name}
                        eager={(!shelf || shelf === 'quick') && index < 4} />
                    <ProductFavorite product={item} />
                    <ProductRating product={item} overlay />
                    {badge && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/75 px-2 py-1 text-xs font-semibold text-white">
                        {badge}
                    </span>}
                </div>
                <div className="space-y-1">
                    <h3 className="min-h-10 text-sm font-semibold leading-5 text-ui-text">
                        <button type="button" className="block w-full cursor-pointer text-left after:absolute after:inset-0" onClick={() => onSelect(item)}>
                            <span className="line-clamp-2 [overflow-wrap:anywhere]">{item.name}</span>
                        </button>
                    </h3>
                    <p className="flex items-center gap-1 text-xs text-ui-muted">
                        <StoreName truncate business={item.store_is_business}>{item.store_name}</StoreName>
                        {distance && <span className="shrink-0" title="Approximate straight-line distance">· {distance}</span>}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                        <span className="text-xs font-bold tabular-nums text-ui-text sm:text-sm"><SalePrice product={item} formatPrice={formatPrice} /></span>
                        {unavailable ? <span className="text-xs text-ui-muted">{unavailable}</span> :
                            <QuickAdd product={item} onSelect={onSelect} />}
                    </div>
                </div>
            </article>;
        })}
    </div>;
}

export function DiscoveryPlaces({ stores, saved, onSelect, onFavorite }: {
    stores: Store[]; saved: number[]; onSelect: (store: Store) => void;
    onFavorite: (store: Store, current: boolean) => void;
}) {
    return <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {stores.map(store => {
            const favorite = saved.includes(store.id);
            const distance = distanceLabel(store.distance_km);
            return <article key={store.id} className="relative min-w-0">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-ui-inset">
                    <CatalogImage src={store.image_url || store.image} alt={store.name} thumbnailUrl={null} />
                    {Number(store.avg_rating) > 0 && <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-black/75 px-2 py-1 text-xs font-semibold text-white">
                        <ReviewStar size={12} />{Number(store.avg_rating).toFixed(1)} ({store.review_count || 0})
                    </span>}
                    <button type="button" aria-label={(favorite ? 'Remove from favorites: ' : 'Save to favorites: ') + store.name}
                        aria-pressed={favorite} onClick={() => onFavorite(store, favorite)}
                        className="absolute right-2 top-2 z-10 grid size-10 place-items-center rounded-full bg-black/65 text-white hover:bg-black/80">
                        <Heart size={19} className={favorite ? 'fill-rose-400 text-rose-400' : ''} />
                    </button>
                </div>
                <div className="mt-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                        <h3 className="text-base font-bold text-ui-text">
                            <button type="button" className="cursor-pointer text-left [overflow-wrap:anywhere] after:absolute after:inset-0"
                                onClick={() => onSelect(store)}><StoreName business={store.is_business}>{store.name}</StoreName></button>
                        </h3>
                        <p className="line-clamp-2 text-sm text-ui-muted [overflow-wrap:anywhere]">
                            {store.store_type === 'SHOP' ? 'Shop' : 'Restaurant'}{store.location && ' · ' + store.location}
                        </p>
                    </div>
                    <div className="shrink-0 text-right text-sm leading-6">
                        <p className={store.is_open ? 'font-semibold text-ui-success-text' : 'font-semibold text-ui-muted'}>
                            {store.is_open ? 'Open now' : 'Closed'}
                        </p>
                        {distance && <p className="text-xs tabular-nums text-ui-muted" title="Approximate straight-line distance">{distance}</p>}
                    </div>
                </div>
            </article>;
        })}
    </div>;
}
