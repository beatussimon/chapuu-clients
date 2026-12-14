import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { Check } from 'lucide-react-native';
import { useApp } from './AppState';
import { useResource } from './catalogResource';
import { useFulfillmentText } from './fulfillmentWords';
import {
  asClock,
  availableTables,
  bookingValid,
  deliveryPhone,
  eastAfrica,
  effectiveMode,
  forStore,
  fulfillmentFields,
  scheduledFields,
  validFix,
  type Booking,
  type CheckoutStore,
  type Plan,
  type Schedule,
  type Table,
  type Target,
} from './fulfillmentData';

type GPS = 'busy' | 'off' | 'blocked' | 'weak' | 'ready' | 'settingsError';
async function bounded<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('timeout')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
export function useFulfillment(
  storeId: number,
  initialTable?: Target,
  initialReservation?: Target,
) {
  const { user } = useApp();
  const table = forStore(initialTable, storeId);
  const reservation = forStore(initialReservation, storeId);
  const [plan, update] = useState<Plan>(() => ({
    mode: reservation ? 'RESERVATION' : table ? 'DINE_IN' : undefined,
    table,
    directions: '',
    phone: deliveryPhone(
      (user as { phone_number?: string } | null)?.phone_number ?? '',
    ),
  }));
  const patch = (changes: Partial<Plan>) =>
    update((prev) => ({ ...prev, ...changes }));
  const [gps, status] = useState<GPS>('busy');
  const [attempt, retry] = useState(0);
  const tables = useResource<Table[]>(
    plan.mode === 'DINE_IN' ? 'stores/' + storeId + '/tables/' : '',
    true,
  );
  const booking = useResource<Booking>(
    plan.mode === 'RESERVATION' && reservation
      ? 'reservations/' + reservation + '/'
      : '',
    true,
  );
  const currentTables =
    tables.error || tables.refreshing ? undefined : tables.data;
  const currentBooking =
    booking.error || booking.refreshing ? undefined : booking.data;
  const [now, tick] = useState(Date.now);
  const goBack = useRef(false);
  function locate() {
    patch({ delivery: undefined });
    status('busy');
    retry((n) => n + 1);
  }
  useEffect(() => {
    if (!plan.schedule && plan.mode !== 'RESERVATION') return;
    const timer = setInterval(() => tick(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [!!plan.schedule, plan.mode]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      tick(Date.now());
      if (plan.mode === 'DINE_IN') tables.retry();
      if (plan.mode === 'RESERVATION') booking.retry();
      if (plan.mode === 'DELIVERY' && goBack.current) {
        goBack.current = false;
        locate();
      }
    });
    return () => sub.remove();
  }, [plan.mode]);
  async function settings() {
    goBack.current = true;
    try {
      if (gps === 'off' && Platform.OS === 'android')
        await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      else await Linking.openSettings();
    } catch {
      goBack.current = false;
      status('settingsError');
    }
  }
  useEffect(() => {
    if (plan.mode !== 'DELIVERY') return;
    let stopped = false;
    async function start() {
      status('busy');
      if (!(await Location.hasServicesEnabledAsync())) {
        if (!stopped) status('off');
        return;
      }
      let permission = await Location.getForegroundPermissionsAsync();
      if (stopped) return;
      if (!permission.granted && permission.canAskAgain)
        permission = await Location.requestForegroundPermissionsAsync();
      if (stopped) return;
      if (!permission.granted) {
        status('blocked');
        return;
      }
      const position = await bounded(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        16000,
      );
      if (stopped) return;
      if (
        !validFix(position.coords) ||
        Date.now() - position.timestamp > 120000
      )
        throw Error('Unreliable position');
      const { latitude, longitude, accuracy } = position.coords;
      const [place] = await bounded(
        Location.reverseGeocodeAsync({ latitude, longitude }),
        2200,
      ).catch(() => []);
      if (stopped) return;
      const name =
        [
          ...new Set(
            [place?.street, place?.district, place?.city].filter(Boolean),
          ),
        ].join(', ') || latitude.toFixed(5) + ', ' + longitude.toFixed(5);
      patch({ delivery: { point: { latitude, longitude, accuracy }, name } });
      status('ready');
    }
    start().catch(() => {
      if (!stopped) status('weak');
    });
    return () => {
      stopped = true;
    };
  }, [plan.mode, attempt]);
  const fields = (store: CheckoutStore) =>
    fulfillmentFields(
      store,
      plan,
      currentTables,
      reservation,
      currentBooking,
      Date.now(),
    );
  return {
    plan,
    patch,
    gps,
    locate,
    settings,
    fields,
    now,
    table,
    reservation,
    tables,
    booking,
    currentBooking,
    currentTables,
  };
}
type Control = ReturnType<typeof useFulfillment>;
function Pill({
  active,
  label,
  disabled,
  choose,
}: {
  active: boolean;
  label: string;
  disabled: boolean;
  choose: () => void;
}) {
  const { dark, card, ink, motion } = useApp();
  const color = active ? (dark ? '#0b2019' : '#f0fff9') : ink;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: active, disabled }}
      onPress={choose}
      disabled={disabled}
      style={({ pressed }) => ({
        maxWidth: '100%',
        paddingLeft: 19,
        paddingRight: 19,
        minHeight: 46,
        paddingVertical: 11,
        backgroundColor: active ? (dark ? '#e1fff3' : '#0c503e') : card,
        borderRadius: 60,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.78 : 1,
        transform: [{ scale: motion && pressed ? 0.97 : 1 }],
      })}
    >
      {active && (
        <Animated.View
          entering={motion ? FadeIn.duration(150) : undefined}
          style={{ position: 'absolute', left: 8 }}
        >
          <Check size={14} strokeWidth={3} color={color} />
        </Animated.View>
      )}
      <Text
        style={{
          color,
          fontWeight: '600',
          fontSize: 14,
          transform: [{ translateX: active ? 7 : 0 }],
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } as const;
function Timing({
  schedule,
  set,
  frozen,
  now,
}: {
  schedule?: Schedule;
  set: (value?: Schedule) => void;
  frozen: boolean;
  now: number;
}) {
  const { card, ink, muted, accent, locale, motion } = useApp();
  const w = useFulfillmentText();
  const entry = {
    color: ink,
    fontSize: 18,
    backgroundColor: card,
    minHeight: 49,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
  };
  const days = Array.from({ length: 7 }, (_, i) =>
    eastAfrica(now + i * 86400000).slice(0, 10),
  );
  return (
    <View style={{ gap: 12 }}>
      <View style={row}>
        <Pill
          active={!schedule}
          label={w('now')}
          disabled={frozen}
          choose={() => set(undefined)}
        />
        <Pill
          active={!!schedule}
          label={w('later')}
          disabled={frozen}
          choose={() => {
            if (!schedule) set({ day: days[0], clock: '' });
          }}
        />
      </View>
      {schedule && (
        <Animated.View
          entering={motion ? FadeInUp.duration(170) : undefined}
          style={{ gap: 12 }}
        >
          <Text style={{ color: ink, fontSize: 16, fontWeight: '700' }}>
            {w('time')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            {days.map((d, i) => (
              <Pill
                key={d}
                active={schedule.day === d}
                disabled={frozen}
                choose={() => set({ ...schedule, day: d })}
                label={
                  i === 0
                    ? w('today')
                    : i === 1
                      ? w('tomorrow')
                      : new Date(d + 'T12:00:00Z').toLocaleDateString(locale, {
                          timeZone: 'UTC',
                          month: 'short',
                          day: 'numeric',
                        })
                }
              />
            ))}
          </ScrollView>
          <TextInput
            accessibilityLabel={w('time')}
            keyboardType="number-pad"
            editable={!frozen}
            style={entry}
            placeholderTextColor={muted}
            placeholder="HH:MM"
            value={schedule.clock}
            maxLength={5}
            onChangeText={(value) =>
              set({ ...schedule, clock: asClock(value) })
            }
          />
          <View style={row}>
            <Pill
              active={schedule.lead === undefined}
              disabled={frozen}
              label={w('auto')}
              choose={() => set({ ...schedule, lead: undefined })}
            />
            <Pill
              active={schedule.lead !== undefined}
              disabled={frozen}
              label={w('custom')}
              choose={() => set({ ...schedule, lead: schedule.lead ?? '30' })}
            />
          </View>
          {schedule.lead !== undefined && (
            <>
              <Text style={{ color: muted }}>{w('lead')}</Text>
              <TextInput
                style={entry}
                editable={!frozen}
                accessibilityLabel={w('lead')}
                keyboardType="number-pad"
                value={schedule.lead}
                onChangeText={(v) =>
                  set({ ...schedule, lead: v.replace(/\D/g, '').slice(0, 4) })
                }
              />
            </>
          )}
          {!scheduledFields(schedule, now) && (
            <Text style={{ color: accent }}>
              {w(
                scheduledFields({ ...schedule, lead: undefined }, now)
                  ? 'badPrep'
                  : 'badTime',
              )}
            </Text>
          )}
        </Animated.View>
      )}
    </View>
  );
}
export function Fulfillment({
  control,
  store,
  frozen,
  resetConsent,
}: {
  control: Control;
  store: CheckoutStore;
  frozen: boolean;
  resetConsent: () => void;
}) {
  const { t, bg, ink, card, muted, accent, motion, locale } = useApp();
  const w = useFulfillmentText();
  const {
    plan,
    patch,
    tables,
    currentTables,
    booking,
    currentBooking,
    reservation,
    now,
    gps,
    settings,
    locate,
  } = control;
  const mode = effectiveMode(store, plan);
  const shop = store.store_type === 'SHOP';
  const list = availableTables(currentTables, store.id);
  const valid = bookingValid(currentBooking, reservation, store.id, now);
  const visit = plan.delivery;
  const heading = { fontSize: 16, fontWeight: '700', color: ink } as const;
  const hint = { color: muted, fontSize: 14, lineHeight: 20 };
  const entry = {
    color: ink,
    fontSize: 16,
    backgroundColor: bg,
    minHeight: 49,
    borderRadius: 15,
    paddingHorizontal: 14,
    paddingVertical: 11,
  };
  const box = { padding: 16, gap: 10, borderRadius: 20, backgroundColor: card };
  function action(label: string, press: () => void) {
    return (
      <Pressable
        disabled={frozen}
        accessibilityRole="button"
        onPress={press}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text style={{ fontWeight: '700', color: accent }}>{label}</Text>
      </Pressable>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Text style={heading}>{w('method')}</Text>
      <View style={row}>
        {(shop
          ? (['PICKUP', 'DELIVERY'] as const)
          : reservation
            ? (['RESERVATION', 'TAKEAWAY', 'DINE_IN', 'DELIVERY'] as const)
            : (['TAKEAWAY', 'DINE_IN', 'DELIVERY'] as const)
        ).map((value) => (
          <Pill
            key={value}
            label={w(
              (
                {
                  TAKEAWAY: 'takeaway',
                  DELIVERY: 'delivery',
                  PICKUP: 'pickup',
                  DINE_IN: 'dine',
                  RESERVATION: 'reserved',
                } as const
              )[value],
            )}
            disabled={frozen}
            active={value === mode}
            choose={() => {
              if (value === mode) return;
              resetConsent();
              patch({
                mode: value,
                delivery: undefined,
                directions: '',
                schedule: undefined,
              });
            }}
          />
        ))}
      </View>
      {mode === 'DELIVERY' && (
        <Animated.View
          entering={motion ? FadeInUp.duration(175) : undefined}
          style={box}
        >
          <Text style={heading}>{w('drop')}</Text>
          {visit ? (
            <View style={{ gap: 4 }}>
              <Text style={{ color: ink, fontWeight: '600' }}>
                {visit.name}
              </Text>
              <Text style={hint}>
                {visit.point.latitude.toFixed(5)},{' '}
                {visit.point.longitude.toFixed(5)} · ±
                {Math.ceil(visit.point.accuracy ?? 0)} m
              </Text>
              {action(w('update'), locate)}
            </View>
          ) : gps === 'busy' ? (
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <ActivityIndicator color={accent} />
              <Text style={[hint, { flex: 1 }]}>{w('locating')}</Text>
            </View>
          ) : (
            <>
              <Text style={hint}>
                {gps === 'off'
                  ? t('gpsOff')
                  : gps === 'blocked'
                    ? t(Platform.OS === 'ios' ? 'blockedIos' : 'blockedAndroid')
                    : gps === 'settingsError'
                      ? t('settingsError')
                      : w('weak')}
              </Text>
              <View style={row}>
                {(gps === 'off' || gps === 'blocked') &&
                  action(
                    t(gps === 'off' ? 'enableGps' : 'appSettings'),
                    settings,
                  )}
                {action(t('retry'), locate)}
              </View>
            </>
          )}
          <Text style={heading}>{t('phone')}</Text>
          <View
            style={{
              backgroundColor: bg,
              borderRadius: 15,
              flexDirection: 'row',
              alignItems: 'center',
              paddingLeft: 14,
            }}
          >
            <Text style={{ color: muted, fontWeight: '600', fontSize: 16 }}>
              +255
            </Text>
            <TextInput
              style={[entry, { flex: 1 }]}
              accessibilityLabel={t('phone')}
              placeholderTextColor={muted}
              placeholder="7XX XXX XXX"
              keyboardType="phone-pad"
              autoComplete="tel"
              editable={!frozen}
              value={plan.phone}
              maxLength={24}
              onChangeText={(v) => patch({ phone: deliveryPhone(v) || v })}
            />
          </View>
          {!deliveryPhone(plan.phone) && (
            <Text style={hint}>{w('phoneHint')}</Text>
          )}
          <TextInput
            style={entry}
            accessibilityLabel={w('address')}
            placeholder={w('address')}
            placeholderTextColor={muted}
            maxLength={300}
            value={plan.directions}
            editable={!frozen}
            multiline
            onChangeText={(directions) => patch({ directions })}
          />
          <Text style={hint}>{w('fee')}</Text>
        </Animated.View>
      )}
      {mode === 'DINE_IN' && (
        <Animated.View
          entering={motion ? FadeInUp.duration(175) : undefined}
          style={{ gap: 10 }}
        >
          <Text style={heading}>{w('choose')}</Text>
          {tables.error ? (
            action(t('retry'), tables.retry)
          ) : !currentTables ? (
            <ActivityIndicator color={accent} />
          ) : (
            <>
              {!!plan.table && !list.some((x) => x.id === plan.table) && (
                <Text style={hint}>{w('tableError')}</Text>
              )}
              {!list.length && <Text style={hint}>{w('noTables')}</Text>}
              <View style={row}>
                {store.requires_table_for_dine_in === false && (
                  <Pill
                    active={!plan.table}
                    disabled={frozen}
                    label={w('skipTable')}
                    choose={() => patch({ table: undefined })}
                  />
                )}
                {list.map((item) => (
                  <Pill
                    key={item.id}
                    label={w('table') + ' ' + item.number}
                    active={plan.table === item.id}
                    disabled={frozen}
                    choose={() => patch({ table: item.id })}
                  />
                ))}
              </View>
            </>
          )}
        </Animated.View>
      )}
      {mode === 'RESERVATION' ? (
        <View style={box}>
          {booking.error ? (
            action(t('retry'), booking.retry)
          ) : !currentBooking ? (
            <ActivityIndicator color={accent} />
          ) : valid ? (
            <>
              <Text style={heading}>
                {new Date(currentBooking.reservation_time).toLocaleString(
                  locale,
                  {
                    timeZone: 'Africa/Dar_es_Salaam',
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  },
                )}{' '}
                EAT
              </Text>
              <Text style={hint}>{w('reserveFee')}</Text>
            </>
          ) : (
            <Text style={hint}>{w('bookingError')}</Text>
          )}
        </View>
      ) : (
        <Timing
          schedule={plan.schedule}
          now={now}
          set={(schedule) => patch({ schedule })}
          frozen={frozen}
        />
      )}
    </View>
  );
}
