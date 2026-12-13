import { test } from 'node:test';
import assert from 'node:assert/strict';
import { branchCurves, branchName } from './branchCurves.js';

const report = {
    main_id: 1, brand: 'Chapuu',
    trend: [{ at: 'first' }, { at: 'quiet' }, { at: 'last' }],
    stores: [
        { id: 1, name: 'Chapuu', trend: { first: { orders: 8, sales: 1200 } } },
        { id: 2, name: 'Chapuu - Masaki branch', trend: { first: { orders: 4, sales: 600 }, last: { orders: 2, sales: 5000 } } },
    ],
};

test('curves share the time axis and fill inactive branch intervals with zero', () => {
    const { series, points, peak } = branchCurves(report, 'orders', []);
    assert.deepEqual(series.map(s => s.label), ['Main location', 'Masaki']);
    assert.deepEqual(points.map(p => [p.store_1, p.store_2]), [[8, 4], [0, 0], [0, 2]]);
    assert.equal(peak.value, 8);
    assert.notEqual(series[0].color, series[1].color);
});

test('a hidden branch does not contribute to the visible peak or change the other colors', () => {
    const orders = branchCurves(report, 'orders', [1]);
    const sales = branchCurves(report, 'sales', [1]);
    assert.equal(orders.visible.length, 1);
    assert.equal(orders.peak.value, 4);
    assert.equal(sales.peak.value, 5000);
    assert.equal(sales.peak.at, 'last');
    assert.equal(orders.visible[0].color, sales.visible[0].color);
    assert.equal(branchCurves(report, 'orders', [1, 2]).visible.length, 2);
});

test('single locations and older reports keep their original combined trend', () => {
    assert.equal(branchCurves({ ...report, stores: report.stores.slice(0, 1) }, 'orders', []), null);
    assert.equal(branchCurves({ ...report, stores: [{}, {}] }, 'orders', []), null);
});

test('location select shows the branch first without shortening unrelated stores', () => {
    assert.equal(branchName('Chapuu Daily Supermarket - Masaki branch', 'Chapuu Daily Supermarket'), 'Masaki');
    assert.equal(branchName('Other - North branch', 'Chapuu'), 'Other - North branch');
    assert.equal(branchName('Chapuu', 'Chapuu'), 'Chapuu');
});
