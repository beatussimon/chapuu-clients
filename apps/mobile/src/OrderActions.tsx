import { useState, useEffect, useRef } from 'react';
import { Text, View, Share } from 'react-native';
import { Button, useApp } from './AppState';
import { printOrder } from './printOrder';
import { money } from './catalogResource';
import { request } from './session';
import { type Purchase, complete } from './orderData';
import type { useCart, Line, Product, Selections } from './cart';
import {
  mergeCart,
  validOptions,
} from '../../web/src/utils/pricing/productOptions.js';
export function OrderActions({
  order,
  cart,
  showCart,
  menu,
}: {
  order: Purchase;
  cart: ReturnType<typeof useCart>;
  showCart: () => void;
  menu: () => void;
}) {
  const { t, muted, locale } = useApp();
  const [printing, printBusy] = useState(false);
  async function print() {
    if (printing) return;
    printBusy(true);
    report(false);
    try {
      await printOrder(order, { locale, t });
    } catch (e) {
      if (!/cancel|did not print/i.test(String(e))) report(true);
    } finally {
      printBusy(false);
    }
  }
  const [busy, wait] = useState(false),
    [error, fail] = useState(false),
    [shareError, report] = useState(false);
  const running = useRef<AbortController | null>(null);
  const latest = useRef(cart);
  latest.current = cart;
  useEffect(
    () => () => {
      running.current?.abort();
    },
    [],
  );
  async function again() {
    if (running.current || !cart.ready) return;
    const abort = (running.current = new AbortController());
    wait(true);
    fail(false);
    try {
      const lookup = async (path: string) => {
        const r = await request(path, { signal: abort.signal });
        if (!r.ok) throw Error();
        return r.json();
      };
      const [store, menu] = await Promise.all([
        lookup('stores/' + order.store + '/'),
        lookup('products/?store=' + order.store),
      ]);
      const items: Product[] = Array.isArray(menu) ? menu : menu.results;
      if (
        !Array.isArray(items) ||
        store.id !== order.store ||
        store.is_open === false ||
        store.is_active === false ||
        !latest.current.ready
      )
        throw Error();
      let next = latest.current.lines;
      for (const line of order.items || []) {
        const p = items.find(
          (item) =>
            item.id === line.product?.id && item.store_id === order.store,
        );
        const options: Selections = line.selected_options || {};
        if (
          !p ||
          p.price == null ||
          p.computed_is_available === false ||
          p.store_is_open === false ||
          (p as Product & { is_active?: boolean }).is_active === false ||
          !validOptions(p, options) ||
          (!Object.keys(options).length && line.option_summary?.length)
        )
          throw Error();
        const merged: Line[] | null = mergeCart(
          next.map((l) => (l.product.id === p.id ? { ...l, product: p } : l)),
          {
            product: p,
            quantity: line.quantity,
            selected_options: options,
            store: { id: store.id, name: store.name },
          },
        );
        if (!merged) throw Error();
        next = merged;
      }
      if (!abort.signal.aborted) {
        if (!latest.current.replace(next)) throw Error();
        showCart();
      }
    } catch {
      if (!abort.signal.aborted) fail(true);
    } finally {
      running.current = null;
      if (!abort.signal.aborted) wait(false);
    }
  }
  const share = async () => {
    const message = [
      order.store_name,
      order.code,
      ...(order.items || []).map(
        (l) =>
          l.quantity +
          ' × ' +
          (l.product?.name || t('unavailable')) +
          (l.unit_price
            ? ' · ' + money(Number(l.unit_price) * l.quantity)
            : ''),
      ),
      t('oTotal') + ' · ' + money(order.total_amount),
    ].join('\n');
    try {
      report(false);
      await Share.share({ message });
    } catch {
      report(true);
    }
  };
  return (
    <View style={{ gap: 12 }}>
      {complete(order) && !!order.items?.length && (
        <Button
          label={t(busy ? 'loading' : 'repeatPurchase')}
          disabled={!cart.ready || busy}
          onPress={again}
        />
      )}
      {error && (
        <>
          <Text accessibilityRole="alert" style={{ color: muted }}>
            {t('checkAgain')}
          </Text>
          <Button secondary label={t('openStore')} onPress={menu} />
        </>
      )}
      <Button secondary label={t('shareSummary')} onPress={share} />
      {complete(order) && !!order.items?.length && (
        <Button
          secondary
          label={t('printOrder')}
          disabled={printing}
          onPress={print}
        />
      )}
      {shareError && <Text style={{ color: muted }}>{t('actionFailed')}</Text>}
    </View>
  );
}
