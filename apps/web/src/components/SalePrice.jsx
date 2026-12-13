import { useEffect, useReducer } from 'react';
import { activePercent, salePrice } from '../utils/pricing/price';

// Refresh only at a price boundary or when a suspended page returns.
export function useSaleClock(offers) {
    const [, refresh] = useReducer(value => value + 1, 0);
    const now = Date.now();
    let next = Infinity;
    for (const offer of offers) {
        if (!Number(offer?.discount_percent)) continue;
        for (const date of [offer.discount_starts_at, offer.discount_ends_at]) {
            const time = date && Date.parse(date);
            if (time > now && time < next) next = time;
        }
    }
    useEffect(() => {
        if (!Number.isFinite(next)) return;
        let timer;
        function tick() {
            const delay = next - Date.now();
            if (delay <= 0) refresh();
            else timer = window.setTimeout(tick, Math.min(delay, 2147483647));
        }
        function resume() {
            if (Date.now() >= next) refresh();
        }
        tick();
        document.addEventListener('visibilitychange', resume);
        return () => {
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', resume);
        };
    }, [next]);
    return now;
}

export function useCartClock(items, store) {
    useSaleClock([store, ...items.flatMap(item => [item.product, item.store])]);
}

export default function SalePrice({ product, formatPrice }) {
    const now = useSaleClock([product]);
    const percent = activePercent(product, now);
    if (!percent) return formatPrice(product.price);
    return <span className="inline-flex flex-wrap items-baseline gap-x-1.5 text-ui-success-text">
        <span>{formatPrice(salePrice(product, 1, percent))}</span>
        <span className="text-xs font-semibold">−{percent}%</span>
    </span>;
}
