import { useCartClock } from '../components/SalePrice';
import { StoreName } from '../components/SellerBadge';
import { useState } from 'react';
import OfferSummary from '../components/OfferSummary';
import { lineKey, quoteCart, optionText } from '../utils/productOptions';
import ProductDetailsModal from '../components/ProductDetailsModal';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useStore';
import { useCurrency } from '../utils/useCurrency';
import { ShoppingCart, Store, ArrowLeft, Trash2, ArrowRight } from 'lucide-react';
import OptimizedImage from '../components/OptimizedImage';
import { triggerHaptic, hapticPatterns } from '../utils/haptics';

export default function GlobalCart() {
    const { cart, removeFromCart, setSelectedStore } = useAppStore();
    const navigate = useNavigate();
    const { formatPrice } = useCurrency();

    const [editing, setEditing] = useState(null);
    const safeCart = Array.isArray(cart) ? cart : [];

    useCartClock(safeCart);

    // Group items by store
    const groupedCart = safeCart.reduce((acc, item) => {
        const storeId = item.store?.id || 'unknown';
        if (!acc[storeId]) {
            acc[storeId] = {
                store: item.store,
                items: []
            };
        }
        acc[storeId].items.push(item);
        return acc;
    }, {});

    const handleCheckoutStore = (store) => {
        triggerHaptic(hapticPatterns.medium);
        setSelectedStore(store);
        navigate('/checkout');
    };

    return (
        <div className="w-full max-w-3xl mx-auto py-2 text-ui-text min-h-[60vh]">
            <div className="flex items-center gap-4 mb-8">
                <button
                    aria-label="Go back" onClick={() => navigate(-1)}
                    className="grid size-11 shrink-0 place-items-center hover:bg-ui-inset rounded-full transition-colors text-ui-muted hover:text-ui-text"
                >
                    <ArrowLeft size={20} />
                </button>
                <div>
                    <h1 className="text-2xl sm:text-3xl font-semibold">Your cart</h1>
                    <p className="text-ui-muted text-sm mt-1">Checkout is separate for each store.</p>
                </div>
            </div>

            {safeCart.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-16">
                    <ShoppingCart size={64} className="text-ui-muted mb-6" />
                    <h2 className="text-2xl font-bold mb-2">Your cart is empty</h2>
                    <p className="text-ui-muted mb-6">Looks like you haven't added anything yet.</p>
                    <button onClick={() => navigate('/?view=places')} className="bg-ui-primary text-ui-on-primary font-bold px-6 py-3 rounded-full transition-transform hover:-translate-y-1">
                        Browse stores
                    </button>
                </div>
            ) : (
                <div className="space-y-8">
                    {Object.values(groupedCart).map((group) => {
                        const store = group.store;
                        const quote = quoteCart(group.items, store);
                        const hasStore = !!store;
                        const count = group.items.reduce((sum, item) => sum + item.quantity, 0);

                        return (
                            <div key={store?.id || 'unknown'} className="bg-ui-panel rounded-2xl p-4 sm:p-6 relative overflow-hidden">
                                {store?.image_url && (
                                    <div className="absolute inset-0 -z-10 opacity-[0.03] pointer-events-none">
                                        <OptimizedImage src={store.image_url} alt="" className="w-full h-full object-cover" eager />
                                    </div>
                                )}
                                
                                <div className="flex items-center justify-between mb-4 pb-4 border-b border-ui-border">
                                    <div className="flex items-center gap-3">
                                        {store?.image_url ? (
                                            <OptimizedImage src={store.image_url} alt={store.name} className="w-10 h-10 rounded-xl object-cover" />
                                        ) : (
                                            <div className="w-10 h-10 rounded-xl bg-ui-inset flex items-center justify-center">
                                                <Store size={20} className="text-ui-muted" />
                                            </div>
                                        )}
                                        <div>
                                            <h3 className="text-lg font-bold text-ui-text">{hasStore ? <StoreName business={store.is_business}>{store.name}</StoreName> : 'Unknown Store'}</h3>
                                            <p className="text-sm text-ui-muted">{count} item{count > 1 ? 's' : ''}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-4 mb-6">
                                    {group.items.map((item) => (
                                        <div key={lineKey(item)} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 py-2">
                                            <div className="min-w-0 break-words">
                                                <p className="font-semibold text-ui-text">{item.quantity} × {item.product.name}</p>
                                                {optionText(item) && <p className="mt-1 text-sm text-ui-muted">{optionText(item)}</p>}
                                                {item.quantity > 1 && <p className="mt-1 text-sm text-ui-muted">{formatPrice(quote.unitPrice(item))} each</p>}
                                            </div>
                                            <span className="font-bold text-ui-text tabular-nums">{formatPrice(quote.unitPrice(item) * item.quantity)}</span>
                                            <div className="col-span-2 flex items-center justify-between">
                                                <button className="min-h-11 text-sm font-semibold text-ui-text underline underline-offset-4" onClick={() => setEditing(item)}>Edit item</button>
                                                <button
                                                    aria-label={`Remove ${item.product.name}`} onClick={() => removeFromCart(lineKey(item))}
                                                    className="grid size-11 place-items-center text-ui-error-text hover:text-ui-error-text hover:bg-red-400/10 rounded-full transition-colors"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <OfferSummary quote={quote} formatPrice={formatPrice} />
                                <div className="flex flex-col sm:flex-row items-center justify-between pt-4 gap-4">
                                    <div className="flex items-center gap-2">
                                        <span className="text-ui-muted">Subtotal</span>
                                        <span className="text-xl font-bold text-ui-text">{formatPrice(quote.total)}</span>
                                    </div>
                                    <button
                                        onClick={() => handleCheckoutStore(store)}
                                        disabled={!hasStore}
                                        className="w-full sm:w-auto bg-ui-primary hover:opacity-90 text-ui-on-primary font-bold py-3 px-6 rounded-full flex items-center justify-center gap-2 transition-all hover:opacity-90 disabled:opacity-50"
                                    >
                                        Checkout <ArrowRight size={18} />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
            {editing && <ProductDetailsModal product={editing.product} store={editing.store}
                refresh initialItem={editing} onClose={() => setEditing(null)} formatPrice={formatPrice} />}
        </div>
    );
}
