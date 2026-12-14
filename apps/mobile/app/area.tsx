import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  Easing,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, MapPin, MapPinOff } from 'lucide-react-native';
import * as Location from 'expo-location';
import { type Area, useApp, Button, Language } from '../src/AppState';
import { resolveArea, type Fix } from '../src/location';

const native = Platform.OS !== 'web';
type Stage = 'locating' | 'found' | 'denied' | 'blocked' | 'off' | 'failed';
function Beacon({ stage }: { stage: Stage }) {
  const { motion, dark, card, muted } = useApp();
  const wave = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const found = stage === 'found',
    searching = stage === 'locating',
    active = found || searching;
  useEffect(() => {
    if (!motion) return;
    if (searching) {
      const ripple = Animated.loop(
        Animated.timing(wave, {
          toValue: 1,
          duration: 1750,
          easing: Easing.out(Easing.quad),
          useNativeDriver: native,
        }),
      );
      ripple.start();
      return () => {
        ripple.stop();
        wave.setValue(0);
      };
    }
    if (found) {
      scale.setValue(0.76);
      const settle = Animated.spring(scale, {
        toValue: 1,
        damping: 12,
        stiffness: 205,
        mass: 0.65,
        useNativeDriver: native,
      });
      settle.start();
      return () => settle.stop();
    }
  }, [motion, searching, found, wave, scale]);
  const green = dark ? '#4de5b4' : '#00986b';
  const Icon = found ? Check : searching ? MapPin : MapPinOff;
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: 248, alignItems: 'center', justifyContent: 'center' }}
    >
      {[222, 166, 122].map((size, i) => (
        <View
          key={size}
          style={{
            position: 'absolute',
            height: size,
            width: size,
            borderRadius: size / 2,
            borderWidth: 1.5,
            borderColor: active ? green : muted,
            opacity: 0.1 + 0.075 * i,
            backgroundColor: active ? green + '22' : 'transparent',
          }}
        />
      ))}
      {searching && motion && (
        <Animated.View
          style={{
            position: 'absolute',
            height: 106,
            width: 106,
            borderRadius: 53,
            borderColor: green,
            borderWidth: 2,
            opacity: wave.interpolate({
              inputRange: [0, 1],
              outputRange: [0.75, 0],
            }),
            transform: [
              {
                scale: wave.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 2.3],
                }),
              },
            ],
          }}
        />
      )}
      <Animated.View
        style={{
          height: 84,
          width: 84,
          borderRadius: 42,
          backgroundColor: active ? green : card,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale }],
        }}
      >
        <Icon
          size={38}
          strokeWidth={found ? 3 : 2}
          color={active ? (dark ? '#082820' : '#fff') : muted}
        />
      </Animated.View>
    </View>
  );
}
export default function AreaScreen() {
  const { t, setArea, ink, bg, muted, motion, card, accent } = useApp();
  const [stage, show] = useState<Stage>('locating');
  const [place, name] = useState('');
  const [attempt, again] = useState(0);
  const [settingsError, failSettings] = useState(false);
  const ios = Platform.OS === 'ios';
  const canPrompt = useRef(true);
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const short = height < 660;
  const busy = stage === 'locating' || stage === 'found';
  const close = () =>
    router.canGoBack() ? router.back() : router.replace('/');
  function retry() {
    canPrompt.current = true;
    refresh();
  }
  function refresh() {
    failSettings(false);
    show('locating');
    again((n) => n + 1);
  }
  useEffect(() => {
    if (busy) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        // Recheck settings without re-prompting someone who already declined.
        canPrompt.current = stage === 'off';
        refresh();
      }
    });
    return () => sub.remove();
  }, [stage, busy]);
  const actions = useRef({ close, setArea, motion, t });
  actions.current = { close, setArea, motion, t };
  useEffect(() => {
    let disposed = false,
      handle: ReturnType<typeof setTimeout> | undefined;
    async function locate() {
      try {
        const enabled = await Location.hasServicesEnabledAsync();
        if (disposed) return;
        if (!enabled) {
          show('off');
          return;
        }
        const previous = await Location.getForegroundPermissionsAsync();
        if (disposed) return;
        const permission =
          previous.granted || !previous.canAskAgain || !canPrompt.current
            ? previous
            : await Location.requestForegroundPermissionsAsync();
        if (disposed) return;
        if (!permission.granted) {
          show(permission.canAskAgain ? 'denied' : 'blocked');
          return;
        }
        let countryCode: string | undefined;
        const result = await resolveArea(
          async () =>
            (
              await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.Balanced,
              })
            ).coords as Fix,
          async (coords) => {
            const [addr] = await Location.reverseGeocodeAsync(coords);
            countryCode = addr?.isoCountryCode ?? undefined;
            return (
              addr?.district ||
              addr?.subregion ||
              addr?.city ||
              addr?.region ||
              ''
            );
          },
        );
        if (disposed) return;
        const area: Area = {
          countryCode,
          ...result,
          name: result.name || actions.current.t('nearby'),
        };
        name(area.name);
        show('found');
        handle = setTimeout(
          () => {
            if (disposed) return;
            const action = actions.current;
            action.setArea(area);
            action.close();
          },
          actions.current.motion ? 950 : 450,
        );
      } catch {
        if (disposed) return;
        const enabled = await Location.hasServicesEnabledAsync().catch(
          () => true,
        );
        if (!disposed) show(enabled ? 'failed' : 'off');
      }
    }
    // Defer the permission request through React's development effect replay.
    const start = setTimeout(locate, 0);
    return () => {
      disposed = true;
      clearTimeout(start);
      clearTimeout(handle);
    };
  }, [attempt]);
  async function settings() {
    try {
      if (stage === 'off' && !ios)
        await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      else await Linking.openSettings();
    } catch {
      if (stage === 'denied') show('blocked');
      failSettings(true);
    }
  }
  const guide =
    stage === 'off'
      ? [
          t(ios ? 'systemIos' : 'systemAndroid'),
          t(ios ? 'switchIos' : 'switchAndroid'),
        ]
      : stage === 'blocked'
        ? [
            t(ios ? 'blockedIos' : 'blockedAndroid'),
            t(ios ? 'accessIos' : 'accessAndroid'),
          ]
        : null;
  const heading =
    stage === 'locating'
      ? 'locating'
      : stage === 'found'
        ? 'found'
        : stage === 'off'
          ? 'gpsOff'
          : stage === 'blocked'
            ? 'blockedTitle'
            : stage === 'denied'
              ? 'needLocation'
              : 'noFix';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          width: '100%',
          alignSelf: 'center',
          maxWidth: 500,
          paddingHorizontal: 24,
          paddingTop: short ? 0 : 8,
          paddingBottom: short ? 12 : 22,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('back')}
            style={{ height: 48, width: 48, justifyContent: 'center' }}
            onPress={close}
          >
            <ArrowLeft color={ink} size={24} />
          </Pressable>
          <Language />
        </View>
        <View
          style={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingVertical: short ? 8 : 18,
            gap: short ? 8 : 12,
          }}
        >
          {guide ? (
            <View
              style={{
                height: short ? 56 : height < 700 ? 90 : 158,
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <View
                style={{
                  width: short ? 52 : 80,
                  height: short ? 52 : 80,
                  borderRadius: 40,
                  backgroundColor: accent + '18',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MapPinOff size={short ? 26 : 34} color={accent} />
              </View>
            </View>
          ) : (
            <Beacon stage={stage} />
          )}

          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={{
              fontSize: short ? 25 : width < 365 ? 28 : 31,
              fontWeight: '800',
              color: ink,
              letterSpacing: -0.65,
              textAlign: 'center',
            }}
          >
            {t(heading)}
          </Text>
          {guide && (
            <View
              style={{
                padding: short ? 12 : 16,
                gap: short ? 10 : 16,
                marginVertical: 6,
                borderRadius: 22,
                backgroundColor: card,
              }}
            >
              {guide.map((tip, i) => (
                <View
                  key={i}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      height: 28,
                      width: 28,
                      borderRadius: 14,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: accent + '1C',
                    }}
                  >
                    <Text style={{ color: accent, fontWeight: '700' }}>
                      {i + 1}
                    </Text>
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      color: ink,
                      fontSize: 16,
                      lineHeight: 23,
                    }}
                  >
                    {tip}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <Text
            style={{
              color: muted,
              fontSize: 16,
              lineHeight: 24,
              textAlign: 'center',
              paddingHorizontal: 8,
            }}
          >
            {stage === 'found'
              ? place
              : t(
                  guide
                    ? 'returnHere'
                    : stage === 'locating'
                      ? 'locatingHint'
                      : stage === 'denied'
                        ? 'permissionHint'
                        : 'fixHint',
                )}
          </Text>
        </View>
        {busy ? (
          <View style={{ height: 54 }} />
        ) : (
          <View style={{ gap: 10 }}>
            {settingsError && (
              <Text
                accessibilityRole="alert"
                style={{ color: ink, textAlign: 'center', lineHeight: 22 }}
              >
                {t('settingsError')}
              </Text>
            )}
            {stage === 'off' || stage === 'blocked' ? (
              <>
                {!(ios && stage === 'off') && (
                  <Button
                    label={t(stage === 'blocked' ? 'appSettings' : 'enableGps')}
                    onPress={settings}
                  />
                )}
                <Button
                  secondary={!(ios && stage === 'off')}
                  label={t('retry')}
                  onPress={retry}
                />
              </>
            ) : (
              <>
                <Button
                  label={t(stage === 'denied' ? 'allowGps' : 'retry')}
                  onPress={retry}
                />
                {stage === 'denied' && (
                  <Button
                    label={t('appSettings')}
                    secondary
                    onPress={settings}
                  />
                )}
              </>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
