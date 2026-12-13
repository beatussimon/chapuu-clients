import type { ReactNode } from 'react';
import { BadgeCheck } from 'lucide-react';

// Native option menus accept plain text only.
export function storeOption(store: { name: string; is_business?: boolean }) {
    if (typeof store.is_business !== 'boolean') return store.name;
    return store.name + (store.is_business ? ' \u2713 Business' : ' \u2713 Seller');
}

export default function SellerBadge({ business, compact = false }: { business?: boolean; compact?: boolean }) {
    const label = business ? 'Business' : 'Seller';
    return (
        <span title={label + ' account'} className={'inline-flex shrink-0 items-center gap-1 align-middle ' + (compact ? '' : 'text-xs font-bold')}>
            <BadgeCheck size={compact ? '1.15em' : 18} aria-hidden="true" strokeWidth={2.4}
                className={business ? 'fill-amber-400 text-amber-950' : 'fill-emerald-400 text-emerald-950'} />
            <span className={compact ? 'sr-only' : ''}>{label}</span>
        </span>
    );
}

// Keep the mark outside the ellipsis. Old cached records may lack the owner flag.
export function StoreName({ business, truncate = false, children }: {
    business?: boolean;
    truncate?: boolean;
    children: ReactNode;
}) {
    if (!children) return null;
    const badge = typeof business === 'boolean' && <SellerBadge compact business={business} />;
    if (!truncate) return <>{children}{badge && <>{'\u00a0'}{badge}</>}</>;
    return (
        <span className="inline-flex min-w-0 max-w-full items-center gap-1 align-middle">
            <span className="truncate">{children}</span>
            {badge}
        </span>
    );
}
