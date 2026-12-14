import agreement from '../src/agreement.json';
import { useState, useRef } from 'react';
import {
  Text,
  View,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Eye, EyeOff, Check } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Button, Language, useApp } from '../src/AppState';
import { post, authenticate } from '../src/session';
import { WEB_URL } from '../src/config';
import type { MessageKey } from '@chapuu/shared/i18n';

type Step = 'login' | 'details' | 'account' | 'help' | 'work';
const initial = {
  first_name: '',
  last_name: '',
  email: '',
  phone_number: '',
  username: '',
  password: '',
};
type Field = keyof typeof initial;
const keys: Record<Field, MessageKey> = {
  first_name: 'first',
  last_name: 'last',
  email: 'email',
  phone_number: 'phone',
  username: 'username',
  password: 'password',
};
const autocomplete = {
  first_name: 'given-name',
  last_name: 'family-name',
  email: 'email',
  phone_number: 'tel',
  username: 'username',
  password: 'current-password',
} as const;
export default function SignIn() {
  const { ink, muted, card, bg, accent, dark, t, login } = useApp();
  const errorColor = dark ? '#ffaaa1' : '#a41512';
  const router = useRouter();
  const [reading, read] = useState(false);
  const [reviewed, review] = useState(false);
  const [step, go] = useState<Step>('login'),
    [form, set] = useState(initial),
    [busy, wait] = useState(false);
  const [error, warn] = useState(''),
    [invalid, flag] = useState<Field[]>([]),
    [accept, agree] = useState(false),
    [visible, reveal] = useState(false);
  const scroll = useRef<ScrollView>(null),
    lock = useRef(false);
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));
  function move(next: Step) {
    warn('');
    flag([]);
    reveal(false);
    go(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function back() {
    if (step === 'login') exit();
    else move(step === 'account' ? 'details' : 'login');
  }
  const fields: Field[] =
    step === 'details'
      ? ['first_name', 'last_name', 'email', 'phone_number']
      : step === 'help'
        ? ['username']
        : step === 'work'
          ? []
          : ['username', 'password'];
  const clean = (key: Field) =>
    key === 'password' ? form.password : form[key].trim();
  function url(link: string) {
    Linking.openURL(link).catch(() => warn(t('offline')));
  }
  async function submit() {
    if (lock.current) return;
    if (step === 'work') {
      move('login');
      return;
    }
    if (step === 'help') {
      url(
        'mailto:support@chapuu.co.tz?subject=Chapuu&body=' +
          encodeURIComponent(
            t('draft') + '\n' + t('username') + ' ' + clean('username'),
          ),
      );
      return;
    }
    const bad = fields.filter(
      (k) =>
        !clean(k) ||
        (k === 'email' && !/^\S+@\S+\.\S+$/.test(clean(k))) ||
        (k === 'phone_number' &&
          !/^\+?\d{7,15}$/.test(clean(k).replace(/[\s()-]/g, ''))) ||
        (k === 'password' && step === 'account' && form.password.length < 8),
    );
    if (bad.length || (step === 'account' && !accept)) {
      flag(bad);
      warn(t('required'));
      return;
    }
    if (step === 'details') {
      move('account');
      return;
    }
    lock.current = true;
    wait(true);
    warn('');
    let created = false;
    try {
      if (step === 'account') {
        const response = await post('register/', {
          first_name: clean('first_name'),
          last_name: clean('last_name'),
          username: clean('username'),
          phone_number: clean('phone_number').replace(/[\s()-]/g, ''),
          email: clean('email'),
          password: form.password,
          accepted_liability_policy: true,
        });
        if (!response.ok) {
          const messages = await response.json().catch(() => ({}));
          const errors = (Object.keys(initial) as Field[]).filter(
            (k) => messages[k],
          );
          if (errors.some((k) => !fields.includes(k))) move('details');
          flag(errors);
          warn(t('required') + ' ' + errors.map((k) => t(keys[k])).join(', '));
          return;
        }
        created = true;
      }
      const auth = await authenticate(clean('username'), form.password);
      if (!auth) {
        if (created) move('login');
        warn(t(created ? 'registered' : 'wrong'));
        return;
      }
      if (auth.work) {
        set(initial);
        move('work');
        return;
      }
      login(auth.user);
      exit();
    } catch {
      if (created) move('login');
      warn(t(created ? 'registered' : 'offline'));
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  const link = (key: MessageKey, action: () => void) => (
    <Pressable
      disabled={busy}
      accessibilityRole="button"
      onPress={action}
      style={{ paddingVertical: 13, minHeight: 44, alignSelf: 'center' }}
    >
      <Text style={{ fontWeight: '600', color: accent, textAlign: 'center' }}>
        {t(key)}
      </Text>
    </Pressable>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: 24,
            gap: 16,
            maxWidth: 530,
            width: '100%',
            alignSelf: 'center',
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Pressable
              disabled={busy}
              style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
              accessibilityLabel={t('back')}
              onPress={back}
            >
              <ArrowLeft color={ink} />
            </Pressable>
            <Language />
          </View>
          <Text
            accessibilityRole="header"
            style={{ fontSize: 30, fontWeight: '800', color: ink }}
          >
            {t(
              step === 'login'
                ? 'welcome'
                : step === 'work'
                  ? 'work'
                  : step === 'help'
                    ? 'forgot'
                    : 'create',
            )}
          </Text>
          <Text style={{ color: muted, fontSize: 16, lineHeight: 24 }}>
            {step === 'login'
              ? t('loginIntro')
              : step === 'help'
                ? t('recovery') + ' support@chapuu.co.tz'
                : step === 'details'
                  ? '1 / 2'
                  : step === 'account'
                    ? '2 / 2'
                    : ''}
          </Text>
          {fields.map((k) => (
            <View key={k} style={{ gap: 7 }}>
              <Text
                style={{
                  color: invalid.includes(k) ? errorColor : ink,
                  fontWeight: '600',
                }}
              >
                {t(keys[k])}
                {k === 'password' && step === 'account' ? ' · 8+' : ''}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderRadius: 16,
                  backgroundColor: card,
                }}
              >
                <TextInput
                  editable={!busy}
                  accessibilityLabel={t(keys[k])}
                  autoCapitalize={k.endsWith('_name') ? 'words' : 'none'}
                  autoCorrect={false}
                  keyboardType={
                    k === 'email'
                      ? 'email-address'
                      : k === 'phone_number'
                        ? 'phone-pad'
                        : 'default'
                  }
                  autoComplete={
                    k === 'password' && step === 'account'
                      ? 'new-password'
                      : autocomplete[k]
                  }
                  secureTextEntry={k === 'password' && !visible}
                  value={form[k]}
                  onChangeText={(v) => {
                    set({ ...form, [k]: v });
                    flag(invalid.filter((x) => x !== k));
                  }}
                  style={{
                    flex: 1,
                    minHeight: 52,
                    paddingHorizontal: 16,
                    color: ink,
                    fontSize: 16,
                  }}
                />
                {k === 'password' && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t(visible ? 'hide' : 'show')}
                    onPress={() => reveal(!visible)}
                    style={{ padding: 14 }}
                  >
                    {visible ? (
                      <EyeOff color={muted} size={21} />
                    ) : (
                      <Eye color={muted} size={21} />
                    )}
                  </Pressable>
                )}
              </View>
            </View>
          ))}
          {step === 'account' && (
            <View>
              {link('terms', () => read(true))}
              <Modal
                visible={reading}
                animationType="fade"
                onRequestClose={() => read(false)}
              >
                <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => read(false)}
                    style={{ padding: 20 }}
                  >
                    <Text style={{ fontWeight: '700', color: accent }}>
                      {t('back')}
                    </Text>
                  </Pressable>
                  <ScrollView contentContainerStyle={{ gap: 18, padding: 20 }}>
                    <Text
                      accessibilityRole="header"
                      style={{ color: ink, fontWeight: '800', fontSize: 24 }}
                    >
                      Terms &amp; Mutual Liability Policy
                    </Text>
                    {agreement.map(([title, ...lines]) => (
                      <View style={{ gap: 10 }} key={title}>
                        <Text
                          accessibilityRole="header"
                          style={{
                            color: ink,
                            fontWeight: '700',
                            fontSize: 18,
                          }}
                        >
                          {title}
                        </Text>
                        {lines.map((line) => (
                          <Text
                            key={line}
                            style={{ color: ink, lineHeight: 24, fontSize: 16 }}
                          >
                            {line}
                          </Text>
                        ))}
                      </View>
                    ))}
                    <Button
                      label={t('next')}
                      onPress={() => {
                        review(true);
                        read(false);
                      }}
                    />
                  </ScrollView>
                </SafeAreaView>
              </Modal>
              <Pressable
                disabled={busy}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: accept }}
                onPress={() => (reviewed ? agree(!accept) : read(true))}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 52,
                }}
              >
                <View
                  style={{
                    height: 24,
                    width: 24,
                    borderRadius: 6,
                    borderColor: accent,
                    borderWidth: 2,
                  }}
                >
                  {accept && <Check color={accent} size={20} />}
                </View>
                <Text style={{ flex: 1, color: ink }}>{t('accept')}</Text>
              </Pressable>
            </View>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: errorColor }}>
              {error}
            </Text>
          )}
          <Button
            disabled={busy}
            label={
              busy
                ? '…'
                : t(
                    step === 'login'
                      ? 'signIn'
                      : step === 'details'
                        ? 'next'
                        : step === 'account'
                          ? 'create'
                          : step === 'work'
                            ? 'switch'
                            : 'emailHelp',
                  )
            }
            onPress={submit}
          />
          {step === 'login' && (
            <>
              <Button
                secondary
                label={t('create')}
                disabled={busy}
                onPress={() => {
                  set(initial);
                  move('details');
                }}
              />
              {link('forgot', () => {
                set({ ...form, password: '' });
                move('help');
              })}
            </>
          )}
          {step === 'work' && link('dashboard', () => url(WEB_URL + 'login'))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
