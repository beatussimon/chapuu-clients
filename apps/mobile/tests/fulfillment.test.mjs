import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const source = readFileSync(
  new URL('../src/fulfillmentData.ts', import.meta.url),
  'utf8',
);
const f = {};
Function(
  'exports',
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)(f);
const cafe = { id: 4, store_type: 'RESTAURANT' };
const shop = { ...cafe, store_type: 'SHOP' };
const tables = [
  { store: 4, id: 71, is_active: true },
  { store: 43, id: 99, is_active: true },
  { store: 4, id: 70, is_active: false },
];
const now = Date.parse('2026-12-18T21:30:00Z');
const point = { latitude: -6.7921234, longitude: 39.2189125, accuracy: 22 };
const draft = {
  phone: '0755123456',
  directions: '  Blue entrance  ',
  delivery: { point, name: 'Ubungo' },
  table: 71,
};
test('checkout never carries a phone, table, GPS or notes into another fulfillment method', () => {
  assert.deepEqual(f.fulfillmentFields(cafe, draft), {
    fulfillment_mode: 'TAKEAWAY',
  });
  assert.deepEqual(f.fulfillmentFields(shop, draft), {
    fulfillment_mode: 'PICKUP',
  });
  assert.equal(
    f.fulfillmentFields(shop, { ...draft, mode: 'DINE_IN' }, tables),
    null,
  );
  assert.equal(f.fulfillmentFields(cafe, { ...draft, mode: 'PICKUP' }), null);
});
test('delivery validates phone, accuracy and coordinates and never invents a fee', () => {
  for (const value of [
    '+255 755 123 456',
    '255755123456',
    '0755123456',
    '755123456',
  ])
    assert.equal(f.deliveryPhone(value), '755123456');
  for (const value of ['07', '+254755123456', 'xx0755123456', '07551234561'])
    assert.equal(f.deliveryPhone(value), '');
  for (const change of [
    { accuracy: 101 },
    { accuracy: null },
    { latitude: 93 },
    { longitude: Infinity },
    { accuracy: -5 },
    { latitude: 0 },
  ])
    assert.equal(f.validFix({ ...point, ...change }), false);
  const delivery = { ...draft, mode: 'DELIVERY' };
  assert.deepEqual(f.fulfillmentFields(cafe, delivery), {
    fulfillment_mode: 'DELIVERY',
    customer_phone: '+255755123456',
    delivery_location: 'Ubungo',
    delivery_latitude: point.latitude.toFixed(6),
    delivery_longitude: point.longitude.toFixed(6),
    delivery_directions: 'Blue entrance',
  });
  assert.equal(f.fulfillmentFields(shop, { ...delivery, phone: '' }), null);
  assert.equal(
    f.fulfillmentFields(shop, { ...delivery, delivery: undefined }),
    null,
  );
});
test('QR code only applies to an active table at this restaurant', () => {
  assert.equal(f.forStore({ storeId: 3, id: 71 }, 4), undefined);
  assert.equal(f.forStore({ storeId: 4, id: 71 }, 4), 71);
  const dine = { ...draft, mode: 'DINE_IN' };
  for (const table of [undefined, 0, 70, 99, 100])
    assert.equal(f.fulfillmentFields(cafe, { ...dine, table }, tables), null);
  assert.equal(f.fulfillmentFields(cafe, dine, undefined), null);
  assert.deepEqual(f.fulfillmentFields(cafe, dine, tables), {
    fulfillment_mode: 'DINE_IN',
    table: 71,
  });
  assert.deepEqual(
    f.fulfillmentFields(
      { ...cafe, requires_table_for_dine_in: false },
      { ...dine, table: undefined },
      [],
    ),
    { fulfillment_mode: 'DINE_IN' },
  );
});
test('EAT scheduling honors midnight, validates custom prep and rejects stale requests', () => {
  assert.equal(f.eastAfrica(now), '2026-12-19T00:30');
  const schedule = { day: '2026-12-19', clock: f.asClock('0130') };
  assert.deepEqual(f.scheduledFields(schedule, now), {
    scheduled_time: '2026-12-18T22:30:00.000Z',
    prep_time_option: 'DYNAMIC',
  });
  assert.deepEqual(f.scheduledFields({ ...schedule, lead: '15' }, now), {
    scheduled_time: '2026-12-18T22:30:00.000Z',
    prep_time_option: 'CUSTOM',
    scheduled_start_time: '2026-12-18T22:15:00.000Z',
  });
  for (const change of [
    { lead: '0' },
    { lead: '60' },
    { clock: '25:45' },
    { clock: '00:30' },
    { clock: '--:--' },
    { day: '2027-02-30' },
  ])
    assert.equal(f.scheduledFields({ ...schedule, ...change }, now), null);
  assert.equal(f.scheduledFields(schedule, now + 3600000), null);
});
test('only future, confirmed, verified and unused reservation can be linked', () => {
  const booking = {
    id: 2,
    store: 4,
    status: 'CONFIRMED',
    linked_order: null,
    verified_at: '2026-12-18T00:00Z',
    reservation_time: '2026-12-19T12:30Z',
  };
  const reserve = {
    ...draft,
    mode: 'RESERVATION',
    schedule: { day: '2020-01-01', clock: '12:00' },
  };
  const build = (b) => f.fulfillmentFields(cafe, reserve, tables, 2, b, now);
  assert.deepEqual(build(booking), {
    fulfillment_mode: 'RESERVATION',
    reservation: 2,
  });
  for (const change of [
    { id: 1 },
    { store: 1 },
    { status: 'PENDING' },
    { verified_at: null },
    { linked_order: {} },
    { reservation_time: '2020-01-01T00:00Z' },
  ])
    assert.equal(build({ ...booking, ...change }), null);
});
