import { useEffect, useState, useRef, type ReactNode } from 'react';
import {
  Modal,
  Animated,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Linking,
  BackHandler,
  ActivityIndicator,
} from 'react-native';
import { ArrowLeft, ChevronRight, RefreshCw, X } from 'lucide-react-native';
import { Image } from 'expo-image';
import { OrderActions } from './OrderActions';
import type { useCart } from './cart';
import { RatingPicker } from './RatingPicker';
import { Button, useApp } from './AppState';
import { reportOrders } from './alerts';
import { apiFetch } from './session';
import { money, uri, useResource } from './catalogResource';
import {
  canCollect,
  directions,
  formatWhen,
  handoff,
  mode,
  nextRefresh,
  orderPath,
  progress,
  reviewable,
  reviewBody,
  stopped,
  storeCall,
  terminal,
  type Purchase,
} from './orderData';
import { OrderRequests } from './orderRequests';

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: 0 },
  gutter: {
    paddingHorizontal: 18,
    paddingBottom: 32,
    gap: 14,
    paddingTop: 8,
    width: '100%',
    alignSelf: 'center',
    maxWidth: 680,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  card: { borderRadius: 24, padding: 18, gap: 14 },
  strong: { fontWeight: '700', fontSize: 16 },
  small: { fontSize: 14, lineHeight: 20 },
  title: { fontWeight: '800', fontSize: 26, letterSpacing: -0.7 },
  icon: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
  },
});
function Panel({ children }: { children: ReactNode }) {
  const { card } = useApp();
  return (
    <View style={[styles.card, { backgroundColor: card }]}>{children}</View>
  );
}
function Note({ children }: { children: ReactNode }) {
  const { muted } = useApp();
  return <Text style={[styles.small, { color: muted }]}>{children}</Text>;
}
function Subhead({ children }: { children: ReactNode }) {
  const { ink } = useApp();
  return (
    <Text style={[styles.strong, { color: ink, fontSize: 18 }]}>
      {children}
    </Text>
  );
}
function StoreName({ order }: { order: Purchase }) {
  const { ink, t, locale } = useApp();
  const src = uri(order.store_image);
  const kind = mode(order);
  const date = formatWhen(order.created_at, locale);
  return (
    <View style={[styles.row, { flex: 1 }]}>
      {!!src && (
        <Image
          source={{ uri: src }}
          contentFit="cover"
          style={{ width: 46, height: 46, borderRadius: 14 }}
        />
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.strong, { color: ink }]}>{order.store_name}</Text>
        {!!(kind || date) && (
          <Note>{[kind && t(kind), date].filter(Boolean).join(' · ')}</Note>
        )}
      </View>
    </View>
  );
}

function Status({
  order,
  detail = false,
  foreground,
}: {
  order: Purchase;
  detail?: boolean;
  foreground: boolean;
}) {
  const { stage, count, label, hint } = progress(order);
  const { dark, ink, accent, t, motion } = useApp();
  const alert = dark ? '#ffb198' : '#9b3723';
  const hue = stopped(order) ? alert : accent;
  const running = motion && foreground && stage >= 0 && !terminal(order);
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!running) {
      pulse.setValue(1);
      return;
    }
    const cycle = Animated.loop(
      Animated.sequence(
        [0.48, 1].map((toValue) =>
          Animated.timing(pulse, {
            toValue,
            duration: 900,
            isInteraction: false,
            useNativeDriver: Platform.OS !== 'web',
          }),
        ),
      ),
    );
    cycle.start();
    return () => cycle.stop();
  }, [running, pulse]);
  return (
    <View style={{ gap: 12 }}>
      <Text
        accessibilityLiveRegion={detail ? 'polite' : 'none'}
        style={{
          fontSize: detail ? 27 : 21,
          letterSpacing: -0.6,
          fontWeight: '800',
          color: hue,
        }}
      >
        {t(label)}
      </Text>
      {stage >= 0 && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('oProgress')}
          accessibilityValue={{
            min: 1,
            max: count,
            now: stage + 1,
            text: t(label),
          }}
          style={[styles.row, { gap: 5 }]}
        >
          {Array.from({ length: count }, (_, i) => (
            <Animated.View
              key={i}
              style={{
                height: detail ? 7 : 5,
                borderRadius: 8,
                flex: 1,
                backgroundColor: i <= stage ? hue : ink + '24',
                opacity: i === stage ? pulse : 1,
              }}
            />
          ))}
        </View>
      )}
      {detail && hint && <Note>{t(hint)}</Note>}
    </View>
  );
}

