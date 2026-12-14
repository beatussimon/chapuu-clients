import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const src = readFileSync(
  new URL('../src/orderData.ts', import.meta.url),
  'utf8',
);
const api = {};
Function(
  'exports',
  ts.transpileModule(src, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText,
)(api);
const example = {
  id: 12,
  public_id: 'abc-123',
  store: 3,
  code: 'CHP-14DEC26-03184',
  state: 'AWAITING_PAYMENT',
  fulfillment_mode: 'TAKEAWAY',
  items: [1, 2, 2, 3].map((id) => ({ id, product: { id, name: 'p' + id } })),
};
test('tracking reflects verification and terminal states without claiming payment success early', () => {
  assert.equal(api.progress(example).label, 'oChecking');
  assert.equal(api.progress(example).hint, 'paymentPending');
  for (const state of ['CANCELLED', 'EXPIRED', 'REFUNDED']) {
    const order = { ...example, state };
    assert.equal(api.progress(order).stage, -1);
    assert.ok(api.terminal(order));
  }
  const rider = { ...example, fulfillment_mode: 'DELIVERY', state: 'READY' };
  assert.equal(api.progress(rider).label, 'oDispatch');
  assert.equal(api.progress({ ...rider, state: 'OUT_FOR_DELIVERY' }).stage, 4);
  assert.equal(api.progress({ ...rider, state: 'COMPLETED' }).stage, 5);
  assert.equal(
    api.progress({ ...example, state: 'PREPARING', fulfillment_mode: 'PICKUP' })
      .label,
    'oPacking',
  );
  assert.equal(api.orderPath(example), 'orders/abc-123/');
  assert.equal(api.orderPath({ ...example, public_id: null }), 'orders/12/');
  assert.equal(api.nextRefresh(false, false, false), null);
  assert.ok(api.nextRefresh(true, true, false) >= 15000);
  assert.ok(
    api.nextRefresh(false, true, false) > api.nextRefresh(true, true, false),
  );
  assert.ok(
    api.nextRefresh(true, true, true) > api.nextRefresh(true, true, false),
  );
});
test('handoff code requires an eligible mode, state and readable six digits', () => {
  const valid = { ...example, state: 'READY', delivery_code: '012345' };
  assert.equal(api.handoff(valid), '012345');
  for (const patch of [
    { state: 'PREPARING' },
    { fulfillment_mode: 'DELIVERY' },
    { fulfillment_mode: 'DINE_IN' },
    { is_locked: true },
    { delivery_code: '9876' },
    { delivery_code: undefined },
    { state: 'COMPLETED' },
    { is_instant_payment: true },
  ])
    assert.equal(api.handoff({ ...valid, ...patch }), undefined);
  assert.equal(
    api.handoff({
      ...valid,
      state: 'OUT_FOR_DELIVERY',
      fulfillment_mode: 'DELIVERY',
    }),
    '012345',
  );
});
test('reviews use only unreviewed products ordered by the customer', () => {
  const o = {
    ...example,
    state: 'COMPLETED',
    reviewed_products: [1],
    feedback: [{ product: 3 }],
  };
  assert.deepEqual(
    api.reviewable(o).map((p) => p.id),
    [2],
  );
  assert.deepEqual(api.reviewBody(o, 2, 4, '  Great  '), {
    store: 3,
    order: 12,
    product: 2,
    rating: 4,
    comment: 'Great',
  });
  for (const args of [
    [example, 2, 4, 'yes'],
    [o, 2, 0, 'yes'],
    [o, 2, 6, 'yes'],
    [o, 2, 4.5, 'yes'],
    [o, 3, 5, 'yes'],
    [o, 99, 5, 'yes'],
    [o, 2, 4, '  '],
  ])
    assert.equal(api.reviewBody(...args), null);
});
test('adjustments are available only for eligible scheduled orders and delivery fees', () => {
  const o = {
    ...example,
    state: 'QUEUED',
    scheduled_time: '2027-02-10T14:00:00Z',
    scheduled_start_time: '2027-02-10T13:00:00Z',
  };
  const now = Date.parse('2027-02-10T12:30:00Z');
  assert.ok(api.canReschedule(o, now));
  for (const patch of [
    { state: 'PREPARING' },
    { reschedule_status: 'PENDING' },
    { reschedule_request_count: 2 },
    { reschedule_count: 1 },
  ])
    assert.ok(!api.canReschedule({ ...o, ...patch }, now));
  assert.ok(!api.canReschedule(o, Date.parse('2027-02-10T13:01:00Z')));
  const d = {
    ...o,
    fulfillment_mode: 'DELIVERY',
    delivery_fee_status: 'AGREED',
  };
  assert.ok(api.feeRequestAllowed(d));
  assert.ok(!api.feeRequestAllowed({ ...d, state: 'COMPLETED' }));
  assert.ok(
    !api.feeRequestAllowed({ ...d, delivery_fee_status: 'RENEGOTIATE' }),
  );
});
test('contact links limit store-provided data to valid telephone and map destinations', () => {
  assert.equal(api.storeCall('+255 (700) 123-456'), 'tel:+255700123456');
  for (const value of [
    '*123#',
    'tel:1234',
    'javascript:alert()',
    '100',
    '+1+2+3',
  ])
    assert.equal(api.storeCall(value), undefined);
  assert.ok(api.directions({ store_location: 'A&B' }).endsWith('A%26B'));
  assert.equal(api.formatWhen('not a date', 'sw'), '');
});
