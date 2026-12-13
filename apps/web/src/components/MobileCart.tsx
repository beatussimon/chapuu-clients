import { useCartClock } from './SalePrice';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, ShoppingCart } from 'lucide-react';
import { useAppStore } from '../store/useStore';
import type { CartItem } from '../types';
import { quoteStores } from '../utils/productOptions';
import { useCurrency } from '../utils/useCurrency';

function CartLink({ items, count }: { items: CartItem[]; count: number }) {
    const { formatPrice } = useCurrency();
    const [compact, setCompact] = useState(false);
    useCartClock(items);
    const quote = quoteStores(items);
    const total = formatPrice(quote.total);
    const quantity = count + (count === 1 ? ' item' : ' items');

    useEffect(() => {
        const search = document.querySelector('.catalog-search');
        const target = search || window;
        const position = () => Math.max(0, search ? search.scrollTop : window.scrollY);
        let anchor = position();
        function scroll() {
            const y = position();
            if (y < 16 || y < anchor - 24) {
                setCompact(false);
                anchor = y;
            } else if (y > anchor + 48) {
                setCompact(true);
                anchor = y;
            }
        }
        target.addEventListener('scroll', scroll, { passive: true });
        return () => target.removeEventListener('scroll', scroll);
    }, []);

    return <Link to="/cart" className="mobile-cart" data-compact={compact}
        aria-label={'View cart, ' + quantity + ', ' + total}>
        <ShoppingCart size={20} aria-hidden="true" />
        <span className="mobile-cart-count">{count}</span>
        <span className="mobile-cart-label">View cart</span>
        <span className="mobile-cart-total">{total}</span>
        <ArrowRight className="mobile-cart-arrow" size={18} aria-hidden="true" />
    </Link>;
}

export default function MobileCart() {
    const { pathname } = useLocation();
    const items: CartItem[] = useAppStore(state => state.cart);
    if (!items?.length || !(['/', '/search', '/menu'].includes(pathname) || pathname.startsWith('/collections/'))) return null;
    // Reopen the summary when the customer adds another item or returns to browsing.
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    return <>
        <span role="status" className="sr-only">Cart updated, {count} {count === 1 ? 'item' : 'items'}</span>
        <CartLink key={pathname + ':' + count} items={items} count={count} />
    </>;
}
