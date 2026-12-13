import { storePath } from '../utils/publicLinks';
import { StoreName } from './SellerBadge';
import { Link } from 'react-router-dom';
import { ChevronRight, MessageSquareText, Navigation, Store as StoreIcon } from 'lucide-react';
import type { Product, Store } from '../types';
import { sellerContact, storeDirections, storePoint } from '../utils/storeContact';
import OptimizedImage from './OptimizedImage';
import { ReviewStar } from './ReviewStars';
import StoreLocationMap from './StoreLocationMap';

export default function ProductSeller({ store, product }: { store: Store; product: Product }) {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const contact = sellerContact(store, product, ios);
    const count = store.review_count || 0;
    const rating = Number(store.avg_rating);
    const photo = store.image_url || store.image;
    const action = 'inline-flex min-h-11 flex-1 basis-28 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold transition-colors';

    return (
        <section aria-label="Seller info" className="mt-6">
            <h3>Seller info</h3>
            <div className="mt-3 rounded-2xl bg-ui-inset p-4">
                <Link to={storePath(store)} state={{ storePanel: 'info' }} className="flex items-center gap-3 rounded-xl">
                    {photo ? <OptimizedImage src={photo} alt="" placeholderType="store"
                        wrapperClassName="size-12 shrink-0 rounded-full" className="size-full object-cover" />
                        : <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ui-panel">
                            <StoreIcon size={22} aria-hidden="true" />
                        </span>}
                    <div className="min-w-0 flex-1">
                        <strong className="block text-base font-bold leading-tight"><StoreName business={store.is_business}>{store.name}</StoreName></strong>
                        <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-ui-muted">
                            {count > 0 && rating > 0 ? <><ReviewStar size={14} />{rating.toFixed(1)} ({count.toLocaleString()})</> : 'No reviews yet'}
                            {store.is_open != null && <span> · {store.is_open ? 'Open now' : 'Closed'}</span>}
                        </span>
                    </div>
                    <ChevronRight size={19} aria-hidden="true" className="shrink-0 text-ui-muted" />
                </Link>
                {contact && <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label="Message seller">
                    <a href={contact.sms} className={action + ' bg-ui-primary text-ui-on-primary hover:opacity-90'}>
                        <MessageSquareText size={17} aria-hidden="true" />Send SMS
                    </a>
                    <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer"
                        className={action + ' bg-emerald-700 text-white hover:bg-emerald-800'}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M3.6 17.3a10 10 0 1 1 3.3 3.2L2 22l1.6-4.7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                            <path fill="currentColor" d="M8.6 6.6c.5 0 .7.1.9.6l1 2.3c.1.3 0 .6-.2.9l-.8 1c.7 1.4 1.9 2.5 3.5 3.2l1-1.2c.2-.3.5-.4.9-.2l2.4 1.2c.3.2.3.5.2 1-.2 1.4-1.8 2.3-3.3 2-3.5-.8-6.6-3.7-7.7-7-.5-1.5.5-3.8 2.1-3.8Z" />
                        </svg>
                        WhatsApp
                    </a>
                </div>}
            </div>
        </section>
    );
}

export function ProductLocation({ store }: { store: Store }) {
    const point = storePoint(store);
    const directions = storeDirections(store);
    if (!directions) return null;
    return (
        <section className="product-sheet-location" aria-label="Store location">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h3>Store location</h3>
                <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline" href={directions}
                    target="_blank" rel="noopener noreferrer"><Navigation size={15} aria-hidden="true" />{point ? 'Directions' : 'Find on map'}</a>
            </div>
            {store.location && <p className="mb-2 text-sm text-ui-muted">{store.location}</p>}
            {point && <StoreLocationMap key={store.id} lat={point.lat} lng={point.lng} name={store.name} />}
        </section>
    );
}
