import { test } from 'node:test';
import assert from 'node:assert/strict';
import { currentCart, productIds, remainingCart, quoteCart, quoteStores, tierPrice } from './price.js';
import { orderLine } from '../productOptions.js';

const store = { id: 7, discount_percent: 10, discount_minimum: 40000 };
const product = { id: 1, price: '1000', volume_prices: [
    { min_quantity: 50, unit_price: '800' },
    { min_quantity: 100, unit_price: '650' },
], options: [{ id: 'size', choices: [{ id: 'large', price_delta: 100 }] }] };

test('all units take the highest qualifying break, including above 200', () => {
    assert.deepEqual([1, 49, 50, 99, 100, 200, 201].map(n => tierPrice(product, n)),
        [1000, 1000, 800, 800, 650, 650, 650]);
});

test('mixed variants count together before extras and store minimum', () => {
    const a = { product, store, quantity: 49 };
    const b = { product, store, quantity: 1, selected_options: { size: 'large' } };
    const quote = quoteCart([a, b], store);
    assert.equal(quote.volumeSaving, 10000);
    assert.equal(orderLine(a, quote).expected_unit_price, 800);
    assert.equal(orderLine(b, quote).expected_unit_price, 900);
    assert.equal(quote.discount, 4010);
    assert.equal(quote.total, 36090);
    assert.equal(quoteCart([a, b]).total, 40100);
    assert.equal(quoteCart([{ ...a, quantity: 39 }], store).discount, 0);
    assert.equal(quoteCart([{ ...a, quantity: 40 }], store).discount, 4000);
});

test('whole shilling discounts round down', () => {
    const q = quoteCart([{ product: { id: 1, price: '199.99' }, quantity: 1 }], { discount_percent: 10 });
    assert.equal(q.discount, 19);
    assert.equal(q.total, 180.99);
});

test('native checkout retains other store carts and never pools their prices', () => {
    const a = { product, store, quantity: 40 };
    const b = { product, store: 8, quantity: 10 };
    const c = { product, store: '7', quantity: 1 };
    const cart = [a, b, c];
    assert.equal(quoteStores(cart).total, 46900);
    assert.deepEqual(remainingCart(cart, '7'), [b]);
    assert.equal(cart.length, 3);
});

test('checkout uses live rates without mutating saved lines or silently losing items', () => {
    const items = [{ product, quantity: 50 }];
    const live = { ...product, volume_prices: [{ min_quantity: 50, unit_price: '700' }] };
    assert.equal(productIds([...items, ...items]), '1');
    const updated = currentCart(items, { checkout_prices: [live] });
    assert.equal(quoteCart(updated).total, 35000);
    assert.equal(quoteCart(items).total, 40000);
    assert.equal(currentCart(items, { checkout_prices: [] }), null);
    assert.equal(currentCart(items, { checkout_prices: [{ ...live, options: [] }] }), null);
});

test('native lines include default extras and block incomplete required selections', () => {
    const choice = { id: 'large', price_delta: 50, is_default: true };
    const group = { id: 'size', required: true, type: 'single', choices: [choice] };
    const item = { product: { ...product, options: [group] }, quantity: 50 };
    const store = { checkout_prices: [item.product] };
    assert.equal(quoteCart(currentCart([item], store)).unitPrice(item), 850);
    assert.equal(currentCart([{ ...item, selected_options: { size: '' } }], store), null);
});
