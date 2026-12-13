import { StoreName } from './SellerBadge';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Star, X } from 'lucide-react';
import { ratingSummary } from '../utils/ratingSummary';
import { ReviewStar } from './ReviewStars';
import InfiniteScrollTrigger from './InfiniteScrollTrigger';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import type { Review, Store } from '../types';

type Target = { productId: number; storeId?: never; sellerId?: number }
    | { storeId: number; productId?: never; sellerId?: never };

function RatingSummary({ counts }: { counts: Record<number, number> }) {
    const summary = ratingSummary(counts);
    if (!summary) return null;
    const { average, total, rows } = summary;
    const score = average.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    return <div role="group" aria-label="Rating breakdown"
        className="my-4 flex items-center gap-5 tabular-nums sm:gap-8">
        <div className="grid min-w-0 flex-1 gap-1">
            {rows.map(({ stars, count, width }) => (
                <div key={stars} className="flex items-center gap-2 text-xs font-medium text-ui-muted">
                    <span className="w-2 text-center">{stars}</span>
                    <span className="sr-only">{stars === 1 ? 'star' : 'stars'}, {count.toLocaleString()} {count === 1 ? 'review' : 'reviews'}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-ui-border">
                        <span className="block h-full rounded-full bg-[#ed7416]" style={{ width: width + '%' }} />
                    </span>
                </div>
            ))}
        </div>
        <div className="flex flex-col items-center gap-1.5">
            <strong className="text-[2.75rem] font-semibold leading-none tracking-tight">{score}<span className="sr-only"> out of 5</span></strong>
            <div className="flex" aria-hidden="true">
                {[0, 1, 2, 3, 4].map(index => (
                    <span key={index} className="relative">
                        <Star size={17} className="fill-ui-border stroke-none" />
                        <span className="absolute inset-y-0 left-0 overflow-hidden"
                            style={{ width: Math.max(0, Math.min(1, average - index)) * 100 + '%' }}>
                            <Star size={17} className="fill-amber-400 stroke-none" />
                        </span>
                    </span>
                ))}
            </div>
            <span className="text-xs text-ui-muted">{total.toLocaleString()} {total === 1 ? 'review' : 'reviews'}</span>
        </div>
    </div>;
}

export function CustomerReviews({ productId, storeId, sellerId }: Target) {
    const product = useInfiniteScroll('/reviews/', { product: productId }, !!productId);
    const showStore = !!storeId || (!!sellerId && !product.isLoading && !product.error && product.items.length === 0);
    const store = useInfiniteScroll('/reviews/', { store: storeId ?? sellerId }, showStore);
    const { items, metadata, error, isLoading, isLoadingMore, loadMore, hasMore, refresh } = showStore ? store : product;

    return <section className="mt-5">
        <h3 className="text-lg font-semibold">{showStore ? 'Store reviews' : 'Product reviews'}</h3>
        {showStore && productId && <p className="mt-2 text-sm text-ui-muted">No reviews for this product yet.</p>}
        <RatingSummary counts={metadata?.star_counts} />
        {isLoading && <p role="status" className="py-3 text-sm text-ui-muted">Loading reviews…</p>}
        {!isLoading && !error && !items.length && <p className="py-3 text-sm text-ui-muted">No reviews yet</p>}
        {items.map((review: Review) => (
            <article key={review.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-semibold">
                    <span className="break-words">{review.customer_name || review.customer_username || 'Customer'}</span>
                    <span className="ml-auto inline-flex items-center gap-1 tabular-nums">
                        <time className="mr-2 text-xs font-normal text-ui-muted" dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString(undefined,
                        { year: 'numeric', month: 'short', day: 'numeric' })}</time>
                        <ReviewStar size={15} />{review.rating}/5
                    </span>
                </div>
                {showStore && review.product_name && <p className="mt-1 text-sm text-ui-muted">{review.product_name}</p>}
                {review.comment && <p className="mt-1 whitespace-pre-line break-words">{review.comment}</p>}
            </article>
        ))}
        {error && <p role="alert" className="text-sm text-ui-muted">Reviews unavailable.
            <button type="button" onClick={refresh} className="min-h-11 px-3 underline">Retry</button>
        </p>}
        {hasMore && <InfiniteScrollTrigger loadMore={loadMore} hasMore={hasMore}
            isLoading={isLoading} isLoadingMore={isLoadingMore} />}
    </section>;
}

export function StoreReviewDialog({ store, close }: { store: Store; close: () => void }) {
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        const el = dialog.current!;
        const overflow = document.body.style.overflow;
        el.showModal();
        document.body.style.overflow = 'hidden';
        return () => { el.close(); document.body.style.overflow = overflow; };
    }, []);
    return <dialog ref={dialog} aria-labelledby="store-review-heading" onCancel={close}
        onClick={e => { if (e.target === dialog.current) close(); }}
        className="m-auto max-h-[88dvh] w-[min(94vw,34rem)] overflow-y-auto rounded-2xl bg-ui-panel p-0 text-ui-text backdrop:bg-black/55">
        <div className="px-5 pb-5 sm:px-7">
            <div className="sticky top-0 flex items-center justify-between gap-3 bg-ui-panel py-3">
                <h2 id="store-review-heading" className="break-words text-xl font-semibold"><StoreName business={store.is_business}>{store.name}</StoreName></h2>
                <button type="button" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-ui-inset"
                    onClick={close} aria-label="Close store reviews"><X size={20} /></button>
            </div>
            <p className="text-sm text-ui-muted">
                To leave a review, choose a completed order in <Link to="/orders" className="font-semibold text-ui-text underline">My orders</Link>.
            </p>
            <CustomerReviews storeId={store.id} />
        </div>
    </dialog>;
}
