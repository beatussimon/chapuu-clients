import { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useAvailability } from '../hooks/useBillingLive';
import type { Product } from '../types';
import { relatedProducts } from '../utils/relatedProducts';
import OptimizedImage from './OptimizedImage';

type Props = {
    product: Product;
    storeId: number;
    formatPrice: (price: number | string) => string;
    onSelect: (product: Product) => void;
};

export function RelatedProducts({ product, storeId, formatPrice, onSelect }: Props) {
    const [items, setItems] = useState<Product[]>([]);
    const availability = useAvailability();
    const { id, category } = product;

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        apiClient.get('/products/', { params: { store: storeId }, signal })
            .then(({ data }) => {
                if (!signal.aborted) setItems(relatedProducts(data?.results ?? data, { id, category }, storeId));
            })
            .catch(() => { if (!signal.aborted) setItems([]); });
        return () => controller.abort();
    }, [storeId, id, category, availability]);

    if (!items.length) return null;
    return <section className="product-sheet-related" aria-label="Related products">
        <h3>Related products</h3>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4">
            {items.map(item => (
                <button key={item.id} type="button" onClick={() => onSelect(item)}
                    className="group flex min-w-0 flex-col items-start rounded-xl text-left">
                    <OptimizedImage src={item.thumbnail_url || item.image_url || item.image} alt="" placeholderType="product"
                        wrapperClassName="aspect-[3/2] w-full rounded-xl bg-ui-inset"
                        className="size-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105" />
                    <span className="mt-2 line-clamp-2 text-sm font-semibold leading-tight group-hover:underline">{item.name}</span>
                    <span className="mt-1 text-sm font-medium tabular-nums text-ui-muted">{formatPrice(item.price)}</span>
                </button>
            ))}
        </div>
    </section>;
}
