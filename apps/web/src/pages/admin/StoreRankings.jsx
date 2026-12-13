import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { StoreName } from '../../components/SellerBadge';
import { ReviewStar } from '../../components/ReviewStars';

const metrics = {
    most_sales: ['Sales', 'Gross sales from completed orders, all time.'],
    most_orders: ['Orders', 'Completed orders, all time.'],
    loved: ['Ratings', 'Average rating, with more reviews breaking ties.'],
    lazy: ['Fewest orders', 'Fewest completed orders, all time. Includes stores at least three days old.'],
};

export default function StoreRankings({ data, failed, retry, formatPrice }) {
    const [metric, setMetric] = useState('most_sales');
    const rows = data?.[metric] || [];
    const ratings = metric === 'loved';
    const maximum = ratings ? 5 : Math.max(1, ...rows.map(row => row.value));

    return <details className="admin-panel admin-rankings group rounded-2xl px-4 md:px-6">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 font-bold">
            Store rankings
            <ChevronDown className="text-ui-muted group-open:rotate-180" size={18} aria-hidden="true" />
        </summary>
        <div className="pb-4">
            <div role="group" aria-label="Rank stores by" className="flex flex-wrap gap-1 border-t border-ui-border pt-3">
                {Object.entries(metrics).map(([key, [label]]) =>
                    <button key={key} type="button" aria-pressed={key === metric} onClick={() => setMetric(key)}
                        className="min-h-11 px-3 text-sm text-ui-muted hover:bg-ui-inset aria-pressed:bg-ui-primary aria-pressed:text-ui-on-primary">
                        {label}
                    </button>)}
            </div>
            <p className="my-3 text-sm text-ui-muted">{metrics[metric][1]}</p>
            {failed && <p role="alert" className="text-sm admin-error-text">
                Rankings could not be refreshed. <button type="button" onClick={retry} className="min-h-11 underline">Retry</button>
            </p>}
            {!data && !failed && <p role="status">Loading rankings…</p>}
            {data && !rows.length && !failed && <p className="py-4 text-sm text-ui-muted">No qualifying stores yet.</p>}
            <ol aria-label={metrics[metric][0]} className="divide-y divide-ui-border text-sm">
                {rows.map((item, index) => {
                    const count = ratings ? item.rating_count : item.value;
                    return <li key={item.store_id} className="admin-rank">
                        <span className="tabular-nums text-ui-muted">{index + 1}</span>
                        <div className="min-w-0">
                            <div className="font-semibold"><StoreName business={item.store_is_business}>{item.store_name}</StoreName></div>
                            {item.location && <div className="mt-0.5 text-xs text-ui-muted">{item.location}</div>}
                        </div>
                        <div className="admin-rank-bar" aria-hidden="true">
                            <div style={{ width: ((ratings ? item.rating : item.value) / maximum * 100) + '%' }} />
                        </div>
                        <div className="text-right font-semibold tabular-nums">
                            {ratings ? <>
                                <span className="inline-flex items-center gap-1"><ReviewStar size={14} />{item.rating.toFixed(1)}</span>
                                <div className="text-xs font-normal text-ui-muted">{count} {count === 1 ? 'review' : 'reviews'}</div>
                            </> : metric === 'most_sales' ? formatPrice(item.value) :
                                count.toLocaleString() + (count === 1 ? ' order' : ' orders')}
                        </div>
                    </li>;
                })}
            </ol>
        </div>
    </details>;
}
