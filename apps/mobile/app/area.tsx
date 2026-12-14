import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  View,
  Text,
  Pressable,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LocateFixed, MapPin, X } from 'lucide-react-native';
import * as Location from 'expo-location';
import { type Area, useApp, Button } from '../src/AppState';

// Local suggestions work offline. Only store approximate coordinates for browsing.
const areas: Area[] = [
  { name: 'Ubungo', lat: -6.793, lng: 39.211 },
  { name: 'Kinondoni', lat: -6.778, lng: 39.262 },
  { name: 'Ilala', lat: -6.831, lng: 39.256 },
  { name: 'Masaki', lat: -6.745, lng: 39.279 },
  { name: 'Mikocheni', lat: -6.762, lng: 39.239 },
  { name: 'Kariakoo', lat: -6.821, lng: 39.274 },
  { name: 'Mbezi Beach', lat: -6.693, lng: 39.217 },
  { name: 'Temeke', lat: -6.867, lng: 39.262 },
  { name: 'Arusha', lat: -3.386, lng: 36.683 },
  { name: 'Dodoma', lat: -6.163, lng: 35.752 },
  { name: 'Mwanza', lat: -2.516, lng: 32.917 },
  { name: 'Zanzibar', lat: -6.165, lng: 39.202 },
];
export default function AreaScreen() {
  const { t, area, setArea, ink, card, bg, muted, accent } = useApp();
  const [candidate, choose] = useState(area);
  const [q, query] = useState('');
  const [busy, wait] = useState(false),
    [failed, fail] = useState(false);
  const { intro } = useLocalSearchParams();
  const router = useRouter();
  const close = () =>
    router.canGoBack() ? router.back() : router.replace('/');
  const finish = (choice: Area | null) => {
    setArea(choice);
    close();
  };
  const matches = areas.filter((a) =>
    a.name.toLowerCase().includes(q.trim().toLowerCase()),
  );
  async function locate() {
    if (busy) return;
    wait(true);
    fail(false);
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted)
        throw Error();
      const result = await Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
        new Promise<never>((_, reject) => setTimeout(reject, 10000)),
      ]);
      const lat = +result.coords.latitude.toFixed(2),
        lng = +result.coords.longitude.toFixed(2);
      choose({ name: lat + ', ' + lng, lat, lng });
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: 22, gap: 14 }}
        >
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            style={{ alignSelf: 'flex-end', padding: 10 }}
          >
            <X color={ink} />
          </Pressable>
          <Text
            accessibilityRole="header"
            style={{ fontSize: 28, fontWeight: '800', color: ink }}
          >
            {t('areaTitle')}
          </Text>
          <TextInput
            placeholder={t('searchArea')}
            accessibilityLabel={t('searchArea')}
            value={q}
            onChangeText={query}
            placeholderTextColor={muted}
            style={{
              backgroundColor: card,
              color: ink,
              borderRadius: 26,
              paddingHorizontal: 18,
              minHeight: 52,
              fontSize: 16,
            }}
          />
          <Pressable
            disabled={busy}
            accessibilityRole="button"
            onPress={locate}
            style={{
              flexDirection: 'row',
              gap: 10,
              alignItems: 'center',
              minHeight: 44,
            }}
          >
            {busy ? (
              <ActivityIndicator color={accent} />
            ) : (
              <LocateFixed color={accent} />
            )}
            <Text style={{ color: accent, fontWeight: '700' }}>
              {t('location')}
            </Text>
          </Pressable>
          {failed && (
            <Text accessibilityRole="alert" style={{ color: muted }}>
              {t('locationFailed')}
            </Text>
          )}
          {matches.map((a) => (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: a.name === candidate?.name }}
              key={a.name}
              disabled={busy}
              onPress={() => choose(a)}
              style={{
                flexDirection: 'row',
                gap: 12,
                paddingHorizontal: 12,
                alignItems: 'center',
                minHeight: 50,
                borderRadius: 16,
                backgroundColor: a.name === candidate?.name ? card : bg,
              }}
            >
              <MapPin size={18} color={muted} />
              <Text style={{ color: ink, fontSize: 16 }}>{a.name}</Text>
            </Pressable>
          ))}
          {!matches.length && (
            <Text style={{ color: muted }}>{t('noResults')}</Text>
          )}
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingBottom: 12, gap: 8 }}>
          {candidate && (
            <Button
              disabled={busy}
              label={t('confirm') + ' · ' + candidate.name}
              onPress={() => finish(candidate)}
            />
          )}
          <Button
            secondary
            label={intro ? t('skip') : t('all')}
            onPress={() => finish(null)}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
