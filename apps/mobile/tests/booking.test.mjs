import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(file) {
  const source = readFileSync(
    new URL('../src/' + file + '.ts', import.meta.url),
    'utf8',
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  Function('exports', outputText)(exports);
  return exports;
}
const {
  slots,
  eatDay,
  atMinute,
  restaurantHours,
  holdSeconds,
  canChange,
  arrivalFields,
} = load('booking');
const now = Date.parse('2026-12-14T21:00:00Z');
const day = eatDay(now);
const policy = {
  id: 3,
  tables: 5,
  hours: '08:00 - 23:00',
  policy: { enabled: true, deposit: '1000.00' },
  payment_numbers: [{ account_number: '000' }],
};
test('arrival and cutoff checks follow East Africa time even on a different device timezone', () => {
  assert.equal(
    new Date(atMinute(day, 0)).toISOString(),
    '2026-12-14T21:00:00.000Z',
  );
  assert.equal(
    new Date(atMinute(day + 1, 540)).toISOString(),
    '2026-12-16T06:00:00.000Z',
  );
  assert.equal(slots('24 HOURS', day, 60, false, now)[0], 30);
  assert.equal(slots('24/7', day, 60, true, now)[0], 135);
  assert.equal(slots('24/7', day, 60, false, now).at(-1), 1425);
  assert.equal(
    slots('18:00 - 02:00', day, 60, false, now)
      .filter((x) => x < 1000)
      .at(-1),
    60,
  );
  assert.deepEqual(restaurantHours('12:00 PM - 12:00 AM'), {
    start: 720,
    end: 1440,
    allDay: false,
  });
  assert.deepEqual(
    slots('09:00 am - 10:00 AM', day, 45, false, now),
    [540, 555],
  );
  assert.deepEqual(slots('unknown', day, 60, false, now), []);
});
test('new bookings include server terms and moves only include arrival', () => {
  const input = {
    day,
    minute: 540,
    duration: 60,
    guests: 4,
    policy,
    moving: false,
    now,
  };
  const reservation_time = '2026-12-15T06:00:00.000Z';
  assert.deepEqual(arrivalFields(input), {
    reservation_time,
    duration_minutes: 60,
    guest_count: 4,
    store: 3,
    deposit_amount: '1000.00',
  });
  assert.deepEqual(arrivalFields({ ...input, moving: true }), {
    reservation_time,
  });
  for (const patch of [
    { minute: 1335 },
    { guests: 501 },
    { guests: 2.5 },
    { policy: { ...policy, tables: 0 } },
    { policy: { ...policy, payment_numbers: [] } },
  ])
    assert.equal(arrivalFields({ ...input, ...patch }), null);
});
test('only unpaid current holds allow deposits and linked meals block changes', () => {
  const booking = {
    status: 'PENDING',
    reference: '',
    reservation_time: new Date(now + 1800000).toISOString(),
    hold_until: new Date(now + 900000).toISOString(),
    can_modify: true,
  };
  assert.equal(holdSeconds(booking, now), 900);
  assert.equal(holdSeconds(booking, now + 900000), 0);
  assert.equal(holdSeconds({ ...booking, reference: 'demo' }, now), 0);
  assert.equal(holdSeconds({ ...booking, status: 'CONFIRMED' }, now), 0);
  assert.equal(canChange(booking, now), true);
  assert.equal(canChange({ ...booking, linked_order: {} }, now), false);
  assert.equal(canChange({ ...booking, reference: 'demo' }, now), false);
  assert.equal(
    canChange(
      {
        ...booking,
        status: 'CONFIRMED',
        reservation_time: new Date(now + 10800000).toISOString(),
      },
      now,
    ),
    true,
  );
});
test('every reservation string has three translations', () => {
  for (const tuple of Object.values(load('bookingWords').bookingWords)) {
    assert.equal(tuple.length, 3);
    assert.ok(tuple.every((s) => s.trim().length));
  }
});
