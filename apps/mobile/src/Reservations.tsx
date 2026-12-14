import { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  AppState,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Check,
} from 'lucide-react-native';
import { Image } from 'expo-image';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useApp, Button } from './AppState';
import { apiFetch } from './session';
import { money, useResource } from './catalogResource';
import { pickReceipt, releaseReceipt } from './receipt';
import { bookingWords } from './bookingWords';
import {
  eatDay,
  dateLabel,
  timeLabel,
  arrivalLabel,
  arrivalFields,
  periods,
  period,
  slots,
  canBook,
  canChange,
  holdSeconds,
  type Booking,
  type BookingPolicy,
} from './booking';

type Props = {
  store?: { id: number; name: string };
  onClose: () => void;
  onBrowse?: () => void;
  onPreorder?: (target: {
    storeId: number;
    id: number;
    storeName: string;
    arrival: string;
  }) => void;
};
type Key = keyof typeof bookingWords;
type Page = { results: Booking[]; next?: string | null };
type Screen =
  | { name: 'list'; page: number }
  | { name: 'plan'; id: number; moving?: Booking }
  | { name: 'detail'; id: string };
const labelStyle = { fontWeight: '700', fontSize: 17 } as const;
const headline = {
  fontWeight: '800',
  fontSize: 27,
  letterSpacing: -0.7,
} as const;
const row = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
const spread = { ...row, justifyContent: 'space-between' } as const;
const box = { borderRadius: 22, padding: 17, gap: 12 };
const hit = {
  minWidth: 44,
  minHeight: 44,
  alignItems: 'center',
  justifyContent: 'center',
} as const;
const detailPath = (id: string) =>
  'reservations/' + encodeURIComponent(id) + '/';
function useBooking() {
  const app = useApp();
  const { locale, muted, ink } = app;
  const word = (key: Key) =>
    bookingWords[key][locale === 'en' ? 0 : locale === 'sw' ? 1 : 2];
  const hint = (s: string) => (
    <Text style={{ fontSize: 14, lineHeight: 21, color: muted }}>{s}</Text>
  );
  const title = (s: string) => (
    <Text style={{ ...labelStyle, color: ink }}>{s}</Text>
  );
  return { ...app, word, hint, title };
}

