import assert from 'node:assert/strict';
import test from 'node:test';
import { initialOptions, mergeCart, optionText, orderLine, quoteCart, toggleChoice, validOptions } from './productOptions.js';
import { currentCart } from './price.js';

const size = { id: 'size', title: 'Size', required: true, type: 'single', choices: [
    { id: 'regular', name: 'Regular' },
    { id: 'large', name: 'Large', price_delta: '200.00' },
] };
const sauce = { id: 'sauce', title: 'Sauce', type: 'single', choices: [
    { id: 'hot', name: 'Chilli', price_delta: '50.00', is_default: true },
] };
const sides = { id: 'sides', title: 'Sides', min_selection: 1, max_selection: 2, type: 'multiple', choices: [
    { id: 'a', name: 'Rice', price_delta: 100 },
    { id: 'b', name: 'Salad', price_delta: 125 },
    { id: 'c', name: 'Beans', price_delta: 75 },
] };
const product = { id: 7, price: '1000.00', requires_inventory: true, stock_quantity: 50,
    volume_prices: [{ min_quantity: 50, unit_price: '900.00' }], options: [size, sauce, sides] };
const store = { id: 5, checkout_prices: [product], discount_percent: 10 };
const item = { product, store, quantity: 1, selected_options: initialOptions(product) };

test('native picker requires size and sides, clears optional defaults and caps selected extras', () => {
    const selections = initialOptions(product);
    assert.deepEqual(selections, { size: '', sauce: 'hot', sides: [] });
    assert.equal(mergeCart([], item), null);
    assert.equal(currentCart([item], store), null);
    selections.size = toggleChoice(size, selections.size, 'large');
    assert.equal(toggleChoice(size, selections.size, 'large'), 'large');
    assert.equal(validOptions(product, selections), false);
    selections.sauce = toggleChoice(sauce, selections.sauce, 'hot');
    assert.equal(selections.sauce, '');
    for (const key of ['a', 'c', 'b']) selections.sides = toggleChoice(sides, selections.sides, key);
    assert.deepEqual(selections.sides, ['a', 'c']);
    assert.equal(validOptions(product, selections), true);
    selections.sides = toggleChoice(sides, selections.sides, 'a');
    assert.deepEqual(selections.sides, ['c']);
    assert.equal(optionText({ ...item, selected_options: selections }), 'Size: Large · Sides: Beans');
});

test('native variants share quantity tiers, preserve selections in the API payload and merge on edit', () => {
    const small = { ...item, id: 'one', quantity: 49, selected_options: { size: 'regular', sauce: '', sides: ['a'] } };
    const large = { ...item, id: 'two', selected_options: { size: 'large', sauce: 'hot', sides: ['b', 'c'] } };
    const lines = mergeCart([small], large);
    assert.equal(lines.length, 2);
    const refreshed = currentCart(lines, store);
    const quote = quoteCart(refreshed, store);
    assert.deepEqual(refreshed.map(line => orderLine(line, quote)), [
        { product: 7, quantity: 49, selected_options: small.selected_options, expected_unit_price: 1000 },
        { product: 7, quantity: 1, selected_options: large.selected_options, expected_unit_price: 1350 },
    ]);
    assert.equal(quote.total, 45315);
    assert.equal(quote.discount, 5035);
    assert.equal(mergeCart(lines, large), null);
    const merged = mergeCart(lines, { ...large, selected_options: small.selected_options }, large);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].quantity, 50);
    assert.equal(quoteCart(merged, store).total, 45000);
});
