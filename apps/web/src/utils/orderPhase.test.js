import test from 'node:test';
import assert from 'node:assert/strict';
import { phase, featuredOrder } from './orderPhase.js';

test('confirmation, payment review and preparation remain distinct', () => {
    assert.equal(phase({ state:'AWAITING_PAYMENT' })[0], 'proof');
    assert.equal(phase({ state:'PAID' })[0], 'paid');
    assert.equal(phase({ state:'QUEUED', scheduled_time:'later' })[1], 'Preorder confirmed');
    assert.equal(phase({ state:'PREPARING' })[0], 'cook');
    assert.equal(phase({ state:'PREPARING', fulfillment_mode:'PICKUP' })[0], 'pack');
    assert.equal(phase({ state:'OUT_FOR_DELIVERY' })[0], 'ride');
    assert.equal(phase({ state:'COMPLETED' })[0], 'done');
    assert.notEqual(phase({ state:'UNKNOWN' })[0], 'done');
});

test('ready status reflects fulfilment mode', () => {
    for (const [fulfillment_mode, title] of Object.entries({
        DELIVERY: 'Ready for dispatch', TAKEAWAY: 'Ready for pickup',
        DINE_IN: 'Ready to serve', RESERVATION: 'Table and meal ready',
    })) assert.equal(phase({ state:'READY', fulfillment_mode })[1], title);
});

test('prioritize ready orders, then deliveries, then newest', () => {
    const newest = { state:'QUEUED', id:4 };
    const driver = { state:'OUT_FOR_DELIVERY', id:3 };
    const ready = { state:'READY', id:2 };
    assert.equal(featuredOrder([newest, driver, ready]), ready);
    assert.equal(featuredOrder([newest, driver]), driver);
    assert.equal(featuredOrder([newest]), newest);
    assert.equal(featuredOrder([]), undefined);
});
