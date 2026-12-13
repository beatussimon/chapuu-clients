import { useEffect, useState } from 'react';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';
import { useAvailability } from '../hooks/useBillingLive';
import type { Product, Store } from '../types';
import { relatedProducts } from '../utils/relatedProducts';
import { DiscoveryProducts } from './DiscoveryCards';

type Props = {
    product: Product;
    store: Store;
    onSelect: (product: Product) => void;
};

export function RelatedProducts(props: Props) {
    const availability = useAvailability();
    const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 48rem)').matches);
    useEffect(() => {
        const screen = window.matchMedia('(min-width: 48rem)');
        const update = () => setDesktop(screen.matches);
        screen.addEventListener('change', update);
        return () => screen.removeEventListener('change', update);
    }, []);
    return <ProductList key={availability} {...props} desktop={desktop} />;
}

function ProductList({ product, store, onSelect, desktop }: Props & { desktop: boolean }) {
    const { items, hasMore, loadMore, isLoading, isLoadingMore, error, refresh } = useInfiniteScroll(
        desktop ? '/products/' + (product.public_id ?? product.id) + '/related/' : '/products/',
        desktop ? { page_size: 8 } : { store: store.id }
    );
    const products = desktop
        ? [...new Map<Product['id'], Product>(items.map((item: Product) => [item.id, item] as const)).values()]
        : relatedProducts(items, product, store.id).map((item: Product) =>
            ({ ...item, store_name: store.name, store_is_business: store.is_business, store_is_open: store.is_open }));

    if (!products.length && !error && !isLoading) return null;
    return <section className="product-sheet-related" aria-label="Related products">
        <h3>Related products</h3>
        <div className="mt-3">
            {isLoading && <p role="status" className="text-sm text-ui-muted">Loading products…</p>}
            <DiscoveryProducts twoColumns onSelect={onSelect} items={products} />
            {error && <p role="alert" className="text-sm text-ui-muted">Products unavailable.
                <button type="button" className="min-h-11 px-3 underline" onClick={refresh}>Retry</button>
            </p>}
            {desktop && hasMore && <InfiniteScrollTrigger loadMore={loadMore} hasMore={hasMore}
                isLoading={isLoading} isLoadingMore={isLoadingMore} />}
        </div>
    </section>;
}
