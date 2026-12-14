import type { MessageKey, Locale } from '@chapuu/shared/i18n';
export type Product = { id: number; name: string };
export type Purchase = {
  id: number;
  public_id?: string;
  code: string;
  store: number;
  store_name: string;
  store_image?: string;
  store_phone?: string;
  store_location?: string;
  store_latitude?: string;
  store_longitude?: string;
  state: string;
  fulfillment_mode: string;
  created_at?: string;
  updated_at?: string;
  total_amount: string;
  discount_amount?: string;
  delivery_fee?: string;
  delivery_fee_status?: string;
  delivery_location?: string;
  delivery_directions?: string;
  items?: {
    id: number;
    product: Product;
    selected_options?: Record<string, string | string[]>;
    quantity: number;
    unit_price?: string;
    option_summary?: { title: string; choices: { name: string }[] }[];
  }[];
  feedback?: { id: number; product: number; rating: number; comment: string }[];
  has_review?: boolean;
  reviewed_products?: number[];
  allergy_note?: string;
  is_locked?: boolean;
  delivery_code?: string;
  is_instant_payment?: boolean;
  scheduled_time?: string;
  reservation_time?: string;
  scheduled_start_time?: string;
  table_number?: string;
  reschedule_status?: string;
  reschedule_requested_time?: string;
  reschedule_count?: number;
  reschedule_request_count?: number;
  reschedule_rejection_reason?: string;
};
const modes: Record<string, MessageKey> = {
  DELIVERY: 'oDelivery',
  TAKEAWAY: 'oTakeout',
  PICKUP: 'oPickup',
  DINE_IN: 'oDining',
  RESERVATION: 'oReserve',
};
export function mode(order: Purchase) {
  return modes[order.fulfillment_mode];
}
export function complete(order: Purchase) {
  return ['COMPLETED', 'DELIVERED'].includes(order.state);
}
export function stopped(order: Purchase) {
  return ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(order.state);
}
export function terminal(order: Purchase) {
  return complete(order) || stopped(order);
}
export function progress(order: Purchase): {
  label: MessageKey;
  hint?: MessageKey;
  stage: number;
  count: number;
} {
  const delivery = order.fulfillment_mode === 'DELIVERY';
  const count = delivery ? 6 : 5;
  const at = (stage: number, label: MessageKey, hint?: MessageKey) => ({
    stage,
    count,
    label,
    hint,
  });
  switch (order.state) {
    case 'CREATED':
    case 'PENDING':
      return at(0, 'oPlaced', 'paymentPending');
    case 'AWAITING_PAYMENT':
      return at(0, 'oChecking', 'paymentPending');
    case 'PAID':
      return at(1, 'oPaid', order.scheduled_time ? undefined : 'oHintQueue');
    case 'CONFIRMED':
      return at(1, 'oConfirmed');
    case 'QUEUED':
      return at(1, 'oQueued', order.scheduled_time ? undefined : 'oHintQueue');
    case 'PREPARING':
      return at(
        2,
        order.fulfillment_mode === 'PICKUP' ? 'oPacking' : 'oPreparing',
        'oHintPrepare',
      );
    case 'READY':
      if (delivery) return at(3, 'oDispatch');
      if (
        order.fulfillment_mode === 'RESERVATION' ||
        order.fulfillment_mode === 'DINE_IN'
      )
        return at(3, 'oServing');
      return at(3, 'oPickupReady', 'oHintReady');
    case 'OUT_FOR_DELIVERY':
    case 'IN_DELIVERY':
      return at(count - 2, 'oRiding', 'oHintDelivery');
    case 'DELIVERED':
      return at(count - 1, 'oDelivered');
    case 'COMPLETED':
      return at(count - 1, 'oDone');
    case 'CANCELLED':
      return at(-1, 'oCancelled');
    case 'EXPIRED':
      return at(-1, 'oExpired');
    case 'REFUNDED':
      return at(-1, 'oRefund');
    default:
      return at(-1, 'oStatus');
  }
}
export function canCollect(order: Purchase) {
  return (
    (order.fulfillment_mode === 'DELIVERY' &&
      order.state === 'OUT_FOR_DELIVERY') ||
    (['PICKUP', 'TAKEAWAY'].includes(order.fulfillment_mode) &&
      order.state === 'READY')
  );
}
export function handoff(order: Purchase) {
  return !order.is_locked &&
    !order.is_instant_payment &&
    canCollect(order) &&
    /^\d{6}$/.test(order.delivery_code || '')
    ? order.delivery_code
    : undefined;
}
export function reviewable(order: Purchase): Product[] {
  if (order.state !== 'COMPLETED' || order.has_review) return [];
  const known = new Set([
    ...(order.reviewed_products || []),
    ...(order.feedback || []).map((r) => r.product),
  ]);
  const eligible: Product[] = [];
  for (const item of order.items || []) {
    const p = item.product;
    if (!p?.id || known.has(p.id)) continue;
    known.add(p.id);
    eligible.push(p);
  }
  return eligible;
}
export function reviewBody(
  order: Purchase,
  id: number,
  rating: number,
  comment: string,
) {
  if (
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !comment.trim() ||
    !reviewable(order).some((p) => p.id === id)
  )
    return null;
  return {
    store: order.store,
    order: order.id,
    product: id,
    rating,
    comment: comment.trim(),
  };
}
export function orderPath(order: Purchase) {
  return (
    'orders/' + encodeURIComponent(String(order.public_id || order.id)) + '/'
  );
}
export function storeCall(value?: string) {
  const digits = value?.replace(/[()\s-]/g, '');
  if (digits && /^\+?\d{7,15}$/.test(digits)) return 'tel:' + digits;
}
export function directions(order: Purchase) {
  const lat = Number(order.store_latitude),
    lng = Number(order.store_longitude);
  const destination =
    order.store_latitude &&
    order.store_longitude &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
      ? lat + ',' + lng
      : order.store_location;
  if (destination)
    return (
      'https://www.google.com/maps/dir/?api=1&destination=' +
      encodeURIComponent(destination)
    );
}
export function formatWhen(
  raw: string | undefined,
  locale: Locale,
  now = Date.now(),
) {
  if (!raw || !Number.isFinite(Date.parse(raw))) return '';
  const d = new Date(raw);
  const f = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    year:
      d.getFullYear() !== new Date(now).getFullYear() ? 'numeric' : undefined,
  });
  return f.format(d);
}
export function canReschedule(o: Purchase, now = Date.now()) {
  return (
    !!o.scheduled_time &&
    Date.parse(o.scheduled_time) > now &&
    (!o.scheduled_start_time || Date.parse(o.scheduled_start_time) > now) &&
    ['PAID', 'QUEUED'].includes(o.state) &&
    o.reschedule_status !== 'PENDING' &&
    (o.reschedule_count || 0) < 1 &&
    (o.reschedule_request_count || 0) < 2
  );
}
export function feeRequestAllowed(order: Purchase) {
  return (
    order.fulfillment_mode === 'DELIVERY' &&
    order.delivery_fee_status === 'AGREED' &&
    !terminal(order)
  );
}
export function nextRefresh(detail: boolean, live: boolean, failed: boolean) {
  if (failed) return 60000;
  return live ? (detail ? 20000 : 45000) : null;
}
