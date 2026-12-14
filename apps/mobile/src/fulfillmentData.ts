export type Target = { storeId: number; id: number };
export type Mode =
  | 'TAKEAWAY'
  | 'PICKUP'
  | 'DINE_IN'
  | 'RESERVATION'
  | 'DELIVERY';
export type Table = {
  id: number;
  store?: number;
  number: string;
  is_active: boolean;
};
export type Booking = {
  id: number;
  store: number;
  reservation_time: string;
  status: string;
  verified_at: string | null;
  linked_order: unknown;
};
export type CheckoutStore = {
  id: number;
  store_type: string;
  requires_table_for_dine_in?: boolean;
};
export type Position = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
};
export type Dropoff = { point: Position; name: string };
export type Schedule = { day: string; clock: string; lead?: string };
export type Plan = {
  mode?: Mode;
  table?: number;
  delivery?: Dropoff;
  directions: string;
  phone: string;
  schedule?: Schedule;
};
export function forStore(target: Target | undefined, storeId: number) {
  if (
    target &&
    target.storeId === storeId &&
    Number.isSafeInteger(target.id) &&
    target.id > 0
  )
    return target.id;
}
export function availableTables(rows: Table[] | undefined, storeId: number) {
  return Array.isArray(rows)
    ? rows.filter(
        (row) =>
          row.is_active === true &&
          Number.isSafeInteger(row.id) &&
          row.id > 0 &&
          (row.store === undefined || row.store === storeId),
      )
    : [];
}
export function deliveryPhone(value: string) {
  const input = value.trim().replace(/[\s()-]/g, '');
  return /^(?:\+?255|0)?[1-9][0-9]{8}$/.test(input) ? input.slice(-9) : '';
}
// Onboarding's deliberately coarsened coordinates aren't a delivery pin.
export function validFix({ latitude, longitude, accuracy }: Position) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180 &&
    Number(latitude.toFixed(6)) !== 0 &&
    Number(longitude.toFixed(6)) !== 0 &&
    accuracy != null &&
    Number.isFinite(accuracy) &&
    accuracy >= 0 &&
    accuracy <= 100
  );
}
export function bookingValid(
  value: Booking | undefined,
  id: number | undefined,
  store: number,
  now: number,
) {
  return !!(
    value &&
    id &&
    value.id === id &&
    value.store === store &&
    value.status === 'CONFIRMED' &&
    value.verified_at &&
    value.linked_order === null &&
    Date.parse(value.reservation_time) > now
  );
}
// Tanzania has fixed UTC+03:00. Keep the date stable if checkout crosses midnight.
export function eastAfrica(ms: number) {
  return new Date(ms + 10800000).toISOString().slice(0, 16);
}
export function asClock(input: string) {
  const digits = input.replace(/[^0-9]/g, '').slice(0, 4);
  return digits.length <= 2
    ? digits
    : digits.slice(0, 2) + ':' + digits.slice(2);
}
export function scheduledFields(time: Schedule | undefined, now: number) {
  if (!time) return {};
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(time.day) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time.clock)
  )
    return null;
  const value = time.day + 'T' + time.clock;
  const end = Date.parse(value + ':00+03:00');
  if (!(end > now) || eastAfrica(end) !== value) return null;
  const scheduled_time = new Date(end).toISOString();
  if (time.lead === undefined)
    return { scheduled_time, prep_time_option: 'DYNAMIC' };
  if (!/^\d{1,4}$/.test(time.lead) || Number(time.lead) < 1) return null;
  const start = end - Number(time.lead) * 60000;
  if (start <= now) return null;
  return {
    scheduled_time,
    prep_time_option: 'CUSTOM',
    scheduled_start_time: new Date(start).toISOString(),
  };
}
export function effectiveMode(store: CheckoutStore, plan: Plan): Mode {
  const shop = store.store_type === 'SHOP';
  if (!plan.mode) return shop ? 'PICKUP' : 'TAKEAWAY';
  return plan.mode;
}
// Whitelist the selected method's fields. Never attach coordinates or a table to unrelated orders.
export function fulfillmentFields(
  store: CheckoutStore,
  plan: Plan,
  tables: Table[] | undefined,
  reservationId: number | undefined,
  booking: Booking | undefined,
  now = Date.now(),
) {
  const fulfillment_mode = effectiveMode(store, plan);
  const shop = store.store_type === 'SHOP';
  if (fulfillment_mode === 'RESERVATION') {
    if (shop || !bookingValid(booking, reservationId, store.id, now))
      return null;
    return { fulfillment_mode, reservation: reservationId };
  }
  const schedule = scheduledFields(plan.schedule, now);
  if (!schedule) return null;
  const base = { fulfillment_mode, ...schedule };
  if (fulfillment_mode === 'DINE_IN') {
    if (shop) return null;
    if (!plan.table)
      return store.requires_table_for_dine_in === false ? base : null;
    return availableTables(tables, store.id).some((t) => t.id === plan.table)
      ? { ...base, table: plan.table }
      : null;
  }
  if (fulfillment_mode === 'DELIVERY') {
    const phone = deliveryPhone(plan.phone);
    const d = plan.delivery;
    if (!phone || !d?.name.trim() || !validFix(d.point)) return null;
    return {
      ...base,
      customer_phone: '+255' + phone,
      delivery_location: d.name.trim(),
      delivery_latitude: d.point.latitude.toFixed(6),
      delivery_longitude: d.point.longitude.toFixed(6),
      ...(plan.directions.trim()
        ? { delivery_directions: plan.directions.trim() }
        : {}),
    };
  }
  return fulfillment_mode === (shop ? 'PICKUP' : 'TAKEAWAY') ? base : null;
}
