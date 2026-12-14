import { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, X } from 'lucide-react-native';
import { Help } from './Help';
import { useSavedCount } from './CardActions';
import { useResource } from './catalogResource';
import { Avatar } from './Avatar';
import { useRouter } from 'expo-router';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import { Button, Language, useApp } from './AppState';

import { apiFetch, type Customer } from './session';
import { usePreferences } from './PreferencesGate';
import type { useAlerts } from './alerts';
import agreement from './agreement.json';
const row = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
type Props = {
  orders: () => void;
  book: () => void;
  favorites: () => void;
  alerts: ReturnType<typeof useAlerts>;
};
export function Account({ orders, book, favorites, alerts }: Props) {
  const {
    bg,
    ink,
    card,
    muted,
    accent,
    t,
    user,
    logout,
    locale,
    motion,
    theme,
    setTheme,
    currency,
    setCurrency,
  } = useApp();
  const { prefs, edit } = usePreferences();
  const nav = useRouter();
  const [page, show] = useState<
    | 'changeDetails'
    | 'alertsTitle'
    | 'accountHelp'
    | 'terms'
    | 'appearance'
    | 'displayCurrency'
    | null
  >(null);
  const saved = useSavedCount();
  const { data: history } = useResource<
    { count?: number; results?: unknown[] } | unknown[]
  >(user ? 'orders/?page_size=1' : '', true);
  const text = { color: ink, fontSize: 16, fontWeight: '600' } as const;
  const small = { color: muted, fontSize: 14, lineHeight: 20 };
  const group = {
    backgroundColor: card,
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 5,
  };

  const link = (title: string, action: () => void, value?: string) => (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={({ pressed }) => [
        row,
        { minHeight: 54, opacity: pressed ? 0.68 : 1, paddingVertical: 8 },
      ]}
    >
      <Text style={[text, { flex: 1 }]}>{title}</Text>
      {!!value && (
        <Text style={[small, { maxWidth: '45%', textAlign: 'right' }]}>
          {value}
        </Text>
      )}
      <ChevronRight color={muted} size={18} />
    </Pressable>
  );
  const close = () => {
    currency.open(false);
    show(null);
  };
  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 32,
        gap: 16,
        width: '100%',
        alignSelf: 'center',
        maxWidth: 550,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontWeight: '800', fontSize: 27, color: ink }}
      >
        {t(user ? 'myAccount' : 'guestTitle')}
      </Text>
      {user ? (
        <>
          <View style={[group, { paddingVertical: 17, gap: 12 }]}>
            <View style={row}>
              <Avatar user={user} size={58} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[text, { fontSize: 19 }]}>
                  {[user.first_name, user.last_name]
                    .filter(Boolean)
                    .join(' ') || user.username}
                </Text>
                {user.loyalty_points != null && (
                  <Text style={{ color: accent, fontWeight: '600' }}>
                    {user.loyalty_points.toLocaleString(locale)} {t('myPoints')}
                  </Text>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => show('changeDetails')}
                style={{
                  minHeight: 44,
                  justifyContent: 'center',
                  maxWidth: '32%',
                }}
              >
                <Text style={{ color: accent, fontWeight: '700' }}>
                  {t('changeDetails')}
                </Text>
              </Pressable>
            </View>
            {!!user.review_display_name && (
              <View
                style={[
                  row,
                  {
                    paddingTop: 12,
                    borderTopWidth: 1,
                    borderColor: muted + '38',
                  },
                ]}
              >
                <Text style={[small, { flex: 1 }]}>{t('reviewDisplay')}</Text>
                <Text style={[text, { flexShrink: 1 }]}>
                  {user.review_display_name}
                </Text>
              </View>
            )}
          </View>
          <View style={group}>
            {link(
              t('orders'),
              orders,
              (Array.isArray(history)
                ? history.length
                : (history?.count ?? history?.results?.length)
              )?.toLocaleString(locale),
            )}
            {link(t('myBookings'), book)}
            {link(t('favorites'), favorites, String(saved))}
            {link(
              t('alertsTitle'),
              () => show('alertsTitle'),
              t(alerts.mode === 'on' ? 'alertsOn' : 'alertsOff'),
            )}
          </View>
        </>
      ) : (
        <>
          <Text style={small}>{t('guestIntro')}</Text>
          <Button label={t('signIn')} onPress={() => nav.push('/sign-in')} />
        </>
      )}
      <View style={group}>
        {link(
          t('prefLabel'),
          edit,
          prefs.radius_km + ' ' + t('km') + ' · ' + t(prefs.diet),
        )}
        <View style={[row, { minHeight: 54, justifyContent: 'space-between' }]}>
          <Text style={text}>{t('language')}</Text>
          <Language />
        </View>
        {link(
          t('displayCurrency'),
          () => {
            currency.open(true);
            show('displayCurrency');
          },
          currency.code,
        )}
        {link(
          t('appearance'),
          () => show('appearance'),
          t(
            theme === 'auto'
              ? 'systemStyle'
              : theme === 'dark'
                ? 'nightStyle'
                : 'dayStyle',
          ),
        )}
      </View>
      <View style={group}>
        {link(t('accountHelp'), () => show('accountHelp'))}
        {link(t('terms'), () => show('terms'))}
      </View>
      {user && (
        <Button secondary label={t('signOut')} onPress={() => void logout()} />
      )}
      {page && (
        <Modal
          visible
          presentationStyle="pageSheet"
          onRequestClose={close}
          animationType={motion ? 'slide' : 'none'}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={{ flex: 1 }}
            >
              <View style={[row, { paddingHorizontal: 20, minHeight: 66 }]}>
                <Text
                  accessibilityRole="header"
                  style={[text, { fontSize: 21, flex: 1 }]}
                >
                  {t(page)}
                </Text>
                <Pressable
                  accessibilityLabel={t('close')}
                  accessibilityRole="button"
                  onPress={close}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: card,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X color={ink} size={20} />
                </Pressable>
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  gap: 18,
                  padding: 20,
                  paddingBottom: 34,
                  width: '100%',
                  maxWidth: 550,
                  alignSelf: 'center',
                }}
              >
                {page === 'changeDetails' && user && (
                  <EditProfile user={user} close={close} />
                )}
                {page === 'displayCurrency' && (
                  <>
                    <Text style={small}>{t('displayHint')}</Text>
                    {[
                      ['auto', t('currencyAuto') + ' · ' + currency.local],
                      ...currency.options.map(([, , code, symbol]) => [
                        code,
                        code === symbol ? code : code + ' · ' + symbol,
                      ]),
                    ].map(([code, label]) => (
                      <Pressable
                        key={code}
                        accessibilityRole="radio"
                        accessibilityState={{
                          checked: currency.choice === code,
                        }}
                        onPress={() => setCurrency(code)}
                        style={[group, row, { minHeight: 56 }]}
                      >
                        <Text
                          style={[
                            text,
                            {
                              flex: 1,
                              color: code === currency.choice ? accent : ink,
                            },
                          ]}
                        >
                          {label}
                        </Text>
                        {currency.choice === code && (
                          <Text style={{ color: accent, fontSize: 18 }}>✓</Text>
                        )}
                      </Pressable>
                    ))}
                    {currency.unavailable && (
                      <Text style={small}>{t('currencyMissing')}</Text>
                    )}
                    {currency.refreshing ? (
                      <ActivityIndicator color={accent} />
                    ) : currency.error ? (
                      <Button
                        label={t('retry')}
                        secondary
                        onPress={currency.retry}
                      />
                    ) : currency.date ? (
                      <Text style={small}>
                        {t('ratesOn')} · {currency.date}
                      </Text>
                    ) : null}
                  </>
                )}
                {page === 'appearance' &&
                  (['auto', 'light', 'dark'] as const).map((key) => (
                    <Button
                      key={key}
                      secondary={theme !== key}
                      label={t(
                        key === 'auto'
                          ? 'systemStyle'
                          : key === 'dark'
                            ? 'nightStyle'
                            : 'dayStyle',
                      )}
                      onPress={() => setTheme(key)}
                    />
                  ))}
                {page === 'alertsTitle' && (
                  <>
                    <Text style={small}>{t('localAlerts')}</Text>
                    {(alerts.mode === 'blocked' ||
                      alerts.mode === 'failed') && (
                      <Text accessibilityRole="alert" style={small}>
                        {t(
                          alerts.mode === 'blocked'
                            ? 'alertDenied'
                            : 'actionFailed',
                        )}
                      </Text>
                    )}
                    <Button
                      label={t(
                        alerts.mode === 'on'
                          ? 'disableAlerts'
                          : alerts.mode === 'blocked'
                            ? 'openSettings'
                            : 'enableAlerts',
                      )}
                      disabled={alerts.busy}
                      onPress={alerts.toggle}
                    />
                  </>
                )}
                {page === 'terms' &&
                  agreement.map(([title, ...lines]) => (
                    <View key={title} style={{ gap: 8 }}>
                      <Text style={text}>{title}</Text>
                      <Text
                        style={{ fontSize: 16, lineHeight: 24, color: ink }}
                      >
                        {lines.join('\n')}
                      </Text>
                    </View>
                  ))}
                {page === 'accountHelp' && <Help />}
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>
      )}
    </ScrollView>
  );
}
function EditProfile({ user, close }: { user: Customer; close: () => void }) {
  const { t, ink, card, login, muted, accent } = useApp();
  const [values, change] = useState({
    first_name: user.first_name,
    last_name: user.last_name || '',
    email: user.email || '',
    phone_number: user.phone_number || '',
  });
  const [busy, wait] = useState(false),
    [error, fail] = useState(false),
    [photo, setPhoto] = useState<string>();
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(
    () => () => {
      if (photo)
        try {
          new File(photo).delete();
        } catch {}
    },
    [photo],
  );
  async function choose() {
    wait(true);
    fail(false);
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
      });
      if (result.canceled || !live.current) return;
      const src = result.assets[0];
      if (!src.width || !src.height || src.width * src.height > 36000000)
        throw Error();
      const jpeg = await manipulateAsync(
        src.uri,
        src.width > 640 ? [{ resize: { width: 640 } }] : [],
        { compress: 0.83, format: SaveFormat.JPEG },
      );
      if (jpeg.uri === src.uri) throw Error();
      if (live.current) setPhoto(jpeg.uri);
      else new File(jpeg.uri).delete();
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  async function save() {
    const fields = {
      ...values,
      phone_number: values.phone_number.replace(/[\s()-]/g, ''),
    };
    if (
      !fields.first_name.trim() ||
      !fields.last_name.trim() ||
      !/^\S+@\S+\.\S+$/.test(fields.email.trim()) ||
      !/^\+?\d{7,15}$/.test(fields.phone_number)
    ) {
      fail(true);
      return;
    }
    wait(true);
    fail(false);
    try {
      const body = new FormData();
      for (const [key, value] of Object.entries(fields))
        body.append(key, value.trim());
      if (photo)
        body.append('profile_picture', {
          uri: photo,
          name: 'avatar.jpg',
          type: 'image/jpeg',
        } as unknown as Blob);
      const res = await apiFetch('auth/users/me/', { method: 'PATCH', body });
      if (!res.ok) throw Error();
      const profile = await res.json();
      if (profile.public_id !== user.public_id || profile.role !== 'CUSTOMER')
        throw Error();
      if (live.current) {
        login(profile);
        close();
      }
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={choose}
        style={{
          alignSelf: 'center',
          alignItems: 'center',
          gap: 8,
          minHeight: 44,
          justifyContent: 'center',
        }}
      >
        <Avatar user={user} size={76} preview={photo} />
        <Text style={{ fontSize: 16, color: accent, fontWeight: '600' }}>
          {t('chooseAvatar')}
        </Text>
      </Pressable>
      {(
        [
          ['first_name', 'first', 'given-name'],
          ['last_name', 'last', 'family-name'],
          ['email', 'email', 'email'],
          ['phone_number', 'phone', 'tel'],
        ] as const
      ).map(([key, label, auto]) => (
        <View style={{ gap: 7 }} key={key}>
          <Text style={{ color: ink, fontWeight: '600' }}>{t(label)}</Text>
          <TextInput
            accessibilityLabel={t(label)}
            editable={!busy}
            autoComplete={auto}
            autoCapitalize={
              auto === 'email' || auto === 'tel' ? 'none' : 'words'
            }
            keyboardType={
              auto === 'tel'
                ? 'phone-pad'
                : auto === 'email'
                  ? 'email-address'
                  : 'default'
            }
            value={values[key]}
            onChangeText={(v) => change({ ...values, [key]: v })}
            style={{
              backgroundColor: card,
              color: ink,
              borderRadius: 16,
              paddingHorizontal: 15,
              minHeight: 50,
              fontSize: 16,
            }}
          />
        </View>
      ))}
      <Text style={{ color: muted }}>
        {t('reviewDisplay')} · {values.first_name.trim().split(/\s+/)[0]}{' '}
        {values.last_name.trim().slice(0, 1).toUpperCase()}.
      </Text>
      {error && (
        <Text accessibilityRole="alert" style={{ color: muted }}>
          {t('accountProblem')}
        </Text>
      )}
      <Button
        disabled={busy}
        label={t(busy ? 'loading' : 'updateAccount')}
        onPress={save}
      />
    </>
  );
}