function Receipt({ order }: { order: Purchase }) {
  const { ink, muted, t, accent } = useApp();
  return (
    <Panel>
      <View style={styles.wrap}>
        <Subhead>{t('oDetails')}</Subhead>
        <Text selectable style={{ fontWeight: '600', color: muted }}>
          {order.code}
        </Text>
      </View>
      {order.items?.map((line, i) => (
        <View
          key={line.id ?? i}
          style={[styles.row, { alignItems: 'flex-start' }]}
        >
          <Note>{line.quantity}×</Note>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontWeight: '600', fontSize: 15, color: ink }}>
              {line.product?.name || t('unavailable')}
            </Text>
            {line.option_summary?.map((opt, j) => (
              <Note key={j}>
                {opt.title} · {opt.choices.map((c) => c.name).join(', ')}
              </Note>
            ))}
          </View>
          {line.unit_price != null && (
            <Text style={{ color: ink, fontWeight: '500' }}>
              {money(Number(line.unit_price) * line.quantity)}
            </Text>
          )}
        </View>
      ))}
      {Number(order.discount_amount) > 0 && (
        <View style={styles.wrap}>
          <Note>{t('oDiscount')}</Note>
          <Text style={{ color: accent }}>
            -{money(order.discount_amount!)}
          </Text>
        </View>
      )}
      {Number(order.delivery_fee) > 0 && (
        <View style={styles.wrap}>
          <Note>{t('oFee')}</Note>
          <Note>{money(order.delivery_fee!)}</Note>
        </View>
      )}
      <View
        style={[
          styles.wrap,
          {
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: muted + '60',
            paddingTop: 14,
          },
        ]}
      >
        <Subhead>{t('oTotal')}</Subhead>
        <Subhead>{money(order.total_amount)}</Subhead>
      </View>
      {order.fulfillment_mode === 'DELIVERY' &&
        !terminal(order) &&
        Number(order.delivery_fee) > 0 && <Note>{t('oFeeCash')}</Note>}
      {!!order.allergy_note && (
        <View style={{ gap: 4 }}>
          <Note>{t('oShared')}</Note>
          <Text style={{ fontSize: 15, color: ink }}>{order.allergy_note}</Text>
        </View>
      )}
    </Panel>
  );
}
function Handoff({
  order,
  foreground,
}: {
  order: Purchase;
  foreground: boolean;
}) {
  const { ink, bg, card, accent, t } = useApp();
  const [shown, reveal] = useState(false);
  const pin = handoff(order);
  useEffect(() => {
    if (!foreground || !pin) {
      reveal(false);
      return;
    }
    if (shown) {
      const hide = setTimeout(() => reveal(false), 15000);
      return () => clearTimeout(hide);
    }
  }, [foreground, pin, shown]);
  if (!canCollect(order)) return null;
  if (order.is_locked) return <Note>{t('oLocked')}</Note>;
  if (!pin || !foreground) return null;
  return (
    <View style={[styles.card, { backgroundColor: accent + '16' }]}>
      <Subhead>{t('oPin')}</Subhead>
      <Note>{t('oPinHint')}</Note>
      {shown && (
        <Text
          style={{
            textAlign: 'center',
            fontSize: 30,
            fontVariant: ['tabular-nums'],
            fontWeight: '800',
            color: ink,
            letterSpacing: 6,
          }}
        >
          {pin}
        </Text>
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => reveal(!shown)}
        style={[styles.icon, { backgroundColor: shown ? card : ink }]}
      >
        <Text
          style={{ color: shown ? ink : bg, fontSize: 15, fontWeight: '700' }}
        >
          {t(shown ? 'oHide' : 'oReveal')}
        </Text>
      </Pressable>
    </View>
  );
}
function Visit({ order }: { order: Purchase }) {
  const { t, ink, accent } = useApp();
  const [failed, fail] = useState(false);
  const phone = storeCall(order.store_phone);
  const route =
    order.fulfillment_mode === 'DELIVERY' ? undefined : directions(order);
  const destination =
    order.fulfillment_mode === 'DELIVERY'
      ? order.delivery_location
      : order.store_location;
  const launch = (url: string) => {
    fail(false);
    void Linking.openURL(url).catch(() => fail(true));
  };
  if (!phone && !route && !destination && !order.table_number) return null;
  return (
    <Panel>
      <Subhead>
        {order.fulfillment_mode === 'DELIVERY'
          ? t('oDelivery')
          : order.store_name}
      </Subhead>
      {!!destination && <Note>{destination}</Note>}
      {!!order.table_number && (
        <Note>
          {t('oTable')} {order.table_number}
        </Note>
      )}
      {(!!phone || !!route) && (
        <View style={styles.wrap}>
          {phone && (
            <Pressable
              accessibilityRole="link"
              onPress={() => launch(phone)}
              style={styles.icon}
            >
              <Text style={[styles.strong, { color: accent }]}>
                {t('oContact')}
              </Text>
            </Pressable>
          )}
          {route && (
            <Pressable
              accessibilityRole="link"
              onPress={() => launch(route)}
              style={styles.icon}
            >
              <Text style={[styles.strong, { color: ink }]}>
                {t('oDirections')}
              </Text>
            </Pressable>
          )}
        </View>
      )}
      {failed && <Note>{phone ? phone.slice(4) : t('unavailable')}</Note>}
    </Panel>
  );
}
function Ratings({
  order,
  refresh,
  disabled,
}: {
  order: Purchase;
  refresh: () => void;
  disabled: boolean;
}) {
  const { ink, muted, bg, t, user, accent, card, motion, dark } = useApp();
  const [published, setPublished] = useState<number[]>([]);
  const eligible = reviewable(order).filter((p) => !published.includes(p.id));
  const [selected, choose] = useState(0),
    [score, rate] = useState(0),
    [comment, type] = useState('');
  const [busy, wait] = useState(false),
    [failed, fail] = useState(false);
  const lock = useRef(false);
  const active = eligible.find((p) => p.id === selected) ?? eligible[0];
  const gold = dark ? '#ffbd4a' : '#a76500';
  const publicName = user?.review_display_name?.trim();
  const body = reviewBody(order, active?.id, score, comment);
  const [visible, toggle] = useState(false);
  function cancel() {
    if (lock.current) return;
    rate(0);
    type('');
    fail(false);
    choose(0);
    toggle(false);
  }
  useEffect(() => {
    if (selected && selected !== active?.id) cancel();
  }, [selected, active?.id]);
  async function publish() {
    if (lock.current || !body || !publicName || disabled) return;
    lock.current = true;
    wait(true);
    fail(false);
    try {
      const res = await apiFetch('reviews/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw Error();
      toggle(false);
      setPublished((p) => [...p, body.product]);
      choose(0);
      type('');
      rate(0);
      refresh();
    } catch {
      fail(true);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  if (order.state !== 'COMPLETED') return null;
  return (
    <>
      {published.length > 0 && (
        <Text
          accessibilityRole="alert"
          style={[styles.strong, { color: accent }]}
        >
          {t('oThanks')}
        </Text>
      )}
      {eligible.length > 0 && (
        <>
          <Button
            label={t('oReview')}
            disabled={disabled || busy}
            onPress={() => {
              choose(active.id);
              toggle(true);
            }}
          />
          {visible && (
            <Modal
              transparent
              visible
              animationType={motion ? 'fade' : 'none'}
              onRequestClose={cancel}
            >
              <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{
                  flex: 1,
                  backgroundColor: 'rgba(0,0,0,.64)',
                  justifyContent: 'center',
                  alignItems: 'center',
                  paddingHorizontal: 14,
                }}
              >
                <View
                  style={{
                    borderRadius: 26,
                    backgroundColor: card,
                    width: '100%',
                    maxWidth: 450,
                    maxHeight: '90%',
                    overflow: 'hidden',
                  }}
                  accessibilityViewIsModal
                >
                  <ScrollView
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={{ padding: 18, gap: 14 }}
                  >
                    <View style={{ gap: 6 }}>
                      <Subhead>{t('oReview')}</Subhead>
                      {eligible.length === 1 ? (
                        <Text style={{ fontSize: 16, color: ink }}>
                          {active.name}
                        </Text>
                      ) : (
                        <View
                          accessibilityRole="radiogroup"
                          accessibilityLabel={t('ratingProduct')}
                          style={[
                            styles.wrap,
                            { justifyContent: 'flex-start', gap: 8 },
                          ]}
                        >
                          {eligible.map((p) => (
                            <Pressable
                              key={p.id}
                              disabled={busy}
                              accessibilityRole="radio"
                              accessibilityState={{
                                checked: active.id === p.id,
                              }}
                              onPress={() => {
                                if (active.id === p.id) return;
                                choose(p.id);
                                rate(0);
                                type('');
                                fail(false);
                              }}
                              style={[
                                styles.icon,
                                {
                                  maxWidth: '100%',
                                  paddingHorizontal: 15,
                                  paddingVertical: 10,
                                  backgroundColor:
                                    active.id === p.id ? ink : bg,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontWeight: '600',
                                  color: active.id === p.id ? bg : ink,
                                }}
                              >
                                {p.name}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                    <RatingPicker
                      score={score}
                      onChange={(v) => {
                        rate(v);
                        fail(false);
                      }}
                      disabled={busy}
                    />
                    <TextInput
                      accessibilityLabel={t('oComment')}
                      placeholder={t('oComment')}
                      value={comment}
                      editable={!busy}
                      onChangeText={type}
                      multiline
                      maxLength={500}
                      placeholderTextColor={muted}
                      style={{
                        textAlignVertical: 'top',
                        padding: 14,
                        paddingTop: 14,
                        fontSize: 16,
                        color: ink,
                        minHeight: 106,
                        backgroundColor: bg,
                        borderRadius: 18,
                      }}
                    />
                    <Note>
                      {publicName
                        ? t('oPreview') + ' · ' + publicName
                        : t('oNoProfile')}
                    </Note>
                    {failed && <Note>{t('oReviewFail')}</Note>}
                    <View style={[styles.row, { gap: 10, flexWrap: 'wrap' }]}>
                      <Pressable
                        disabled={busy}
                        onPress={cancel}
                        accessibilityRole="button"
                        style={{
                          minHeight: 48,
                          paddingHorizontal: 12,
                          justifyContent: 'center',
                          alignItems: 'center',
                          flexGrow: 1,
                        }}
                      >
                        <Text
                          style={{
                            color: ink,
                            fontSize: 16,
                            fontWeight: '600',
                          }}
                        >
                          {t('cancelRating')}
                        </Text>
                      </Pressable>
                      <View style={{ flexGrow: 2, flexShrink: 1 }}>
                        <Button
                          label={t(busy ? 'loading' : 'oPublish')}
                          onPress={publish}
                          disabled={!body || !publicName || busy || disabled}
                        />
                      </View>
                    </View>
                  </ScrollView>
                </View>
              </KeyboardAvoidingView>
            </Modal>
          )}
        </>
      )}
      {!!order.feedback?.length && (
        <Panel>
          <Subhead>{t('oReviews')}</Subhead>
          {order.feedback.map((r) => (
            <View key={r.id} style={{ gap: 6 }}>
              <Text style={{ color: ink, fontWeight: '600' }}>
                {
                  order.items?.find((line) => line.product?.id === r.product)
                    ?.product?.name
                }
              </Text>
              <Text style={{ color: gold, letterSpacing: 2 }}>
                {'★'.repeat(Math.min(5, Math.max(r.rating, 0)))}
              </Text>
              <Note>{r.comment}</Note>
            </View>
          ))}
        </Panel>
      )}
    </>
  );
}
type Page = { results: Purchase[]; next: string | null };
type Props = {
  cart: ReturnType<typeof useCart>;
  onCart: () => void;
  menu: (s: { id: number; name: string }) => void;
  initialHistory?: boolean;
  reference?: string;
  onBookings: () => void;
  onExplore: () => void;
  onLive: (value: boolean) => void;
};
export function OrderCenter({
  cart,
  onCart,
  menu,
  initialHistory = false,
  reference,
  onBookings,
  onExplore,
  onLive,
}: Props) {
  const { ink, bg, muted, accent, card, t, locale } = useApp();
  const [history, past] = useState(initialHistory);
  const [page, turn] = useState(1);
  const [detail, open] = useState<Purchase>();
  const [direct, setDirect] = useState(reference);
  const [foreground, activate] = useState(
    !AppState.currentState || AppState.currentState === 'active',
  );
  const listPath =
    'orders/?' +
    (history ? 'history=true' : 'exclude_inactive=true') +
    '&page_size=12&page=' +
    page;
  const path = direct
    ? 'orders/' + encodeURIComponent(direct) + '/'
    : detail
      ? orderPath(detail)
      : listPath;
  const { data, error, refreshing, retry } = useResource<
    Page | Purchase | Purchase[]
  >(path, true);
  const list =
    !data || 'state' in data
      ? undefined
      : Array.isArray(data)
        ? data
        : data.results;
  const hasNext = data && 'next' in data && !!data.next;
  const fresh =
    data &&
    'state' in data &&
    (!direct || data.public_id === direct || String(data.id) === direct)
      ? data
      : undefined;
  const order = fresh || detail;
  useEffect(() => {
    if (!history && list) onLive(list.some((o) => !terminal(o)));
  }, [history, list, onLive]);
  const live = order
    ? !terminal(order)
    : !history && !!list?.some((o) => !terminal(o));
  const delay = nextRefresh(!!(detail || direct), live, error);
  const refresh = useRef(retry);
  refresh.current = retry;
  const dismiss = () => {
    open(undefined);
    setDirect(undefined);
  };
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      activate(state === 'active');
      if (state === 'active') refresh.current();
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!foreground || refreshing || !delay) return;
    const timer = setTimeout(() => refresh.current(), delay);
    return () => clearTimeout(timer);
  }, [delay, path, refreshing, foreground, data]);
  useEffect(() => {
    if (!foreground || !data) return;
    const orders = fresh ? [fresh] : history ? [] : list;
    if (orders?.length) void reportOrders(orders);
  }, [data, foreground, history, fresh, list]);
  useEffect(() => {
    if ((!detail && !direct) || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      dismiss();
      return true;
    });
    return () => sub.remove();
  }, [detail, direct]);
  const switchView = (value: boolean) => {
    past(value);
    turn(1);
    setDirect(undefined);
  };
  const refreshButton = (
    <Pressable
      onPress={retry}
      disabled={refreshing}
      accessibilityRole="button"
      accessibilityLabel={t('oRefresh')}
      style={[styles.icon, { backgroundColor: card }]}
    >
      {refreshing ? (
        <ActivityIndicator color={accent} />
      ) : (
        <RefreshCw color={ink} size={17} />
      )}
    </Pressable>
  );
  const banner = error && (
    <Panel>
      <Note>{order || list ? t('oStale') : t('offline')}</Note>
      <Button label={t('retry')} onPress={retry} />
    </Panel>
  );
  if (direct && !order)
    return (
      <View style={{ padding: 20, gap: 16 }}>
        <Button secondary label={t('back')} onPress={dismiss} />
        {error ? (
          banner
        ) : data ? (
          <Note>{t('unavailable')}</Note>
        ) : (
          <ActivityIndicator color={accent} />
        )}
      </View>
    );
  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        key={path}
        style={styles.page}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.gutter}
        refreshControl={
          <RefreshControl
            refreshing={refreshing && !!data}
            onRefresh={retry}
            tintColor={accent}
          />
        }
      >
        {order ? (
          <>
            <View style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('back')}
                onPress={dismiss}
                style={[styles.icon, { backgroundColor: card }]}
              >
                <ArrowLeft color={ink} size={20} />
              </Pressable>
              <Text
                style={{
                  flex: 1,
                  textAlign: 'center',
                  fontWeight: '700',
                  fontSize: 16,
                  color: ink,
                }}
              >
                {order.code}
              </Text>
              {refreshButton}
            </View>
            {banner}
            <Panel>
              <StoreName order={order} />
              <Status order={order} detail foreground={foreground} />
              {!!order.updated_at && (
                <Note>
                  {t('oUpdated')} · {formatWhen(order.updated_at, locale)}
                </Note>
              )}
            </Panel>
            {!!fresh && !error && (
              <Handoff order={fresh} foreground={foreground} />
            )}
            <Ratings
              order={order}
              refresh={retry}
              disabled={!fresh || error || refreshing}
            />
            <OrderRequests
              order={order}
              disabled={!fresh || error || refreshing}
              refresh={retry}
            />
            <Receipt order={order} />
            {fresh && !error && (
              <OrderActions
                key={fresh.id}
                cart={cart}
                order={fresh}
                showCart={onCart}
                menu={() => menu({ id: fresh.store, name: fresh.store_name })}
              />
            )}
            <Visit order={order} />
          </>
        ) : (
          <>
            <View style={styles.wrap}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: ink }]}
              >
                {t('orders')}
              </Text>
              {refreshButton}
            </View>
            <View
              style={{
                flexDirection: 'row',
                borderRadius: 30,
                backgroundColor: card,
                padding: 4,
              }}
            >
              {[false, true].map((h) => (
                <Pressable
                  key={String(h)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: h === history }}
                  onPress={() => switchView(h)}
                  style={[
                    styles.icon,
                    {
                      flex: 1,
                      backgroundColor: h === history ? ink : card,
                      paddingHorizontal: 10,
                      paddingVertical: 8,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      textAlign: 'center',
                      fontWeight: '700',
                      color: h === history ? bg : muted,
                    }}
                  >
                    {t(h ? 'history' : 'active')}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Button secondary label={t('myBookings')} onPress={onBookings} />
            {banner}
            {!list &&
              !error &&
              [0, 1].map((i) => (
                <Panel key={i}>
                  <View
                    style={{
                      width: '68%',
                      height: 20,
                      borderRadius: 12,
                      backgroundColor: muted + '30',
                    }}
                  />
                  <View
                    style={{
                      width: '48%',
                      height: 13,
                      borderRadius: 12,
                      backgroundColor: muted + '30',
                    }}
                  />
                  <View
                    style={{
                      height: 6,
                      borderRadius: 6,
                      backgroundColor: muted + '20',
                    }}
                  />
                  <View style={{ height: 44 }} />
                </Panel>
              ))}
            {list?.length === 0 && !error && (
              <View
                style={{
                  alignItems: 'center',
                  gap: 12,
                  paddingVertical: 60,
                  paddingHorizontal: 14,
                }}
              >
                <Subhead>{t(history ? 'orderEmpty' : 'oEmpty')}</Subhead>
                <Button label={t('exploreAgain')} onPress={onExplore} />
                {!history && (
                  <Text
                    style={[
                      styles.small,
                      { color: muted, textAlign: 'center' },
                    ]}
                  >
                    {t('oEmptyHint')}
                  </Text>
                )}
              </View>
            )}
            {list?.map((o) => (
              <Pressable
                key={o.public_id || o.id}
                accessibilityRole="button"
                accessibilityLabel={[
                  t(terminal(o) ? 'oDetails' : 'oTrack'),
                  o.code,
                  o.store_name,
                  t(progress(o).label),
                  money(o.total_amount),
                ].join(', ')}
                onPress={() => {
                  open(o);
                  setDirect(undefined);
                }}
                style={({ pressed }) => [
                  styles.card,
                  { backgroundColor: card, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <View style={styles.row}>
                  <StoreName order={o} />
                  <ChevronRight size={19} color={muted} />
                </View>
                <Status order={o} foreground={foreground} />
                <View style={styles.wrap}>
                  <Note>{o.code}</Note>
                  <Text style={[styles.strong, { color: ink }]}>
                    {money(o.total_amount)}
                  </Text>
                </View>
                {!!o.scheduled_time && !terminal(o) && (
                  <Note>
                    {t('oScheduled')} · {formatWhen(o.scheduled_time, locale)}
                  </Note>
                )}
                {reviewable(o).length > 0 && (
                  <Text style={{ fontWeight: '600', color: accent }}>
                    {t('oReview')}
                  </Text>
                )}
              </Pressable>
            ))}
            {(page > 1 || hasNext) && (
              <View style={styles.wrap}>
                <Pressable
                  accessibilityRole="button"
                  disabled={page === 1}
                  style={styles.icon}
                  onPress={() => turn(page - 1)}
                >
                  <Text style={{ color: page === 1 ? muted : accent }}>
                    {t('oPrevious')}
                  </Text>
                </Pressable>
                <Note>
                  {t('oPage')} {page}
                </Note>
                <Pressable
                  accessibilityRole="button"
                  disabled={!hasNext}
                  style={styles.icon}
                  onPress={() => turn(page + 1)}
                >
                  <Text style={{ color: hasNext ? accent : muted }}>
                    {t('oNext')}
                  </Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
