import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button, useApp } from './AppState';
import { apiFetch } from './session';
import {
  orderPath,
  formatWhen,
  canReschedule,
  feeRequestAllowed,
  type Purchase,
} from './orderData';
import type { MessageKey } from '@chapuu/shared/i18n';

export function OrderRequests({
  order,
  refresh,
  disabled,
}: {
  order: Purchase;
  refresh: () => void;
  disabled: boolean;
}) {
  const { ink, accent, bg, card, t, muted, locale } = useApp();
  const [dialog, show] = useState<'time' | 'fee'>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState<MessageKey>();
  const lock = useRef(false);
  const [selected, select] = useState(() => {
    const value = new Date(order.scheduled_time || Date.now());
    value.setMinutes(0, 0, 0);
    return value;
  });
  const when = order.scheduled_time || order.reservation_time;
  const fee = feeRequestAllowed(order);
  const time = canReschedule(order);
  const active = dialog === 'time' ? time : dialog === 'fee' ? fee : false;
  const message =
    order.fulfillment_mode === 'DELIVERY'
      ? order.delivery_fee_status === 'PENDING'
        ? 'oFeePending'
        : order.delivery_fee_status === 'RENEGOTIATE'
          ? 'oFeeReview'
          : null
      : null;
  if (!when && !message && !fee) return null;
  async function send() {
    if (disabled || lock.current || !active) return;
    if (
      dialog === 'time' &&
      (selected.getTime() <= Date.now() ||
        selected.getTime() === Date.parse(order.scheduled_time || ''))
    ) {
      fail('oTimeInvalid');
      return;
    }
    lock.current = true;
    wait(true);
    fail(undefined);
    try {
      const url =
        orderPath(order) +
        (dialog === 'time'
          ? 'request_reschedule/'
          : 'renegotiate_delivery_fee/');
      const response = await apiFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          dialog === 'time' ? { scheduled_time: selected.toISOString() } : {},
        ),
      });
      if (!response.ok) throw Error();
      show(undefined);
      refresh();
    } catch {
      fail('oFailed');
      refresh();
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const text = (msg: string) => (
    <Text style={{ color: muted, lineHeight: 20 }}>{msg}</Text>
  );
  const choice = (key: string, checked: boolean, choose: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      onPress={() => {
        choose();
        fail(undefined);
      }}
      disabled={busy}
      style={{
        minWidth: 45,
        paddingHorizontal: 14,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 24,
        backgroundColor: checked ? ink : bg,
      }}
    >
      <Text style={{ fontWeight: '600', color: checked ? bg : ink }}>
        {key}
      </Text>
    </Pressable>
  );
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    d.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    return d;
  });
  const dayLabel = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  const numbers = (hours: boolean) =>
    Array.from({ length: hours ? 24 : 12 }, (_, i) => {
      const n = hours ? i : i * 5;
      return choice(
        String(n).padStart(2, '0'),
        n === (hours ? selected.getHours() : selected.getMinutes()),
        () => {
          const d = new Date(selected);
          if (hours) d.setHours(n);
          else d.setMinutes(n);
          select(d);
        },
      );
    });
  return (
    <View
      style={{ backgroundColor: card, padding: 18, borderRadius: 24, gap: 12 }}
    >
      {!!when && (
        <>
          <Text style={{ color: ink, fontSize: 16, fontWeight: '700' }}>
            {t('oScheduled')}
          </Text>
          {text(formatWhen(when, locale))}
        </>
      )}
      {!!message && text(t(message))}
      {order.reschedule_status === 'PENDING' &&
        text(
          t('oTimeReview') +
            ' · ' +
            formatWhen(order.reschedule_requested_time, locale),
        )}
      {order.reschedule_status === 'REJECTED' &&
        text(
          [t('oDenied'), order.reschedule_rejection_reason]
            .filter(Boolean)
            .join(' · '),
        )}
      {!active && (
        <>
          {time && (
            <Button
              disabled={disabled || busy}
              label={t('oLater')}
              onPress={() => show('time')}
            />
          )}
          {fee && (
            <Button
              disabled={disabled || busy}
              label={t('oFeeChange')}
              onPress={() => show('fee')}
            />
          )}
        </>
      )}
      {active && (
        <>
          <Text style={{ color: ink, fontSize: 16, fontWeight: '700' }}>
            {t(dialog === 'time' ? 'oChooseTime' : 'oFeeConfirm')}
          </Text>
          {dialog === 'time' && (
            <>
              {text(t('oTimeHint'))}
              {text(t('oDay'))}
              <ScrollView horizontal contentContainerStyle={{ gap: 7 }}>
                {days.map((d) =>
                  choice(
                    dayLabel.format(d),
                    d.toDateString() === selected.toDateString(),
                    () => select(d),
                  ),
                )}
              </ScrollView>
              {text(t('oHour'))}
              <ScrollView horizontal contentContainerStyle={{ gap: 7 }}>
                {numbers(true)}
              </ScrollView>
              {text(t('oMinute'))}
              <ScrollView horizontal contentContainerStyle={{ gap: 7 }}>
                {numbers(false)}
              </ScrollView>
              <Text style={{ color: accent, fontSize: 16, fontWeight: '700' }}>
                {formatWhen(selected.toISOString(), locale)}
              </Text>
            </>
          )}
          {error && text(t(error))}
          <Button
            label={t(busy ? 'loading' : 'oSubmit')}
            disabled={disabled || busy}
            onPress={send}
          />
          <Button
            label={t('oIgnore')}
            secondary
            disabled={busy}
            onPress={() => {
              show(undefined);
              fail(undefined);
            }}
          />
        </>
      )}
    </View>
  );
}
