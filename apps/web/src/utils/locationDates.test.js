import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateRange } from './locationDates.js';

test('location presets use Tanzania midnight and inclusive dates', () => {
    const midnight = new Date('2025-12-31T21:00:00Z');
    assert.deepEqual(dateRange('today', midnight), { from: '2026-01-01', to: '2026-01-01' });
    assert.deepEqual(dateRange('yesterday', midnight), { from: '2025-12-31', to: '2025-12-31' });
    assert.deepEqual(dateRange('week', midnight), { from: '2025-12-29', to: '2026-01-01' });
    assert.deepEqual(dateRange('last30', midnight), { from: '2025-12-03', to: '2026-01-01' });
});

test('calendar months handle leap days and year boundaries', () => {
    assert.deepEqual(dateRange('previous', new Date('2024-03-31')), { from: '2024-02-01', to: '2024-02-29' });
    assert.deepEqual(dateRange('previous', new Date('2024-01-01')), { from: '2023-12-01', to: '2023-12-31' });
    assert.equal(dateRange('year', new Date('2024-12-30')).from, '2024-01-01');
});
