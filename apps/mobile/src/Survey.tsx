import { useState, useRef, useEffect } from 'react';
import {
  Animated as Native,
  ActivityIndicator,
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { ArrowLeft, X, Check } from 'lucide-react-native';
import { Button, Language, useApp } from './AppState';
import { useResource } from './catalogResource';
import {
  type Choices,
  diets,
  radii,
  allergens,
  type Preferences,
} from './preferencesData';
import type { MessageKey } from '@chapuu/shared/i18n';

const titles = [
  'rangeTitle',
  'foodTitle',
  'drinkTitle',
  'allergyTitle',
] as const;
function ChoicePill({
  label,
  checked,
  press,
  single,
  busy,
  compact,
}: {
  label: string;
  checked: boolean;
  press: () => void;
  single: boolean;
  busy: boolean;
  compact: boolean;
}) {
  const { card, ink, dark, motion } = useApp();
  const progress = useRef(new Native.Value(checked ? 1 : 0)).current;
  useEffect(() => {
    if (!motion) {
      progress.setValue(checked ? 1 : 0);
      return;
    }
    const run = Native.spring(progress, {
      toValue: checked ? 1 : 0,
      mass: 0.6,
      damping: 14,
      stiffness: 280,
      useNativeDriver: Platform.OS !== 'web',
    });
    run.start();
    return () => run.stop();
  }, [checked, motion, progress]);
  const color = checked ? (dark ? '#0b2019' : '#f0fff9') : ink;
  return (
    <Pressable
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      onPress={press}
      disabled={busy}
      style={({ pressed }) => ({
        maxWidth: '100%',
        paddingHorizontal: compact ? 17 : 19,
        paddingVertical: 13,
        minHeight: 48,
        backgroundColor: checked ? (dark ? '#e1fff3' : '#0c503e') : card,
        borderRadius: 99,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.82 : 1,
        transform: [{ scale: pressed && motion ? 0.96 : 1 }],
      })}
    >
      <Native.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: compact ? 6 : 8,
          opacity: progress,
          transform: [
            { scale: progress },
            {
              rotate: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ['-26deg', '0deg'],
              }),
            },
          ],
        }}
      >
        <Check color={color} size={15} strokeWidth={3} />
      </Native.View>
      <Native.Text
        style={{
          transform: [{ translateX: Native.multiply(progress, 8) }],
          color,
          fontWeight: '500',
          fontSize: compact ? 15 : 16,
          lineHeight: 22,
        }}
      >
        {label}
      </Native.Text>
    </Pressable>
  );
}
type Props = {
  initial: Preferences;
  save: (p: Preferences) => Promise<void>;
  cancel?: () => void;
};
export function Survey({ initial, save, cancel }: Props) {
  const { t, bg, ink, accent, muted, motion, card, user, dark, area } =
    useApp();
  const [p, set] = useState(initial);
  const [step, advance] = useState(0);
  const [error, fail] = useState<MessageKey>();
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  const [none, mark] = useState(() => ({
    foods: !!cancel && !initial.foods.length,
    drinks: !!cancel && !initial.drinks.length,
    allergies: !!cancel && !initial.allergies.length && !initial.other_allergy,
  }));
  const [picked, pick] = useState({ distance: !!cancel, diet: !!cancel });
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 360 || fontScale > 1.15;
  const catalog = useResource<Choices>(
    area && picked.distance
      ? 'stats/billboard/?choices=1&lat=' +
          area.lat +
          '&lng=' +
          area.lng +
          '&radius=' +
          p.radius_km
      : '',
  );
  const multi = step === 1 ? 'foods' : step === 2 ? 'drinks' : 'allergies';
  const selected: string[] = p[multi];
  const options =
    multi === 'allergies'
      ? allergens.map((key) => ({ id: key, name: t(key) }))
      : catalog.data?.[multi];
  const valid =
    step === 0
      ? picked.distance && picked.diet
      : !!(
          none[multi] ||
          options?.some((c) => selected.includes(c.id)) ||
          (step === 3 && p.other_allergy.trim())
        );
  const scroll = useRef<ScrollView>(null);
  function move(next: number) {
    fail(undefined);
    scroll.current?.scrollTo({ y: 0, animated: false });
    advance(next);
  }
  function back() {
    if (busy) return;
    if (step) move(step - 1);
    else cancel?.();
  }
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!step && !cancel) return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [step, busy, cancel]);
  function toggle(key: string) {
    const items = selected.includes(key)
      ? selected.filter((k) => k !== key)
      : [...selected, key];
    set({ ...p, [multi]: items });
    mark({ ...none, [multi]: false });
    fail(undefined);
  }
  function clear() {
    set({ ...p, [multi]: [], ...(step === 3 ? { other_allergy: '' } : {}) });
    mark({ ...none, [multi]: true });
    fail(undefined);
  }
  function option(
    label: string,
    checked: boolean,
    press: () => void,
    id = label,
  ) {
    return (
      <ChoicePill
        key={id}
        label={label}
        checked={checked}
        press={press}
        single={step === 0}
        busy={busy}
        compact={compact}
      />
    );
  }
  async function next() {
    if (lock.current) return;
    if (!valid) {
      fail('chooseOne');
      return;
    }
    if (step < 3) {
      move(step + 1);
      return;
    }
    lock.current = true;
    wait(true);
    fail(undefined);
    try {
      await save({
        ...p,
        foods: p.foods.filter((id) =>
          catalog.data?.foods.some((c) => c.id === id),
        ),
        drinks: p.drinks.filter((id) =>
          catalog.data?.drinks.some((c) => c.id === id),
        ),
      });
    } catch {
      fail('saveError');
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const hint = (value: MessageKey) => (
    <Text style={{ fontSize: 15, lineHeight: 21, color: muted }}>
      {t(value)}
    </Text>
  );
  const grid = { flexDirection: 'row', flexWrap: 'wrap', gap: 9 } as const;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1, width: '100%', maxWidth: 540, alignSelf: 'center' }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          style={{
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            minHeight: 54,
          }}
        >
          {step > 0 || cancel ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(step ? 'back' : 'close')}
              disabled={busy}
              style={{ width: 40, height: 48, justifyContent: 'center' }}
              onPress={back}
            >
              {step ? <ArrowLeft color={ink} /> : <X color={ink} />}
            </Pressable>
          ) : null}
          <Text
            style={{ color: muted, flex: 1, fontSize: 14, fontWeight: '700' }}
          >
            {t('step')} {step + 1} / 4
          </Text>
          <Language />
        </View>
        <View style={{ marginHorizontal: 20, flexDirection: 'row', gap: 6 }}>
          {titles.map((key, i) => (
            <View
              key={key}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 4,
                backgroundColor: i <= step ? accent : card,
              }}
            />
          ))}
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          ref={scroll}
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 20,
            paddingVertical: 20,
            justifyContent: 'center',
          }}
        >
          <Animated.View
            key={step}
            entering={motion ? FadeInUp.duration(210) : undefined}
            style={{ gap: 16 }}
          >
            <Text
              accessibilityRole="header"
              style={{
                fontSize: compact ? 26 : 30,
                fontWeight: '800',
                color: ink,
                letterSpacing: -0.8,
              }}
            >
              {t(titles[step])}
            </Text>
            {hint(
              step === 1
                ? 'foodHint'
                : step === 2
                  ? 'drinkHint'
                  : step === 0
                    ? 'rangeHint'
                    : user
                      ? 'privacyAccount'
                      : 'privacyGuest',
            )}
            {step === 0 ? (
              <>
                <View style={grid}>
                  {radii.map((v) =>
                    option(
                      v + ' ' + t('km'),
                      picked.distance && p.radius_km === v,
                      () => {
                        if (v !== p.radius_km) {
                          set({ ...p, radius_km: v, foods: [], drinks: [] });
                          mark({ ...none, foods: false, drinks: false });
                        }
                        pick({ ...picked, distance: true });
                        fail(undefined);
                      },
                    ),
                  )}
                </View>
                <Text style={{ color: ink, fontSize: 20, fontWeight: '800' }}>
                  {t('dietTitle')}
                </Text>
                {hint('dietHint')}
                <View style={grid}>
                  {diets.map((key) =>
                    option(t(key), picked.diet && p.diet === key, () => {
                      set({ ...p, diet: key });
                      pick({ ...picked, diet: true });
                      fail(undefined);
                    }),
                  )}
                </View>
              </>
            ) : (
              <>
                <View style={grid}>
                  {!options ? (
                    catalog.error ? (
                      <Button
                        secondary
                        label={t('retry')}
                        onPress={catalog.retry}
                      />
                    ) : (
                      <ActivityIndicator color={accent} />
                    )
                  ) : options.length === 0 ? (
                    hint('noResults')
                  ) : (
                    options.map(({ id, name }) =>
                      option(name, selected.includes(id), () => toggle(id), id),
                    )
                  )}
                </View>
                <View style={{ alignItems: 'flex-start' }}>
                  {option(
                    t(step === 3 ? 'noAllergy' : 'noPref'),
                    none[multi],
                    clear,
                  )}
                </View>
                {step === 3 && (
                  <TextInput
                    accessibilityLabel={t('otherAllergy')}
                    placeholder={t('otherAllergy')}
                    value={p.other_allergy}
                    maxLength={60}
                    editable={!busy}
                    placeholderTextColor={muted}
                    style={{
                      minHeight: 52,
                      color: ink,
                      backgroundColor: card,
                      borderRadius: 16,
                      paddingHorizontal: 15,
                      fontSize: 16,
                    }}
                    onChangeText={(value) => {
                      set({ ...p, other_allergy: value });
                      mark({ ...none, allergies: false });
                      fail(undefined);
                    }}
                  />
                )}
              </>
            )}
          </Animated.View>
        </ScrollView>
        <View
          style={{
            gap: 8,
            paddingHorizontal: 20,
            paddingTop: 8,
            paddingBottom: 16,
          }}
        >
          {error && (
            <Text
              accessibilityRole="alert"
              style={{
                color: dark ? '#ffb09e' : '#a53220',
                textAlign: 'center',
              }}
            >
              {t(error)}
            </Text>
          )}
          <Button
            label={t(
              busy
                ? 'loading'
                : step === 3
                  ? cancel
                    ? 'savePrefs'
                    : 'saveEnter'
                  : 'next',
            )}
            disabled={
              busy || ((step === 1 || step === 2) && !options && !catalog.error)
            }
            onPress={next}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
