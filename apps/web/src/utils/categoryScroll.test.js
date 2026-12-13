import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryScrollState } from './categoryScroll.js';

test('category arrows follow the scroll position, including fractional offsets at either end', () => {
    const arrows = scrollLeft => {
        const { previous, next } = categoryScrollState({ clientWidth: 350, scrollWidth: 950, scrollLeft });
        return [previous, next];
    };
    assert.deepEqual(arrows(0.5), [false, true]);
    assert.deepEqual(arrows(260), [true, true]);
    assert.deepEqual(arrows(599.5), [true, false]);
});

test('opening search can make an otherwise fitting row scrollable', () => {
    const row = { clientWidth: 360, scrollWidth: 360, scrollLeft: 0 };
    assert.deepEqual(categoryScrollState(row), { previous: false, next: false, step: 272 });
    assert.equal(categoryScrollState({ ...row, scrollWidth: 520 }).next, true);
    assert.equal(categoryScrollState({ ...row, clientWidth: 800, scrollWidth: 1800 }).step, 640);
});
