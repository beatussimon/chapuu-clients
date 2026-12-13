import test from 'node:test';
import assert from 'node:assert/strict';
import { ratingSummary } from './ratingSummary.js';

test('the chart uses every rating, with the most common score filling its track', () => {
    const summary = ratingSummary({ '5': 2, '4': 4, '3': 1, '2': 0, '1': 1 });
    assert.equal(summary.average, 3.75);
    assert.equal(summary.total, 8);
    assert.deepEqual(summary.rows.map(row => row.stars), [5, 4, 3, 2, 1]);
    assert.deepEqual(summary.rows.map(row => row.width), [50, 100, 25, 0, 25]);
});

test('empty reviews have no chart and a single rating has a full bar', () => {
    assert.equal(ratingSummary(undefined), null);
    assert.equal(ratingSummary({ 5: 0 }), null);
    const single = ratingSummary({ 3: 1 });
    assert.equal(single.average, 3);
    assert.equal(single.rows[2].width, 100);
});
