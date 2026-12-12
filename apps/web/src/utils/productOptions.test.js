import test from 'node:test';
import assert from 'node:assert/strict';
import { initialOptions, validOptions, mergeCart, orderLine, unitPrice, lineKey, optionText } from './productOptions.js';

const product = {
    id: 7, price: '10.20', requires_inventory: true, stock_quantity: 4,
    options: [
        { id: 'size', title: 'Size', type: 'single', required: true, choices: [
            { id: 'small', name: 'Small' }, { id: 'large', name: 'Large', price_delta: 2.40 },
        ] },
        { id: 'seasoning', title: 'Seasoning', type: 'single', choices: [
            { id: 'hot', name: 'Hot', is_default: true, price_delta: .10 },
        ] },
        { id: 'sides', title: 'Sides', type: 'multiple', min_selection: 1, max_selection: 2, choices: [
            { id: 'rice', name: 'Rice', price_delta: .30 },
            { id: 'beans', name: 'Beans', price_delta: .20 },
            { id: 'chips', name: 'Chips' },
        ] },
    ],
};
const selection = { size: 'large', seasoning: '', sides: ['rice', 'beans'] };
const item = { product, quantity: 2, selected_options: selection };

test('defaults are explicit and a required choice cannot be skipped', () => {
    const defaults = initialOptions(product);
    assert.deepEqual(defaults, { size: '', seasoning: 'hot', sides: [] });
    assert.equal(validOptions(product, defaults), false);
    assert.equal(validOptions(product, selection), true);
    assert.equal(mergeCart([], { product, quantity: 1 }), null);
});

test('reject stale, duplicate, missing, excessive or incorrectly typed choices', () => {
    for (const overrides of [{ size: 'removed' }, { sides: [] }, { sides: 'rice' }, { sides: ['rice', 'rice'] },
        { sides: ['rice', 'beans', 'chips'] }, { oldGroup: '' }, { size: ['small'] }]) {
        assert.equal(validOptions(product, { ...selection, ...overrides }), false);
    }
});

test('clearing a paid default is preserved and totals include only selected choices', () => {
    assert.equal(unitPrice(item), 13.10);
    assert.equal(optionText(item), 'Size: Large · Sides: Rice, Beans');
    assert.deepEqual(orderLine(item), { product: 7, quantity: 2, selected_options: selection, expected_unit_price: 13.10 });
});

test('matching configurations merge regardless of order and distinct ones share stock', () => {
    const reversed = { ...item, selected_options: { ...selection, sides: ['beans', 'rice'] } };
    const small = { ...item, selected_options: { ...selection, size: 'small' } };
    assert.equal(lineKey(item), lineKey(reversed));
    assert.equal(mergeCart([item], reversed)[0].quantity, 4);
    const cart = mergeCart([item], small);
    assert.equal(cart.length, 2);
    assert.equal(mergeCart(cart, small), null);
    assert.deepEqual(mergeCart(cart, small, item), [{ ...small, quantity: 4 }]);
    assert.equal(cart[0], item);
});

test('plain legacy lines keep numeric keys and support quantity changes', () => {
    const plain = { product: { id: 6, price: '3.10' }, quantity: 1 };
    assert.equal(lineKey(plain), 6);
    assert.equal(unitPrice(plain), 3.10);
    assert.equal(mergeCart([plain], { ...plain, quantity: 3 }, plain)[0].quantity, 3);
});
