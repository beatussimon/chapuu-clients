import SalePrice from './SalePrice';
import { StoreName } from './SellerBadge';
import { ProductRating, responsiveProductColumns } from './DiscoveryCards';
import { distanceLabel } from '../utils/discovery';
import { useState } from 'react';
import { Clock, MapPin, Plus } from 'lucide-react';
import { ReviewStar } from './ReviewStars';
import toast from 'react-hot-toast';
import CatalogImage from './CatalogImage';
import { useCurrency } from '../utils/useCurrency';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';
import { useAppStore } from '../store/useStore';
import apiClient from '../api/client';
import type { CartItem, Store, Category } from '../types';
import type { Matches, SearchProduct } from '../hooks/useCatalogSearch';

interface Props {
    results: Matches;
    onSelectStore: (store: Store) => void;
    onSelectProduct: (product: SearchProduct) => void;
    onSelectCategory: (category: Category) => void;
    onAdded: (product: SearchProduct) => void;
}

export default function SearchResults({ results, onSelectStore, onSelectProduct, onSelectCategory, onAdded }: Props) {
    const { formatPrice } = useCurrency();
    const { cart, addToCart } = useAppStore();
    const [adding, setAdding] = useState<number | null>(null);
    const { products, stores, categories } = results;

    async function add(product: SearchProduct) {
        if (adding !== null) return;
        setAdding(product.id);
        try {
            const store = stores.find(s => s.id === product.store_id)
                ?? (await apiClient.get('/stores/' + product.store_id + '/')).data;
            if (!store || store.id !== product.store_id) throw new Error('Store unavailable');
            const count = useAppStore.getState().cart.find((item: CartItem) => item.product.id === product.id)?.quantity || 0;
            if (product.requires_inventory && product.stock_quantity != null && count >= product.stock_quantity) {
                toast.error('No more stock available');
                return;
            }
            if (!addToCart(product, 1, store)) return;
            triggerHaptic(hapticPatterns.medium);
            onAdded(product);
            if (window.matchMedia('(min-width: 64rem)').matches) toast.success('Added ' + product.name);
        } catch {
            toast.error('Could not add this item. Please try again.');
        } finally {
            setAdding(null);
        }
    }

    return (
        <div className="space-y-7">
            {products.length > 0 && <section>
                <h2 className="mb-3 text-lg font-bold">Products</h2>
                <div className={'grid grid-cols-2 gap-x-3 gap-y-5 lg:gap-x-5 ' + responsiveProductColumns}>
                    {products.map(product => {
                        const qty = cart.find((item: CartItem) => item.product.id === product.id)?.quantity || 0;
                        const time = product.prep_time_minutes ?? product.estimated_prep_time_minutes;
                        const choose = Boolean(product.options?.length);
                        const unavailable = product.store_is_open === false || product.computed_is_available === false;
                        return <article key={product.id} className="flex min-w-0 flex-col items-start gap-2">
                            <button type="button" onClick={() => onSelectProduct(product)} className="media-preview flex w-full min-w-0 flex-1 flex-col gap-2 rounded-xl text-left">
                                <span className="block aspect-square w-full shrink-0 overflow-hidden rounded-xl bg-ui-inset">
                                    <CatalogImage src={product.image_url || product.image} thumbnailUrl={product.thumbnail_url} alt="" />
                                </span>
                                <span className="grid w-full min-w-0 gap-1">
                                    <strong className="line-clamp-2 break-words text-sm leading-snug">{product.name}</strong>
                                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-ui-muted"><StoreName truncate business={product.store_is_business}>{product.store_name}</StoreName>
                                        <ProductRating product={product} />
                                    </span>
                                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                                        <SalePrice product={product} formatPrice={formatPrice} />
                                        {time != null && time > 0 && <span className="inline-flex items-center gap-1 font-normal text-ui-muted"><Clock size={14} />{time} min</span>}
                                    </span>
                                </span>
                            </button>
                            {unavailable ? <span className="text-sm text-ui-muted">{product.store_is_open === false ? 'Closed' : 'Sold out'}</span> :
                                <button className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full bg-ui-primary px-3 text-sm font-semibold text-ui-on-primary"
                                    disabled={adding !== null}
                                    aria-label={(choose ? 'Choose options for ' : 'Add ') + product.name}
                                    onClick={() => choose ? onSelectProduct(product) : add(product)}>
                                    {choose ? 'Options' : adding === product.id ? '…' : <><Plus size={16} />{qty || 'Add'}</>}
                                </button>}
                        </article>;
                    })}
                </div>
            </section>}
            {stores.length > 0 && <section>
                <h2 className="text-lg font-bold">Places</h2>
                <div className="space-y-1">
                    {stores.map(store => <button key={store.id} onClick={() => onSelectStore(store)}
                        className="flex w-full items-center gap-3 py-3 text-left">
                        <span className="size-16 shrink-0 overflow-hidden rounded-xl bg-ui-inset">
                            <CatalogImage src={store.image_url || store.image} thumbnailUrl={null} alt="" />
                        </span>
                        <span className="grid min-w-0 gap-1">
                            <strong><StoreName business={store.is_business}>{store.name}</StoreName></strong>
                            {store.location && <span className="flex items-center gap-1 text-sm text-ui-muted"><MapPin className="shrink-0" size={14} />{store.location}</span>}
                            <span className="flex flex-wrap gap-3 text-sm text-ui-muted">
                                <span className={store.is_open ? 'text-ui-success-text' : 'text-ui-muted'}>{store.is_open ? 'Open now' : 'Closed'}</span>
                                {Number(store.avg_rating) > 0 && <span className="inline-flex items-center gap-1"><ReviewStar size={14} />{Number(store.avg_rating).toFixed(1)}{store.review_count ? ' (' + store.review_count + ')' : ''}</span>}
                                {store.distance_km != null && <span>{distanceLabel(store.distance_km)}</span>}
                            </span>
                        </span>
                    </button>)}
                </div>
            </section>}
            {categories.length > 0 && <section>
                <h2 className="text-lg font-bold mb-2">Categories</h2>
                <div className="flex flex-wrap gap-2">
                    {categories.map(category => <button key={category.id} className="search-chip"
                        onClick={() => onSelectCategory(category)}>{category.name}</button>)}
                </div>
            </section>}
        </div>
    );
}
