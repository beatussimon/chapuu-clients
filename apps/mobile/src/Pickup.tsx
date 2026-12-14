import { Fulfillment, useFulfillment } from './fulfillment';
import { useFulfillmentText } from './fulfillmentWords';
import type { Target } from './fulfillmentData';
import { useEffect, useState, useRef } from 'react';
import {
  AppState,
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { randomUUID } from 'expo-crypto';
import { Image } from 'expo-image';
import { Check, X } from 'lucide-react-native';
import { Button, useApp } from './AppState';
import { apiFetch } from './session';
import { money, useResource } from './catalogResource';
import { usePreferences } from './PreferencesGate';
import { orderAllergy } from './preferencesData';
import { pickReceipt, releaseReceipt } from './receipt';
import { currentCart, productIds } from '../../web/src/utils/pricing/price.js';
import {
  quoteCart,
  orderLine,
  optionText,
} from '../../web/src/utils/pricing/productOptions.js';
import type { Line } from './cart';
import type { MessageKey } from '@chapuu/shared/i18n';

type Store = {
  id: number;
  store_type: string;
  is_open: boolean;
  requires_table_for_dine_in?: boolean;
  checkout_prices: unknown[];
  payment_methods: {
    id: number;
    provider: string;
    account_name?: string;
    account_number?: string;
    instructions?: string;
    is_active: boolean;
  }[];
};
type Props = {
  initialTable?: Target;
  initialReservation?: Target;
  lines: Line[];
  onDone: (code: string, id: string) => void;
};
export function Pickup({
  lines,
  onDone,
  initialTable,
  initialReservation,
}: Props) {
  const { t, motion } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label={t('reviewPickup')} onPress={() => setOpen(true)} />
      {open && (
        <Review
          initialTable={initialTable}
          initialReservation={initialReservation}
          lines={lines}
          onDone={onDone}
          close={() => setOpen(false)}
          motion={motion}
        />
      )}
    </>
  );
}
function Review({
  initialTable,
  initialReservation,
  lines,
  onDone,
  close,
  motion,
}: Props & { close: () => void; motion: boolean }) {
  const { bg, ink, card, muted, accent, t } = useApp();
  const { prefs } = usePreferences();
  const [consent, share] = useState(false);
  const [ref, reference] = useState('');
  const [receipt, attach] = useState<string>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState<MessageKey>();
  const pending = useRef<{ key: string; payload: string } | null>(null);
  const lock = useRef(false);
  const store = lines[0].store;
  const control = useFulfillment(store.id, initialTable, initialReservation);
  const w = useFulfillmentText();
  const [changed, flag] = useState(false);
  const {
    data,
    refreshing,
    error: offline,
    retry,
  } = useResource<Store>(
    'stores/' + store.id + '/?pricing=' + productIds(lines),
    true,
  );
  const live: Line[] | null =
    data && Array.isArray(data.checkout_prices) && data.id === store.id
      ? currentCart(lines, data)
      : null;
  const methods = data?.payment_methods?.filter(
    (pm) => pm.is_active && pm.account_number,
  );
  const priced = !!(
    live?.length &&
    data?.is_open &&
    methods?.length &&
    !offline &&
    !refreshing
  );
  const ready = !!(priced && data && control.fields(data));
  const quote = live && quoteCart(live, data);
  const note = orderAllergy(prefs, true).allergy_note;
  const frozen = busy || !!pending.current;
  useEffect(() => () => releaseReceipt(receipt), [receipt]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && !pending.current) retry();
    });
    return () => sub.remove();
  }, [retry]);
  async function choose() {
    if (lock.current || pending.current) return;
    lock.current = true;
    wait(true);
    fail(undefined);
    try {
      const uri = await pickReceipt();
      if (uri) attach(uri);
    } catch {
      fail('invalidReceipt');
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  async function submit() {
    if (lock.current || !receipt || !ref.trim()) return;
    lock.current = true;
    wait(true);
    fail(undefined);
    try {
      if (!pending.current) {
        if (!data || !live || !quote) return;
        const details = control.fields(data);
        if (!ready || !details) {
          flag(true);
          return;
        }
        flag(false);
        const now = quoteCart(live, data);
        if (now.total !== quote.total) {
          fail('reviewChanged');
          retry();
          return;
        }
        pending.current = {
          key: randomUUID(),
          payload: JSON.stringify({
            store: store.id,
            ...details,
            payment_message: ref.trim(),
            is_instant_payment: false,
            expected_discount: now.discount,
            items: live.map((line) => orderLine(line, now)),
            ...orderAllergy(prefs, consent),
          }),
        };
      }
      const body = new FormData();
      body.append('order_payload', pending.current.payload);
      body.append('payment_receipt', {
        name: 'receipt.jpg',
        type: 'image/jpeg',
        uri: receipt,
      } as unknown as Blob);
      const res = await apiFetch('orders/?confirmation=uuid', {
        method: 'POST',
        headers: { 'Idempotency-Key': pending.current.key },
        body,
      });
      if (res.status === 400 || res.status === 413) {
        pending.current = null;
        fail('invalidPickup');
        share(false);
        retry();
        return;
      }
      if (!res.ok) throw Error();
      const result = await res.json();
      if (!result.id || !result.code) throw Error();
      onDone(result.code, String(result.public_id || result.id));
    } catch {
      fail('uncertainPickup');
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const dismiss = () => {
    if (!lock.current) close();
  };
  const box = { padding: 16, gap: 10, borderRadius: 20, backgroundColor: card };
  const heading = { fontSize: 18, fontWeight: '700', color: ink } as const;
  return (
    <Modal onRequestClose={dismiss} animationType={motion ? 'slide' : 'none'}>
      <SafeAreaView style={{ backgroundColor: bg, flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 20,
              minHeight: 60,
            }}
          >
            <Text
              style={{ flex: 1, fontSize: 24, fontWeight: '800', color: ink }}
            >
              {t('reviewPickup')}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('close')}
              style={{
                minWidth: 44,
                minHeight: 48,
                alignItems: 'flex-end',
                justifyContent: 'center',
              }}
              disabled={busy}
              onPress={dismiss}
            >
              <X color={ink} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 16, padding: 20 }}
          >
            <Text style={heading}>{store.name}</Text>
            {quote && data && (priced || pending.current) ? (
              <>
                <Fulfillment
                  control={control}
                  store={data}
                  frozen={frozen}
                  resetConsent={() => share(false)}
                />
                {live?.map((line, i) => (
                  <View key={i} style={{ gap: 6, flexDirection: 'row' }}>
                    <Text style={{ flex: 1, color: ink }}>
                      {line.quantity} × {line.product.name} {optionText(line)}
                    </Text>
                    <Text style={{ color: ink }}>
                      {money(quote.unitPrice(line) * line.quantity)}
                    </Text>
                  </View>
                ))}
                {!!quote?.discount && (
                  <Text style={{ color: accent }}>
                    -{money(quote.discount)}
                  </Text>
                )}
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={heading}>{w('total')}</Text>
                  <Text style={[heading, { color: accent }]}>
                    {money(quote.total)}
                  </Text>
                </View>
                {!!note && (
                  <View style={box}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <Text style={heading}>{t('allergyNotice')}</Text>
                    </View>
                    <Text style={{ color: ink, fontSize: 16 }}>{note}</Text>
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityLabel={t('shareAllergy')}
                      accessibilityState={{ checked: consent }}
                      disabled={frozen}
                      onPress={() => share(!consent)}
                      style={{
                        minHeight: 48,
                        flexDirection: 'row',
                        gap: 12,
                        alignItems: 'center',
                      }}
                    >
                      <View
                        style={{
                          backgroundColor: consent ? accent : 'transparent',
                          borderWidth: 1.5,
                          borderColor: consent ? accent : muted,
                          width: 23,
                          height: 23,
                          borderRadius: 6,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {consent && <Check color={bg} size={16} />}
                      </View>
                      <Text
                        style={{
                          flex: 1,
                          color: ink,
                          fontWeight: '600',
                          lineHeight: 20,
                        }}
                      >
                        {t('shareAllergy')}
                      </Text>
                    </Pressable>
                    <Text style={{ color: muted, lineHeight: 20 }}>
                      {t('confirmAllergy')}
                    </Text>
                  </View>
                )}
                {ready || pending.current ? (
                  <>
                    <Text style={heading}>{t('paymentDetails')}</Text>
                    {methods?.map((pm) => (
                      <View key={pm.id} style={box}>
                        <Text style={{ color: muted }}>
                          {pm.provider} · {pm.account_name}
                        </Text>
                        <Text selectable style={heading}>
                          {pm.account_number}
                        </Text>
                        {!!pm.instructions && (
                          <Text style={{ color: muted }}>
                            {pm.instructions}
                          </Text>
                        )}
                      </View>
                    ))}
                    <TextInput
                      style={{
                        padding: 16,
                        fontSize: 16,
                        color: ink,
                        backgroundColor: card,
                        borderRadius: 16,
                      }}
                      maxLength={500}
                      editable={!frozen}
                      accessibilityLabel={t('transactionRef')}
                      placeholderTextColor={muted}
                      placeholder={t('transactionRef')}
                      value={ref}
                      onChangeText={reference}
                    />
                    {receipt ? (
                      <Pressable
                        disabled={frozen}
                        onPress={choose}
                        accessibilityRole="button"
                      >
                        <Image
                          source={{ uri: receipt }}
                          contentFit="contain"
                          style={{ width: '100%', height: 300 }}
                        />
                        <Text style={{ color: muted, textAlign: 'center' }}>
                          {t('verifyReceipt')}
                        </Text>
                      </Pressable>
                    ) : (
                      <Button
                        label={t('chooseReceipt')}
                        disabled={busy}
                        secondary
                        onPress={choose}
                      />
                    )}
                  </>
                ) : (
                  <Text style={{ color: muted }}>{w('paymentWait')}</Text>
                )}
              </>
            ) : offline || (!refreshing && data) ? (
              <>
                <Text style={{ color: muted }}>{t('pickupIssue')}</Text>
                <Button label={t('retry')} onPress={retry} />
              </>
            ) : (
              <ActivityIndicator color={accent} />
            )}
          </ScrollView>
          <View style={{ gap: 8, padding: 16 }}>
            {changed && !ready && (
              <Text accessibilityRole="alert" style={{ color: ink }}>
                {w('changed')}
              </Text>
            )}
            {error && (
              <Text accessibilityRole="alert" style={{ color: ink }}>
                {t(error)}
              </Text>
            )}
            <Button
              label={t(
                busy ? 'loading' : pending.current ? 'retry' : 'sendPickup',
              )}
              disabled={
                busy || (!ready && !pending.current) || !receipt || !ref.trim()
              }
              onPress={submit}
            />
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
