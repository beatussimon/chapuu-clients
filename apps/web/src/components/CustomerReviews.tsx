import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { ReviewStar } from './ReviewStars';
import useInfiniteScroll from '../hooks/useInfiniteScroll';
import type { Review, Store } from '../types';

type Target = { productId: number; storeId?: never } | { storeId: number; productId?: never };

export function CustomerReviews({ productId, storeId }: Target) {
    const { items, count, error, isLoading, isLoadingMore, loadMore, hasMore, refresh } = useInfiniteScroll(
        '/reviews/', productId ? { product: productId } : { store: storeId }
    );

    return <section className="mt-5">
        <h3 className="flex items-baseline gap-2 text-lg font-semibold">
            Customer reviews
            {!productId && count > 0 && <span className="text-sm font-normal text-ui-muted">({count})</span>}
        </h3>
        {isLoading && <p role="status" className="py-3 text-sm text-ui-muted">Loading reviews…</p>}
        {!isLoading && !error && !items.length && <p className="py-3 text-sm text-ui-muted">No reviews yet</p>}
        {items.map((review: Review) => (
            <article key={review.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm font-semibold">
                    <span className="break-words">{review.customer_name || review.customer_username || 'Customer'}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                        <ReviewStar size={15} />{review.rating}/5
                    </span>
                </div>
                <div className="mt-1 text-sm text-ui-muted">
                    {productId && review.product == null && 'Order including this item · '}
                    {!productId && review.product_name && review.product_name + ' · '}
                    <time dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString(undefined,
                        { year: 'numeric', month: 'short', day: 'numeric' })}</time>
                </div>
                {review.comment && <p className="mt-1 whitespace-pre-line break-words">{review.comment}</p>}
            </article>
        ))}
        {error && <p role="alert" className="text-sm text-ui-muted">Reviews unavailable.
            <button type="button" onClick={refresh} className="min-h-11 px-3 underline">Retry</button>
        </p>}
        {hasMore && <button type="button" disabled={isLoadingMore} onClick={loadMore}
            className="min-h-11 text-sm font-semibold underline underline-offset-4">
            {isLoadingMore ? 'Loading…' : 'Show more reviews'}
        </button>}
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
                <h2 id="store-review-heading" className="break-words text-xl font-semibold">{store.name}</h2>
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
