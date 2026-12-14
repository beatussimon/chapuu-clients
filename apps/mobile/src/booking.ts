// Reservation dates follow the restaurant's East Africa time, regardless of device zone.
export type PaymentNumber = {
  provider: string;
  account_name?: string | null;
  account_number: string;
};
export type BookingPolicy = {
  id: number;
  name: string;
  tables: number;
  hours: string;
  policy?: { enabled: boolean; deposit: string } | null;
  payment_numbers: PaymentNumber[];
};
export type Booking = {
  id: number;
  verified_at?: string | null;
  public_id: string;
  store: number;
  store_name: string;
  reservation_time: string;
  guest_count: number;
  duration_minutes: number;
  status:
    | 'PENDING'
    | 'CONFIRMED'
    | 'CANCELLED'
    | 'COMPLETED'
    | 'ACTIVE'
    | 'NO_SHOW';
  table_number?: string;
  can_modify: boolean;
  deposit_amount: string;
  hold_until?: string | null;
  reference?: string;
  payment_numbers: PaymentNumber[];
  linked_order?: {
    code: string;
    state: string;
    total_amount: string;
    items: {
      quantity: number;
      product_name: string;
      option_summary?: string;
    }[];
  } | null;
  outcome?: 'REFUNDED' | 'RETAINED' | 'REJECTED' | '';
  outcome_note?: string;
  bill_total?: string | null;
};

const MINUTE = 60000;
const EAT = 180 * MINUTE;
const DAY = 1440 * MINUTE;
export function eatDay(utcMs: number) {
  return Math.floor((utcMs + EAT) / DAY);
}
export function atMinute(day: number, minute: number) {
  return day * DAY + minute * MINUTE - EAT;
}
export function timeLabel(minute: number) {
  return (
    String(Math.floor(minute / 60)).padStart(2, '0') +
    ':' +
    String(minute % 60).padStart(2, '0')
  );
}
export function dateLabel(day: number, locale: string) {
  return new Date(day * DAY).toLocaleDateString(locale, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}
export function arrivalLabel(time: string, locale: string) {
  const instant = Date.parse(time);
  if (!Number.isFinite(instant)) return '—';
  return (
    dateLabel(eatDay(instant), locale) +
    ' · ' +
    timeLabel(Math.floor(((instant + EAT) % DAY) / MINUTE)) +
    ' EAT'
  );
}
function clock(text: string) {
  const m = text.trim().match(/^(\d\d?):(\d\d)(?: (AM|PM))?$/);
  if (!m || Number(m[2]) > 59) return null;
  let hour = Number(m[1]);
  if (m[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (m[3] === 'PM' ? 12 : 0);
  }
  return hour < 24 ? hour * 60 + Number(m[2]) : null;
}
export function restaurantHours(hours: string) {
  const range = hours.trim().toUpperCase();
  if (['24 HOURS', '24/7', 'OPEN 24 HOURS'].includes(range))
    return { start: 0, end: 1440, allDay: true };
  const pair = range.split('-');
  if (pair.length !== 2) return null;
  const start = clock(pair[0]),
    end = clock(pair[1]);
  if (start === null || end === null) return null;
  return { start, end: end <= start ? end + 1440 : end, allDay: false };
}
export const periods = ['morning', 'afternoon', 'evening', 'night'] as const;
export function period(minute: number) {
  return minute < 360
    ? 'night'
    : minute < 720
      ? 'morning'
      : minute < 1020
        ? 'afternoon'
        : 'evening';
}
// These are eligible arrival times, not availability promises. The server locks the table on POST.
export function slots(
  hours: string,
  day: number,
  duration: number,
  moving: boolean,
  now: number,
) {
  const span = restaurantHours(hours);
  if (!span) return [];
  const earliest = now + (moving ? 120 : 15) * MINUTE;
  const result: number[] = [];
  for (let m = 0; m < 1440; m += 15) {
    const local = m < span.start ? m + 1440 : m;
    if (
      atMinute(day, m) > earliest &&
      (span.allDay || local + duration <= span.end)
    )
      result.push(m);
  }
  return result;
}
export function holdSeconds(booking: Booking, now: number) {
  if (booking.status !== 'PENDING' || booking.reference || !booking.hold_until)
    return 0;
  const end = Math.min(
    Date.parse(booking.hold_until),
    Date.parse(booking.reservation_time),
  );
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 1000)) : 0;
}
export function canChange(b: Booking, now: number) {
  if (!b.can_modify || b.linked_order) return false;
  if (b.status === 'PENDING' && !b.reference) return holdSeconds(b, now) > 0;
  return (
    ['PENDING', 'CONFIRMED'].includes(b.status) &&
    Date.parse(b.reservation_time) - now >= 120 * MINUTE
  );
}
export function canBook(config: BookingPolicy) {
  return (
    config.policy?.enabled &&
    Number(config.policy.deposit) > 0 &&
    config.tables > 0 &&
    config.payment_numbers?.some((pm) => pm.account_number) &&
    !!restaurantHours(config.hours)
  );
}
export function arrivalFields({
  day,
  minute,
  duration,
  guests,
  policy,
  moving,
  now,
}: {
  day: number;
  minute: number;
  duration: number;
  guests: number;
  policy: BookingPolicy;
  moving: boolean;
  now: number;
}) {
  if (
    !Number.isInteger(guests) ||
    guests < 1 ||
    guests > 500 ||
    duration < 15 ||
    duration > 360 ||
    !Number.isInteger(day) ||
    !Number.isInteger(duration) ||
    !slots(policy.hours, day, duration, moving, now).includes(minute)
  )
    return null;
  const reservation_time = new Date(atMinute(day, minute)).toISOString();
  if (moving) return { reservation_time };
  if (!canBook(policy)) return null;
  return {
    store: policy.id,
    reservation_time,
    guest_count: guests,
    duration_minutes: duration,
    deposit_amount: policy.policy!.deposit,
  };
}
