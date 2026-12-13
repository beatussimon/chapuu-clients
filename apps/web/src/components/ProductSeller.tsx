import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Navigation, Store as StoreIcon } from 'lucide-react';
import type { Product, Store } from '../types';
import { sellerContact, storeDirections, storePoint } from '../utils/storeContact';
import OptimizedImage from './OptimizedImage';
import { ReviewStar } from './ReviewStars';
import StoreLocationMap from './StoreLocationMap';

export default function ProductSeller({ store, product }: { store: Store; product: Product }) {
    const [message, setMessage] = useState(() => 'Hi, is ' + product.name + ' available?');
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const { sms, email } = sellerContact(store, message, ios);
    const point = storePoint(store);
    const directions = storeDirections(store);
    const count = store.review_count || 0;
    const rating = Number(store.avg_rating);
    const photo = store.image_url || store.image;
    const action = 'inline-flex min-h-11 items-center justify-center rounded-full bg-ui-primary px-4 text-sm font-semibold text-ui-on-primary hover:opacity-90';

    return <>
        <section aria-label="Seller info" className="mt-6">
            <h3>Seller info</h3>
            <div className="mt-3 rounded-2xl bg-ui-inset p-4">
                <Link to={'/menu?store=' + store.id + '&tab=info'} className="flex items-center gap-3 rounded-xl">
                    {photo ? <OptimizedImage src={photo} alt="" placeholderType="store"
                        wrapperClassName="size-12 shrink-0 rounded-full" className="size-full object-cover" />
                        : <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ui-panel">
                            <StoreIcon size={22} aria-hidden="true" />
                        </span>}
                    <div className="min-w-0 flex-1">
                        <strong className="block text-base font-bold leading-tight">{store.name}</strong>
                        <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-ui-muted">
                            {count > 0 && rating > 0 ? <><ReviewStar size={14} />{rating.toFixed(1)} ({count.toLocaleString()})</> : 'No reviews yet'}
                            {store.is_open != null && <span> · {store.is_open ? 'Open now' : 'Closed'}</span>}
                        </span>
                    </div>
                    <ChevronRight size={19} aria-hidden="true" className="shrink-0 text-ui-muted" />
                </Link>
                {(sms || email) && <div className="mt-4">
                    <label className="block text-sm font-semibold">Message seller
                        <input className="mt-1.5 block min-h-11 w-full rounded-xl bg-ui-panel px-3 text-base font-normal text-ui-text"
                            value={message} onChange={event => setMessage(event.target.value)} />
                    </label>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {sms && <a className={action} href={message.trim() ? sms : undefined} aria-disabled={!message.trim()}>Open SMS</a>}
                        {email && <a className={action} href={message.trim() ? email : undefined} aria-disabled={!message.trim()}>Open email</a>}
                    </div>
                </div>}
            </div>
        </section>
        {directions && <section className="mt-5" aria-label="Store location">
            <div className="flex flex-wrap items-center justify-between gap-x-4">
                <h3>Store location</h3>
                <a className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline" href={directions}
                    target="_blank" rel="noopener noreferrer"><Navigation size={15} aria-hidden="true" />{point ? 'Directions' : 'Find on map'}</a>
            </div>
            {store.location && <p className="mb-2 text-sm text-ui-muted">{store.location}</p>}
            {point && <StoreLocationMap key={store.id} lat={point.lat} lng={point.lng} name={store.name} />}
        </section>}
    </>;
}
