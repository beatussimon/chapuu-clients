import { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useAvailability } from '../hooks/useBillingLive';
import type { Product, Store } from '../types';
import { relatedProducts } from '../utils/relatedProducts';
import { DiscoveryProducts } from './DiscoveryCards';

type Props = {
    product: Product;
    store: Store;
    onSelect: (product: Product) => void;
};

export function RelatedProducts({ product, store, onSelect }: Props) {
    const storeId = store.id;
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
        <div className="mt-3">
            <DiscoveryProducts twoColumns onSelect={onSelect}
                items={items.map(item => ({ ...item, store_name: store.name, store_is_open: store.is_open }))} />
        </div>
    </section>;
}
