import { useCartClock } from './SalePrice';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Minus, Plus, ShoppingCart } from 'lucide-react';
import { useAppStore } from '../store/useStore';
import type { CartItem } from '../types';
import { lineKey, optionText, quoteStores } from '../utils/productOptions';
import { useCurrency } from '../utils/useCurrency';
import CatalogImage from './CatalogImage';

export default function DesktopCart({ items }: { items: CartItem[] }) {
    const { updateQuantity, clearCart } = useAppStore();
    const { formatPrice } = useCurrency();
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    const count = items.reduce((sum, line) => sum + line.quantity, 0);
    useCartClock(items);
    const quote = quoteStores(items);
    const total = formatPrice(quote.total);

    useEffect(() => {
        if (!open) return;
        const outside = (event: Event) => {
            if (!root.current?.contains(event.target as Node)) setOpen(false);
        };
        const escape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            toggle.current?.focus();
        };
        document.addEventListener('pointerdown', outside);
        document.addEventListener('focusin', outside);
        document.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', outside);
            document.removeEventListener('focusin', outside);
            document.removeEventListener('keydown', escape);
        };
    }, [open]);

    return <div ref={root} className="relative">
        <div className="flex items-center rounded-full bg-ui-inset">
            <Link to="/cart" aria-label={'Cart, ' + count + ' items, ' + total}
                className="flex min-h-11 items-center gap-2 pl-4 text-sm font-semibold">
                <ShoppingCart size={20} />{count}<span className="hidden xl:inline">· {total}</span>
            </Link>
            <button type="button" ref={toggle} onClick={() => setOpen(!open)} aria-expanded={open}
                aria-label="Cart preview" className="grid size-11 place-items-center rounded-full hover:bg-ui-text/5">
                <ChevronDown size={16} className={open ? 'rotate-180' : ''} />
            </button>
        </div>
        {open && <aside aria-label="Your cart"
            className="absolute right-0 top-full mt-2 flex max-h-[calc(100dvh-6rem)] w-80 flex-col rounded-2xl bg-ui-panel py-3 text-ui-text shadow-xl">
            <div className="flex items-center justify-between px-4">
                <h2 className="font-semibold">Your cart</h2>
                <button className="min-h-10 text-sm text-ui-muted hover:text-ui-error-text" onClick={() => clearCart()}>Clear</button>
            </div>
            <ul className="max-h-72 min-h-0 space-y-3 overflow-y-auto overscroll-contain px-4 py-2 [scrollbar-width:thin]">
                {items.map(item => <li key={lineKey(item)} className="flex items-center gap-2">
                    <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-ui-inset">
                        <CatalogImage alt="" src={item.product.image_url} thumbnailUrl={null} />
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                        <p className="line-clamp-2 font-semibold">{item.product.name}</p>
                        {optionText(item) && <p className="line-clamp-2 text-xs text-ui-muted">{optionText(item)}</p>}
                        <p className="text-xs text-ui-muted">{formatPrice(quote.unitPrice(item) * item.quantity)}</p>
                    </div>
                    <div className="flex items-center gap-1 text-sm font-medium">
                        {[-1, 1].map(delta => <button key={delta} type="button"
                            aria-label={(delta === 1 ? 'Increase ' : 'Decrease ') + item.product.name}
                            onClick={() => updateQuantity(lineKey(item), item.quantity + delta)}
                            className={'grid size-8 place-items-center rounded-full bg-ui-inset ' + (delta === 1 ? 'order-last' : '')}>
                            {delta === 1 ? <Plus size={14} /> : <Minus size={14} />}
                        </button>)}
                        {item.quantity}
                    </div>
                </li>)}
            </ul>
            <Link to="/cart" className="mx-4 mt-2 flex min-h-11 items-center justify-between rounded-xl bg-ui-primary px-4 text-sm font-semibold text-ui-on-primary">
                Review cart <span>{total}</span>
            </Link>
        </aside>}
    </div>;
}
