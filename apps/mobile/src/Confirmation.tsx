import { useEffect, useState, useRef } from 'react';
import {
  ScrollView,
  View,
  Text,
  Pressable,
  Animated,
  Platform,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Check } from 'lucide-react-native';
import { setStringAsync } from 'expo-clipboard';
import { storeCall, terminal, type Purchase } from './orderData';
import { money, useResource } from './catalogResource';
import { Button, useApp } from './AppState';
export function Confirmation({
  id,
  code,
  track,
  browse,
}: {
  id: string;
  code: string;
  track: () => void;
  browse: () => void;
}) {
  const { t, ink, card, bg, accent, muted, motion } = useApp();
  const [expanded, expand] = useState(false),
    [failed, fail] = useState(false),
    [copied, mark] = useState(false);
  const { data, error, retry } = useResource<Purchase>(
    'orders/' + encodeURIComponent(id) + '/',
    true,
  );
  const order =
    data &&
    data.code === code &&
    (String(data.id) === id || data.public_id === id)
      ? data
      : undefined;
  const done = useRef(new Animated.Value(motion ? 0 : 1)).current;
  useEffect(() => {
    if (!motion) {
      done.setValue(1);
      return;
    }
    const a = Animated.spring(done, {
      toValue: 1,
      tension: 94,
      friction: 7,
      useNativeDriver: Platform.OS !== 'web',
    });
    a.start();
    return () => a.stop();
  }, [done, motion]);
  const phone = storeCall(order?.store_phone)?.slice(4);
  const ready = order && !terminal(order);
  const pending =
    ready &&
    !order.is_instant_payment &&
    ['CREATED', 'PENDING', 'AWAITING_PAYMENT'].includes(order.state);
  const message = order
    ? [
        t('confirmSms') + ' ' + code + ' · ' + money(order.total_amount),
        ...(order.items || []).map(
          (i) => i.quantity + ' × ' + (i.product?.name || t('unavailable')),
        ),
      ].join('\n')
    : '';
  const copy = async () => {
    try {
      fail(false);
      if (!(await setStringAsync(message))) throw Error();
      mark(true);
    } catch {
      fail(true);
    }
  };
  const send = () => {
    fail(false);
    Linking.openURL(
      'sms:' +
        phone +
        (Platform.OS === 'ios' ? '&' : '?') +
        'body=' +
        encodeURIComponent(message),
    ).catch(() => {
      fail(true);
      expand(true);
    });
  };
  return (
    <ScrollView
      contentContainerStyle={{
        padding: 22,
        paddingBottom: 52,
        alignSelf: 'center',
        width: '100%',
        maxWidth: 520,
        gap: 15,
        flexGrow: 1,
        justifyContent: 'center',
      }}
    >
      <Animated.View
        style={{
          alignSelf: 'center',
          marginBottom: 8,
          alignItems: 'center',
          justifyContent: 'center',
          height: 68,
          width: 68,
          borderRadius: 34,
          backgroundColor: accent,
          transform: [{ scale: done }],
        }}
      >
        <Check size={34} strokeWidth={3} color={bg} />
      </Animated.View>
      <Text
        style={{
          color: ink,
          fontWeight: '800',
          fontSize: 25,
          textAlign: 'center',
        }}
        accessibilityRole="header"
      >
        {t('pickupSuccess')}
      </Text>
      <Text
        selectable
        style={{
          fontSize: 16,
          textAlign: 'center',
          fontWeight: '600',
          color: ink,
        }}
      >
        {code}
        {order ? ' · ' + money(order.total_amount) : ''}
      </Text>
      {order ? (
        <Text
          style={{
            color: muted,
            fontSize: 16,
            lineHeight: 22,
            textAlign: 'center',
          }}
        >
          {pending
            ? t('paymentPending')
            : !ready
              ? t('seeCurrent')
              : order.is_instant_payment
                ? t('paidInPerson')
                : t('sellerConfirmed')}
        </Text>
      ) : error || data ? (
        <Button label={t('retry')} onPress={retry} secondary />
      ) : (
        <ActivityIndicator color={accent} />
      )}
      <Button label={t('trackNow')} onPress={track} />
      {!!phone && ready && (
        <Button secondary label={t('sendMessage')} onPress={send} />
      )}
      {ready && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => expand(!expanded)}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text
              style={{ textAlign: 'center', color: muted, fontWeight: '600' }}
            >
              {t(expanded ? 'hideMessage' : 'viewMessage')}
            </Text>
          </Pressable>
          {expanded && (
            <View
              style={{
                borderRadius: 20,
                padding: 16,
                backgroundColor: card,
                gap: 14,
              }}
            >
              <Text selectable style={{ color: ink, lineHeight: 22 }}>
                {message}
              </Text>
              <Button
                label={t(copied ? 'copiedMessage' : 'copyMessage')}
                onPress={copy}
              />
            </View>
          )}
        </>
      )}
      {failed && (
        <Text accessibilityRole="alert" style={{ color: muted }}>
          {t('actionFailed')}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={browse}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text style={{ textAlign: 'center', fontWeight: '700', color: ink }}>
          {t('keepShopping')}
        </Text>
      </Pressable>
    </ScrollView>
  );
}
