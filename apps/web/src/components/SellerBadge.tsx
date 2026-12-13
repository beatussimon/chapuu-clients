import { BadgeCheck } from 'lucide-react';

export default function SellerBadge({ business, compact = false }: { business?: boolean; compact?: boolean }) {
    const label = business ? 'Business' : 'Seller';
    return (
        <span title={label + ' account'} className="inline-flex items-center gap-1 align-middle text-xs font-bold">
            <BadgeCheck size={18} aria-hidden="true" strokeWidth={2.4}
                className={business ? 'fill-amber-400 text-amber-950' : 'fill-emerald-400 text-emerald-950'} />
            <span className={compact ? 'sr-only' : ''}>{label}</span>
        </span>
    );
}
