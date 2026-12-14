import { printAsync } from 'expo-print';
import type { useApp } from './AppState';
import { money } from './catalogResource';
import type { Purchase } from './orderData';

const escapeText = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export function printOrder(
  order: Purchase,
  { t, locale }: Pick<ReturnType<typeof useApp>, 't' | 'locale'>,
) {
  const row = (label: string, value: string) =>
    '<div><span>' +
    escapeText(label) +
    '</span><strong>' +
    escapeText(value) +
    '</strong></div>';
  const sale = order.created_at ? new Date(order.created_at) : undefined;
  const lines = order.items
    ?.map(
      (line) =>
        row(
          line.quantity + ' × ' + (line.product?.name || t('unavailable')),
          line.unit_price != null
            ? money(line.quantity * Number(line.unit_price))
            : '',
        ) +
        (line.option_summary || [])
          .map(
            (o) =>
              '<small>' +
              escapeText(
                o.title + ' · ' + o.choices.map((c) => c.name).join(', '),
              ) +
              '</small>',
          )
          .join(''),
    )
    .join('');
  const html =
    '<!DOCTYPE html><html lang="' +
    locale +
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{margin:16mm}body{color:#161717;font:15px/1.5 sans-serif;margin:28px auto;max-width:560px;padding:0 20px;overflow-wrap:anywhere}header{letter-spacing:2px;font-weight:900;color:#007356}h1{line-height:1.15;margin:14px 0 6px;font-size:25px}small{color:#505452;display:block}section{border-block:1px solid #a4aba9;margin:20px 0;padding:14px 0}div{display:flex;justify-content:space-between;gap:16px;margin:6px 0;break-inside:avoid}strong{white-space:nowrap}footer{font-size:18px;font-weight:700}</style></head><body><header>CHAPUU</header><h1>' +
    escapeText(order.store_name) +
    '</h1>' +
    escapeText(order.code) +
    (sale && Number.isFinite(sale.valueOf())
      ? '<small>' +
        escapeText(
          sale.toLocaleString(locale, { timeZone: 'Africa/Dar_es_Salaam' }),
        ) +
        ' EAT</small>'
      : '') +
    '<section>' +
    (lines || '') +
    (Number(order.discount_amount) > 0
      ? row(t('oDiscount'), '-' + money(order.discount_amount!))
      : '') +
    (Number(order.delivery_fee) > 0
      ? row(t('oFee'), money(order.delivery_fee!))
      : '') +
    '</section><footer>' +
    row(t('oTotal'), money(order.total_amount)) +
    '</footer></body></html>';
  return printAsync({ html });
}
