import test from 'node:test';
import assert from 'node:assert/strict';
import { relatedProducts } from './relatedProducts.js';

const product = { id: 1, category: 7, store: 42 };
const item = (id, extra) => ({ ...product, id, ...extra });

test('suggest only distinct available alternatives from the current store', () => {
    const menu = [product, item(2, { store: 43 }), item(3, { is_active: false }),
        item(4, { computed_is_available: false }), item(5, { requires_inventory: true, stock_quantity: 0 }),
        item(6, { store: undefined }), item(7), item(7)];
    assert.deepEqual(relatedProducts(menu, product, 42), [item(7)]);
    assert.deepEqual(relatedProducts([product], product, 42), []);
});

test('prioritize the same category and fill at most two rows of two', () => {
    const menu = [item(2, { category: 8 }), item(3), item(4, { category: 9 }), item(5), item(6)];
    assert.deepEqual(relatedProducts(menu, product, 42).map(p => p.id), [3, 5, 6, 2]);
});

test('a fresh menu reflects sellout, restock and price changes', () => {
    const other = item(2, { requires_inventory: true, stock_quantity: 1, price: '100' });
    assert.equal(relatedProducts([other], product, 42)[0].price, '100');
    other.stock_quantity = 0;
    assert.deepEqual(relatedProducts([other], product, 42), []);
    other.stock_quantity = 2;
    other.price = '120';
    assert.equal(relatedProducts([other], product, 42)[0].price, '120');
});