export function Reservations({ store, onClose, onPreorder, onBrowse }: Props) {
  const { bg, ink, muted, card, motion, t, word, hint } = useBooking();
  const [screen, go] = useState<Screen>(
    store ? { name: 'plan', id: store.id } : { name: 'list', page: 1 },
  );
  const [busy, working] = useState(false);
  const [error, fail] = useState<Key>();
  const locked = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const [listPage, page] = useState(1);
  const moving = screen.name === 'plan' ? screen.moving : undefined;
  const policy = useResource<BookingPolicy>(
    screen.name === 'plan' ? 'reservations/policy/?store=' + screen.id : '',
    true,
  );
  const list = useResource<Page>(
    screen.name === 'list' ? 'reservations/?page=' + screen.page : '',
    true,
  );
  const detail = useResource<Booking>(
    screen.name === 'detail' ? detailPath(screen.id) : '',
    true,
  );
  const active =
    screen.name === 'list' ? list : screen.name === 'plan' ? policy : detail;
  function visit(next: Screen) {
    fail(undefined);
    go(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  const manage = () => visit({ name: 'list', page: listPage });
  const inspect = (b: Booking) => visit({ name: 'detail', id: b.public_id });
  const back = () => {
    if (locked.current) return;
    if (moving) inspect(moving);
    else if (screen.name === 'detail') manage();
    else onClose();
  };
  function reload() {
    if (!locked.current) {
      fail(undefined);
      active.retry();
    }
  }
  const refresh = useRef(reload);
  refresh.current = reload;
  const watching =
    (!!detail.data &&
      detail.data.status === 'PENDING' &&
      !!detail.data.reference) ||
    !!list.data?.results.some((b) => b.status === 'PENDING' && !!b.reference);
  useEffect(() => {
    if (!watching) return;
    const tick = setInterval(() => {
      if (AppState.currentState === 'active') refresh.current();
    }, 30000);
    return () => clearInterval(tick);
  }, [watching]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh.current();
    });
    return () => sub.remove();
  }, []);
  async function send(
    path: string,
    data: FormData | Record<string, unknown>,
    issue: Key,
  ) {
    if (locked.current) return;
    locked.current = true;
    working(true);
    fail(undefined);
    try {
      const response = await apiFetch(path, {
        method: 'POST',
        ...(data instanceof FormData
          ? { body: data }
          : {
              body: JSON.stringify(data),
              headers: { 'Content-Type': 'application/json' },
            }),
      });
      if (!response.ok) {
        if (response.status >= 500) throw Error();
        const result = await response.json().catch(() => ({}));
        const problem = String(result.error || '');
        if (/unpaid hold|already have a reservation/i.test(problem)) {
          manage();
          fail('bookCheck');
          return;
        }
        if (/terms changed/i.test(problem)) {
          policy.retry();
          fail('bookNewTerms');
          return;
        }
        if (screen.name === 'detail') detail.retry();
        fail(issue);
        return;
      }
      const b: Booking = await response.json();
      if (!b.public_id) throw Error();
      if (screen.name === 'detail') detail.retry();
      else inspect(b);
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch {
      // No replay of an uncertain booking or deposit.
      if (screen.name === 'detail') detail.retry();
      else manage();
      fail('bookCheck');
    } finally {
      locked.current = false;
      working(false);
    }
  }
  const key =
    screen.name === 'list'
      ? 'bookManage'
      : screen.name === 'detail'
        ? 'bookDetails'
        : moving
          ? 'bookMove'
          : 'bookNow';
  const canAct = !busy && !active.error && !active.refreshing;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1, maxWidth: 590, width: '100%', alignSelf: 'center' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={{ ...spread, paddingHorizontal: 12, minHeight: 58 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('back')}
            disabled={busy}
            onPress={back}
            style={hit}
          >
            <ArrowLeft color={ink} size={22} />
          </Pressable>
          <Text
            accessibilityRole="header"
            style={{ ...labelStyle, color: ink, flex: 1 }}
          >
            {word(key)}
          </Text>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            style={{ ...hit, paddingHorizontal: 8, maxWidth: '44%' }}
            onPress={screen.name === 'plan' ? manage : reload}
          >
            <Text style={{ color: muted, fontWeight: '600' }}>
              {word(screen.name === 'plan' ? 'bookManage' : 'bookRefresh')}
            </Text>
          </Pressable>
        </View>
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 40,
            gap: 15,
          }}
          refreshControl={
            <RefreshControl
              enabled={!busy}
              refreshing={active.refreshing && !!active.data}
              onRefresh={reload}
              tintColor={muted}
            />
          }
        >
          {active.error ? (
            <>
              {hint(t('offline'))}
              <Button label={t('retry')} onPress={reload} />
            </>
          ) : !active.data ? (
            <View accessibilityLabel={t('loading')} style={{ gap: 20 }}>
              {[34, 78, 108, 145, 70].map((h, i) => (
                <View
                  key={h}
                  style={{
                    backgroundColor: card,
                    height: h,
                    width: i === 0 ? '66%' : '100%',
                    borderRadius: 20,
                  }}
                />
              ))}
            </View>
          ) : (
            <Animated.View
              key={screen.name}
              entering={motion ? FadeInUp.duration(190) : undefined}
              style={{ gap: 20 }}
            >
              {screen.name === 'plan' &&
                policy.data &&
                policy.data.id === screen.id && (
                  <Plan
                    config={policy.data}
                    moving={moving}
                    enabled={canAct}
                    busy={busy}
                    onHold={(body) =>
                      send(
                        moving
                          ? detailPath(moving.public_id) + 'reschedule/'
                          : 'reservations/',
                        body,
                        'bookNoSlot',
                      )
                    }
                  />
                )}
              {screen.name === 'list' && list.data && (
                <>
                  {!list.data.results.length && (
                    <>
                      {hint(word('bookEmpty'))}
                      {onBrowse && (
                        <Button label={t('exploreAgain')} onPress={onBrowse} />
                      )}
                    </>
                  )}
                  {list.data.results.map((b) => (
                    <Pressable
                      key={b.public_id}
                      accessibilityRole="button"
                      onPress={() => inspect(b)}
                      style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
                    >
                      <Summary booking={b} link />
                    </Pressable>
                  ))}
                  <View style={spread}>
                    {screen.page > 1 && (
                      <Button
                        secondary
                        label={word('bookPrevious')}
                        onPress={() => {
                          page(screen.page - 1);
                          visit({ name: 'list', page: screen.page - 1 });
                        }}
                      />
                    )}
                    {!!list.data.next && (
                      <Button
                        secondary
                        label={word('bookNext')}
                        onPress={() => {
                          page(screen.page + 1);
                          visit({ name: 'list', page: screen.page + 1 });
                        }}
                      />
                    )}
                  </View>
                </>
              )}
              {screen.name === 'detail' &&
                detail.data &&
                detail.data.public_id === screen.id && (
                  <Details
                    booking={detail.data}
                    enabled={canAct}
                    busy={busy}
                    onCancel={() =>
                      send(detailPath(screen.id) + 'cancel/', {}, 'bookCheck')
                    }
                    pay={(body) =>
                      send(detailPath(screen.id) + 'pay/', body, 'bookPayError')
                    }
                    move={(b) =>
                      visit({ name: 'plan', id: b.store, moving: b })
                    }
                    onPreorder={onPreorder}
                  />
                )}
            </Animated.View>
          )}
        </ScrollView>
        {!!error && (
          <Text
            accessibilityRole="alert"
            style={{
              color: ink,
              backgroundColor: card,
              padding: 15,
              lineHeight: 20,
            }}
          >
            {word(error)}
          </Text>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Plan({
  config,
  moving,
  enabled,
  busy,
  onHold,
}: {
  config: BookingPolicy;
  moving?: Booking;
  enabled: boolean;
  busy: boolean;
  onHold: (body: Record<string, unknown>) => void;
}) {
  const {
    ink,
    muted,
    card,
    bg,
    dark,
    accent,
    t,
    word,
    title,
    hint,
    locale,
    motion,
  } = useBooking();
  const { width, fontScale } = useWindowDimensions();
  const usable = Math.min(590, width) - 40;
  const perLine = (minimum: number) =>
    Math.max(1, Math.floor((usable + 8) / (minimum * fontScale + 8)));
  const columns = Math.min(6, perLine(62));
  const daysVisible = Math.min(7, Math.max(2, perLine(73)));
  const portion = (n: number) => Math.floor((usable + 8) / n) - 8;
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const today = eatDay(now);
  const [day, pickDay] = useState(() =>
    slots(config.hours, today, moving?.duration_minutes ?? 60, !!moving, now)
      .length
      ? today
      : today + 1,
  );
  const [firstDay, setFirstDay] = useState(today);
  const [party, setParty] = useState(String(moving?.guest_count ?? 2));
  const [duration, stay] = useState(moving?.duration_minutes ?? 60);
  const [segment, choose] = useState<(typeof periods)[number]>();
  const [arrival, pick] = useState<number>();
  const [error, fail] = useState<Key>();
  const guests = Number(party);
  const times = slots(config.hours, day, duration, !!moving, now);
  const ranges = periods.filter((p) => times.some((m) => period(m) === p));
  const current = segment && ranges.includes(segment) ? segment : ranges[0];
  const selected = arrival !== undefined && times.includes(arrival);
  function reset() {
    pick(undefined);
    choose(undefined);
    fail(undefined);
  }
  function submit() {
    if (!Number.isInteger(guests) || guests < 1 || guests > 500) return;
    const body = arrivalFields({
      day,
      minute: arrival ?? -1,
      guests,
      duration,
      policy: config,
      moving: !!moving,
      now: Date.now(),
    });
    if (
      !body ||
      (moving &&
        Date.parse(moving.reservation_time) ===
          Date.parse(body.reservation_time))
    ) {
      tick(Date.now());
      fail('bookSelect');
      return;
    }
    onHold(body);
  }
  const high = dark ? '#e1fff3' : '#0c503e';
  const text = dark ? '#0b2019' : '#f0fff9';
  function chip(
    label: string,
    chosen: boolean,
    press: () => void,
    cols = columns,
  ) {
    return (
      <Pressable
        key={label}
        accessibilityRole="radio"
        accessibilityState={{ checked: chosen }}
        disabled={busy}
        accessibilityLabel={label}
        onPress={press}
        style={({ pressed }) => ({
          backgroundColor: chosen ? high : card,
          borderRadius: 99,
          minHeight: 44,
          justifyContent: 'center',
          width: portion(cols),
          alignItems: 'center',
          paddingHorizontal: 2,
          paddingVertical: 9,
          transform: [{ scale: pressed && motion ? 0.96 : 1 }],
        })}
      >
        <Text
          style={{
            fontSize: 15,
            fontWeight: '600',
            color: chosen ? text : ink,
            fontVariant: ['tabular-nums'],
          }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }
  const chips = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
  const changeDates = (start: number) => {
    setFirstDay(start);
    pickDay(start);
    reset();
  };
  if (!moving && !canBook(config))
    return (
      <>
        {title(config.name)}
        {hint(word('bookDisabled'))}
      </>
    );
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={{ ...headline, color: ink }}>{config.name}</Text>
        {hint(
          moving
            ? arrivalLabel(moving.reservation_time, locale)
            : config.hours + ' EAT',
        )}
        {moving && hint(word('bookMoveHint'))}
      </View>
      {!moving && (
        <>
          <View style={spread}>
            <Text style={{ ...labelStyle, color: ink, flex: 1 }}>
              {word('bookGuests')}
            </Text>
            <View
              style={{
                ...row,
                backgroundColor: card,
                borderRadius: 30,
                padding: 3,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={word('bookMinus')}
                disabled={busy || guests < 2}
                style={hit}
                onPress={() => setParty(String(guests - 1))}
              >
                <Minus color={guests < 2 ? muted : ink} size={18} />
              </Pressable>
              <TextInput
                selectTextOnFocus
                accessibilityLabel={word('bookGuests')}
                keyboardType="number-pad"
                value={party}
                editable={!busy}
                maxLength={3}
                onChangeText={(s) => {
                  setParty(s.replace(/\D/g, ''));
                  fail(undefined);
                }}
                style={{
                  fontSize: 19,
                  fontWeight: '700',
                  color: ink,
                  width: 45,
                  textAlign: 'center',
                  minHeight: 44,
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={word('bookPlus')}
                disabled={busy || guests >= 500}
                style={hit}
                onPress={() => setParty(String(guests + 1))}
              >
                <Plus color={guests >= 500 ? muted : ink} size={18} />
              </Pressable>
            </View>
          </View>
          {(guests < 1 || guests > 500) && hint(word('bookGroupError'))}
          <View style={{ gap: 12 }}>
            {title(word('bookLength') + ' · ' + word('bookMinute'))}
            <View style={chips}>
              {[30, 60, 90, 120, 180].map((n) =>
                chip(
                  String(n),
                  duration === n,
                  () => {
                    stay(n);
                    reset();
                  },
                  Math.min(5, perLine(46)),
                ),
              )}
            </View>
          </View>
        </>
      )}
      <View style={{ gap: 7 }}>
        <View style={spread}>
          <Text style={{ ...labelStyle, color: ink, flex: 1 }}>
            {dateLabel(day, locale)}
            {new Date(day * 86400000).getUTCFullYear() !==
            new Date(today * 86400000).getUTCFullYear()
              ? ' ' + new Date(day * 86400000).getUTCFullYear()
              : ''}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={word('bookEarlier')}
            disabled={firstDay <= today || busy}
            onPress={() => changeDates(Math.max(today, firstDay - daysVisible))}
            style={hit}
          >
            <ChevronLeft color={firstDay > today ? ink : muted} size={19} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={word('bookLater')}
            disabled={busy}
            onPress={() => changeDates(firstDay + daysVisible)}
            style={hit}
          >
            <ChevronRight color={ink} size={19} />
          </Pressable>
        </View>
        <ScrollView
          key={firstDay}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {Array.from({ length: daysVisible }, (_, i) => firstDay + i).map(
            (d) => {
              const date = new Date(d * 86400000);
              const label =
                d === today
                  ? word('bookToday')
                  : d === today + 1
                    ? word('bookTomorrow')
                    : date.toLocaleDateString(locale, {
                        timeZone: 'UTC',
                        weekday: 'short',
                      });
              return (
                <Pressable
                  key={d}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: day === d }}
                  disabled={busy}
                  onPress={() => {
                    pickDay(d);
                    reset();
                  }}
                  style={{
                    backgroundColor: d === day ? high : card,
                    gap: 6,
                    borderRadius: 20,
                    paddingVertical: 12,
                    width: portion(daysVisible),
                    paddingHorizontal: 2,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: d === day ? text : muted,
                      fontSize: 12,
                      fontWeight: '600',
                      textAlign: 'center',
                    }}
                  >
                    {label}
                  </Text>
                  <Text
                    style={{
                      color: d === day ? text : ink,
                      fontSize: 20,
                      fontWeight: '700',
                    }}
                  >
                    {date.getUTCDate()}
                  </Text>
                </Pressable>
              );
            },
          )}
        </ScrollView>
      </View>
      <View style={{ gap: 12 }}>
        {title(word('bookTime'))}
        {times.length ? (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 18 }}
            >
              {ranges.map((label) => (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  disabled={busy}
                  accessibilityState={{ selected: label === current }}
                  onPress={() => {
                    choose(label);
                    if (current !== label) pick(undefined);
                  }}
                  style={{
                    ...hit,
                    borderBottomWidth: 2,
                    borderColor: current === label ? accent : bg,
                  }}
                >
                  <Text
                    style={{
                      color: label === current ? accent : muted,
                      fontWeight: '600',
                    }}
                  >
                    {word(label)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <Animated.View
              key={current}
              entering={motion ? FadeInUp.duration(160) : undefined}
              style={chips}
            >
              {times
                .filter((m) => period(m) === current)
                .map((m) =>
                  chip(timeLabel(m), arrival === m, () => {
                    pick(m);
                    fail(undefined);
                  }),
                )}
            </Animated.View>
          </>
        ) : (
          hint(word('bookHours'))
        )}
      </View>
      {!moving && (
        <View style={{ ...box, backgroundColor: card }}>
          <View style={{ ...spread, flexWrap: 'wrap' }}>
            {title(word('bookDeposit'))}
            <Text style={{ ...labelStyle, color: accent }}>
              {money(config.policy!.deposit)}
            </Text>
          </View>
          {hint(word('bookTerms'))}
        </View>
      )}
      {!!error && hint(word(error))}
      <Button
        label={busy ? t('loading') : word(moving ? 'bookSave' : 'bookHold')}
        disabled={!enabled || !selected || guests < 1 || guests > 500}
        onPress={submit}
      />
    </>
  );
}
function Summary({
  booking: b,
  link = false,
}: {
  booking: Booking;
  link?: boolean;
}) {
  const { word, card, ink, accent, muted, dark, locale, hint } = useBooking();
  const pending = b.status === 'PENDING';
  const color = pending
    ? dark
      ? '#ffcf8a'
      : '#874800'
    : ['CONFIRMED', 'ACTIVE'].includes(b.status)
      ? accent
      : muted;
  const status: Key = pending
    ? b.reference
      ? 'bookReview'
      : 'bookUnpaid'
    : `book-${b.status}`;
  return (
    <View style={{ ...box, backgroundColor: card }}>
      <View style={spread}>
        <View
          style={{
            ...row,
            backgroundColor: color + '1a',
            paddingHorizontal: 13,
            paddingVertical: 7,
            borderRadius: 99,
            maxWidth: '87%',
          }}
        >
          {b.status === 'CONFIRMED' && (
            <Check color={color} size={15} strokeWidth={3} />
          )}
          <Text style={{ fontWeight: '700', color, flexShrink: 1 }}>
            {word(status)}
          </Text>
        </View>
        {link && <ChevronRight color={muted} size={20} />}
      </View>
      <Text
        style={{
          color: ink,
          fontSize: 22,
          fontWeight: '800',
          letterSpacing: -0.4,
        }}
      >
        {b.store_name}
      </Text>
      <Text style={{ ...labelStyle, color: ink, fontSize: 16 }}>
        {arrivalLabel(b.reservation_time, locale)}
      </Text>
      {hint(
        [
          b.table_number && word('bookTable') + ' ' + b.table_number,
          word('bookGuests') + ' ' + b.guest_count,
          b.duration_minutes + ' ' + word('bookMinute'),
        ]
          .filter(Boolean)
          .join(' · '),
      )}
    </View>
  );
}

function Details({
  booking: b,
  enabled,
  busy,
  pay,
  onCancel,
  move,
  onPreorder,
}: {
  booking: Booking;
  enabled: boolean;
  busy: boolean;
  pay: (data: FormData) => void;
  onCancel: () => void;
  move: (b: Booking) => void;
  onPreorder?: Props['onPreorder'];
}) {
  const { word, t, muted, ink, accent, card, hint, title, dark } = useBooking();
  const [now, tick] = useState(Date.now);
  const [confirm, ask] = useState(false);
  const [ref, reference] = useState('');
  const [photo, attach] = useState<string>();
  const [picking, wait] = useState(false);
  const [failed, fail] = useState(false);
  const lock = useRef(false),
    alive = useRef(true);
  const seconds = holdSeconds(b, now);
  const unpaid = b.status === 'PENDING' && !b.reference;
  const due = unpaid && seconds > 0;
  const active = enabled && !picking;
  useEffect(() => {
    alive.current = true;
    const timer = setInterval(() => tick(Date.now()), due ? 1000 : 30000);
    return () => {
      clearInterval(timer);
      alive.current = false;
    };
  }, [due]);
  useEffect(() => () => releaseReceipt(photo), [photo]);
  async function choose() {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail(false);
    try {
      const selected = await pickReceipt();
      if (!alive.current) releaseReceipt(selected);
      else if (selected) attach(selected);
    } catch {
      if (alive.current) fail(true);
    } finally {
      lock.current = false;
      if (alive.current) wait(false);
    }
  }
  function submit() {
    const instant = Date.now();
    if (
      !active ||
      !photo ||
      !holdSeconds(b, instant) ||
      ref.trim().length < 3
    ) {
      tick(instant);
      return;
    }
    const data = new FormData();
    data.append('reference', ref.trim());
    data.append('receipt', {
      uri: photo,
      name: 'deposit.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
    pay(data);
  }
  return (
    <>
      <Summary booking={b} />
      <View style={{ gap: 8 }}>
        <View style={{ ...spread, flexWrap: 'wrap' }}>
          {title(word('bookDeposit'))}
          <Text style={{ fontSize: 20, fontWeight: '800', color: accent }}>
            {money(b.deposit_amount)}
          </Text>
        </View>
        {!!b.reference && hint(word('bookRef') + ' · ' + b.reference)}
        {b.status === 'PENDING' && !!b.reference && hint(word('bookWaiting'))}
        {unpaid && !due && hint(word('bookExpiry'))}
        {!!b.outcome && title(word(`book-${b.outcome}`))}
        {!!b.outcome_note && hint(b.outcome_note)}
        {!!b.reference &&
          !b.outcome &&
          ['NO_SHOW', 'CANCELLED'].includes(b.status) &&
          hint(word('bookPendingRefund'))}
      </View>
      {due && (
        <>
          <View style={{ gap: 9 }}>
            <Text
              style={{
                fontSize: 26,
                fontWeight: '800',
                fontVariant: ['tabular-nums'],
                color: seconds < 120 ? (dark ? '#ffb692' : '#983318') : accent,
              }}
            >
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </Text>
            <View style={{ height: 4, backgroundColor: card, borderRadius: 4 }}>
              <View
                style={{
                  height: 4,
                  borderRadius: 4,
                  width: `${Math.min(100, seconds / 9)}%`,
                  backgroundColor: accent,
                }}
              />
            </View>
            {hint(word('bookPayHint'))}
          </View>
          {b.payment_numbers.length
            ? b.payment_numbers.map((pm, i) => (
                <View key={i} style={{ ...box, backgroundColor: card }}>
                  {hint(
                    [pm.provider, pm.account_name].filter(Boolean).join(' · '),
                  )}
                  <Text
                    selectable
                    style={{ ...labelStyle, color: ink, fontSize: 21 }}
                  >
                    {pm.account_number}
                  </Text>
                </View>
              ))
            : hint(word('bookDisabled'))}
          <TextInput
            accessibilityLabel={word('bookRef')}
            placeholder={word('bookRef')}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={120}
            placeholderTextColor={muted}
            editable={active}
            value={ref}
            onChangeText={reference}
            style={{
              fontSize: 16,
              padding: 16,
              color: ink,
              backgroundColor: card,
              borderRadius: 16,
            }}
          />
          {photo ? (
            <Pressable
              accessibilityRole="button"
              disabled={!active}
              onPress={choose}
              style={{ gap: 8 }}
            >
              <Image
                source={{ uri: photo }}
                contentFit="contain"
                style={{ width: '100%', height: 280 }}
              />
              {hint(t('verifyReceipt'))}
            </Pressable>
          ) : (
            <Button
              secondary
              label={picking ? t('loading') : t('chooseReceipt')}
              disabled={!active}
              onPress={choose}
            />
          )}
          {failed && hint(t('invalidReceipt'))}
          <Button
            label={busy ? t('loading') : word('bookPay')}
            disabled={!active || ref.trim().length < 3 || !photo}
            onPress={submit}
          />
        </>
      )}
      {b.linked_order && (
        <View style={{ ...box, backgroundColor: card }}>
          {title(b.linked_order.code)}
          {b.linked_order.items.map((item, i) => (
            <View key={i} style={{ gap: 4 }}>
              <Text style={{ fontSize: 16, color: ink }}>
                {item.quantity} × {item.product_name}
              </Text>
              {!!item.option_summary && hint(item.option_summary)}
            </View>
          ))}
          {title(money(b.linked_order.total_amount))}
        </View>
      )}
      {b.bill_total != null &&
        title(word('bookTotal') + ' · ' + money(b.bill_total))}
      {onPreorder &&
        b.status === 'CONFIRMED' &&
        !!b.verified_at &&
        !b.linked_order &&
        Date.parse(b.reservation_time) > now && (
          <Button
            label={word('bookPreorder')}
            disabled={!active}
            onPress={() =>
              onPreorder({
                storeId: b.store,
                id: b.id,
                storeName: b.store_name,
                arrival: b.reservation_time,
              })
            }
          />
        )}
      {canChange(b, now) &&
        (confirm ? (
          <View style={{ gap: 12, paddingBottom: 8 }}>
            {title(word('bookConfirm'))}
            <Button
              label={word('bookKeep')}
              disabled={busy}
              onPress={() => ask(false)}
            />
            <Button
              secondary
              label={word('bookCancel')}
              disabled={!active}
              onPress={onCancel}
            />
          </View>
        ) : (
          <View style={{ gap: 9 }}>
            <Button
              label={word('bookMove')}
              secondary
              disabled={!active}
              onPress={() => move(b)}
            />
            <Pressable
              accessibilityRole="button"
              disabled={!active}
              style={hit}
              onPress={() => ask(true)}
            >
              <Text
                style={{
                  color: dark ? '#ffa395' : '#a23c30',
                  fontWeight: '700',
                  fontSize: 16,
                }}
              >
                {word('bookCancel')}
              </Text>
            </Pressable>
          </View>
        ))}
    </>
  );
}
