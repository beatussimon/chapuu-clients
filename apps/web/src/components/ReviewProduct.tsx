import CustomerSelect from './CustomerSelect';
import type { Order } from '../types';

export function remainingProducts(order: Order, submitted = new Set<string>()) {
    const products = new Map<number, string>();
    for (const { product } of order.items ?? []) {
        if (product?.id && !order.reviewed_products?.includes(product.id) && !submitted.has(order.id + '/' + product.id)) {
            products.set(product.id, product.name);
        }
    }
    return [...products];
}

export function ReviewProduct({ products, value, onChange }: {
    products: [number, string][];
    value: number;
    onChange: (id: number) => void;
}) {
    if (products.length === 1) return <p className="mt-2 break-words">{products[0][1]}</p>;
    return <div className="mt-3">
        <CustomerSelect aria-label="Product to review" className="customer-order-input" value={value}
            onChange={event => onChange(Number(event.target.value))}>
            {products.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </CustomerSelect>
    </div>;
}
