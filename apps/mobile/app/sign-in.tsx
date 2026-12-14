import agreement from '../src/agreement.json';
import { useState, useRef, useEffect } from 'react';
import {
  Text,
  View,
  TextInput,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  useWindowDimensions,
  BackHandler,
  Modal,
  Platform,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Eye, EyeOff, Check } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Button, Language, Brand, useApp } from '../src/AppState';
import { post, authenticate } from '../src/session';
import { WEB_URL } from '../src/config';
import type { MessageKey } from '@chapuu/shared/i18n';

import { useResource } from '../src/catalogResource';
import { supportEmail } from '../src/Help';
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
  const { ink, muted, card, bg, accent, dark, t, login, area, motion } =
    useApp();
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
    Keyboard.dismiss();
    setFocus(null);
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
  const { data: contacts, refreshing: contactLoading } = useResource<{
    support_email?: string;
  }>(step === 'help' ? 'system-support/' : '');
  const contact = supportEmail(contacts);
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
        'mailto:' +
          contact +
          '?subject=Chapuu&body=' +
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
      if (!bad.length) warn(t('checkTerms'));
      else {
        warn('');
        inputs.current[bad[0]]?.focus();
      }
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
      if (!area) router.replace('/area');
      else exit();
    } catch {
      if (created) move('login');
      warn(t(created ? 'registered' : 'offline'));
    } finally {
      lock.current = false;
      wait(false);
    }
  }

  const [focus, setFocus] = useState<Field | null>(null);
  const inputs = useRef<Partial<Record<Field, TextInput | null>>>({});
  const signingUp = step === 'account' || step === 'details';
  const stepOne = step === 'details';
  const title = t(
    step === 'login'
      ? 'welcome'
      : step === 'work'
        ? 'work'
        : step === 'help'
          ? 'forgot'
          : step === 'details'
            ? 'create'
            : 'secureAccount',
  );
  const { height, width } = useWindowDimensions();
  const compact = height < 710 || width < 356;
  const [keyboard, updateKeyboard] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', () =>
      updateKeyboard(true),
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      updateKeyboard(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const leave = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busy) return true;
      if (step === 'login') return false;
      back();
      return true;
    });
    return () => leave.remove();
  }, [step, busy]);
  const secondaryText = (id: MessageKey, action: () => void) => (
    <Pressable
      disabled={busy}
      accessibilityRole="button"
      style={{ minHeight: 46, justifyContent: 'center' }}
      onPress={action}
    >
      <Text
        style={{
          textAlign: 'center',
          fontSize: 15,
          color: accent,
          fontWeight: '700',
        }}
      >
        {t(id)}
      </Text>
    </Pressable>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ref={scroll}
          contentContainerStyle={{
            flexGrow: 1,
            alignSelf: 'center',
            maxWidth: 500,
            width: '100%',
            paddingHorizontal: 24,
            paddingBottom: keyboard ? 18 : 30,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingTop: 6,
            }}
          >
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              accessibilityLabel={t('back')}
              onPress={back}
              style={{ width: 48, height: 48, justifyContent: 'center' }}
            >
              <ArrowLeft color={ink} size={24} />
            </Pressable>
            <Language />
          </View>
          <Animated.View
            key={step}
            entering={motion ? FadeInUp.duration(195) : undefined}
            style={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingVertical: compact ? 14 : 26,
              gap: signingUp ? 18 : 24,
            }}
          >
            <View style={{ alignItems: 'center', gap: 14 }}>
              {signingUp ? (
                <View style={{ gap: 9, alignItems: 'center' }}>
                  <Text
                    style={{ color: muted, fontWeight: '600', fontSize: 14 }}
                  >
                    {t(stepOne ? 'stepOne' : 'stepTwo')}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 5 }}>
                    {[0, 1].map((i) => (
                      <View
                        key={i}
                        style={{
                          borderRadius: 3,
                          width: 39,
                          height: 4,
                          backgroundColor: i === 0 || !stepOne ? accent : card,
                        }}
                      />
                    ))}
                  </View>
                </View>
              ) : (
                <Brand />
              )}
              <Text
                accessibilityRole="header"
                style={{
                  fontWeight: '800',
                  fontSize: compact ? 28 : 32,
                  letterSpacing: -0.8,
                  textAlign: 'center',
                  color: ink,
                }}
              >
                {title}
              </Text>
              {step === 'help' && (
                <Text
                  style={{ color: muted, textAlign: 'center', lineHeight: 23 }}
                >
                  {t('recovery') + ' ' + contact}
                </Text>
              )}
              {step === 'account' && (
                <Text
                  style={{ color: muted, fontSize: 15, textAlign: 'center' }}
                >
                  {t('credentials')}
                </Text>
              )}
            </View>
            {!!fields.length && (
              <View style={{ gap: 14 }}>
                {fields.map((k, i) => {
                  const last = i === fields.length - 1;
                  const raised = focus === k || form[k].length > 0;
                  const bad = invalid.includes(k);
                  const message =
                    k === 'email'
                      ? 'emailNeeded'
                      : k === 'phone_number'
                        ? 'phoneNeeded'
                        : k === 'username'
                          ? 'usernameNeeded'
                          : k === 'password'
                            ? step === 'account'
                              ? 'passHint'
                              : 'passwordNeeded'
                            : 'nameNeeded';
                  return (
                    <View key={k} style={{ gap: 6 }}>
                      <View
                        style={{
                          backgroundColor: dark ? '#171719' : '#f6f6f7',
                          borderRadius: 18,
                          borderWidth: 1.5,
                          borderColor: bad
                            ? errorColor
                            : focus === k
                              ? accent
                              : dark
                                ? '#303034'
                                : '#e6e6e9',
                          flexDirection: 'row',
                          alignItems: 'center',
                        }}
                      >
                        <View style={{ flex: 1, justifyContent: 'center' }}>
                          <Text
                            pointerEvents="none"
                            accessible={false}
                            style={{
                              position: 'absolute',
                              left: 17,
                              right: 4,
                              top: raised ? 7 : 18,
                              fontSize: raised ? 12 : 16,
                              fontWeight: raised ? '600' : '400',
                              color: bad
                                ? errorColor
                                : focus === k
                                  ? accent
                                  : muted,
                            }}
                          >
                            {t(keys[k])}
                          </Text>
                          <TextInput
                            ref={(el) => {
                              inputs.current[k] = el;
                            }}
                            editable={!busy}
                            accessibilityLabel={t(keys[k])}
                            autoCapitalize={
                              k.endsWith('_name') ? 'words' : 'none'
                            }
                            autoCorrect={false}
                            autoComplete={
                              k === 'password' && step === 'account'
                                ? 'new-password'
                                : autocomplete[k]
                            }
                            secureTextEntry={k === 'password' && !visible}
                            keyboardType={
                              k === 'email'
                                ? 'email-address'
                                : k === 'phone_number'
                                  ? 'phone-pad'
                                  : 'default'
                            }
                            returnKeyType={last ? 'done' : 'next'}
                            submitBehavior={last ? 'blurAndSubmit' : 'submit'}
                            onSubmitEditing={() => {
                              if (!last) inputs.current[fields[i + 1]]?.focus();
                              else if (step !== 'account') void submit();
                            }}
                            onFocus={() => setFocus(k)}
                            onBlur={() => setFocus(null)}
                            value={form[k]}
                            onChangeText={(value) => {
                              set((f) => ({ ...f, [k]: value }));
                              flag((list) => list.filter((v) => v !== k));
                              warn('');
                            }}
                            style={{
                              paddingHorizontal: 17,
                              paddingTop: 22,
                              paddingBottom: 6,
                              minHeight: 56,
                              fontSize: 16,
                              color: ink,
                            }}
                          />
                        </View>
                        {k === 'password' && (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t(visible ? 'hide' : 'show')}
                            style={{ padding: 16 }}
                            onPress={() => reveal(!visible)}
                          >
                            {visible ? (
                              <EyeOff color={muted} size={20} />
                            ) : (
                              <Eye color={muted} size={20} />
                            )}
                          </Pressable>
                        )}
                      </View>
                      {bad && (
                        <Text
                          accessibilityRole="alert"
                          style={{
                            color: errorColor,
                            fontSize: 14,
                            paddingHorizontal: 6,
                          }}
                        >
                          {t(message)}
                        </Text>
                      )}
                      {!bad && k === 'password' && step === 'account' && (
                        <Text
                          style={{
                            color: muted,
                            fontSize: 14,
                            paddingHorizontal: 6,
                          }}
                        >
                          {t('passHint')}
                        </Text>
                      )}
                    </View>
                  );
                })}
              </View>
            )}
            {step === 'login' && (
              <View
                style={{
                  alignSelf: 'flex-end',
                  marginTop: -19,
                  marginBottom: -12,
                }}
              >
                {secondaryText('forgot', () => {
                  set({ ...form, password: '' });
                  move('help');
                })}
              </View>
            )}
            {step === 'account' && (
              <View style={{ gap: 4 }}>
                <Pressable
                  disabled={busy}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: accept }}
                  onPress={() => (reviewed ? agree(!accept) : read(true))}
                  style={{
                    flexDirection: 'row',
                    gap: 12,
                    alignItems: 'center',
                    minHeight: 46,
                  }}
                >
                  <View
                    style={{
                      height: 24,
                      width: 24,
                      borderRadius: 7,
                      borderColor: accept ? accent : muted,
                      borderWidth: 1.5,
                      backgroundColor: accept ? accent : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {accept && <Check color={bg} size={18} />}
                  </View>
                  <Text
                    style={{
                      color: ink,
                      flex: 1,
                      fontSize: 15,
                      lineHeight: 21,
                    }}
                  >
                    {t('accept')}
                  </Text>
                </Pressable>
                {secondaryText('terms', () => read(true))}
                <Modal
                  visible={reading}
                  animationType={motion ? 'fade' : 'none'}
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
                    <ScrollView
                      contentContainerStyle={{ gap: 18, padding: 20 }}
                    >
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
                              style={{
                                color: ink,
                                lineHeight: 24,
                                fontSize: 16,
                              }}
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
              </View>
            )}
            {!!error && (
              <Text
                accessibilityRole="alert"
                style={{ color: errorColor, textAlign: 'center', fontSize: 15 }}
              >
                {error}
              </Text>
            )}
            <View style={{ gap: 12 }}>
              <Button
                disabled={busy || (step === 'help' && contactLoading)}
                label={t(
                  busy
                    ? step === 'account'
                      ? 'creating'
                      : 'signingIn'
                    : step === 'login'
                      ? 'signIn'
                      : step === 'details'
                        ? 'next'
                        : step === 'account'
                          ? 'create'
                          : step === 'work'
                            ? 'switch'
                            : 'emailHelp',
                )}
                onPress={submit}
              />
              {step === 'work' &&
                secondaryText('dashboard', () => url(WEB_URL + 'login'))}
              {(signingUp || step === 'login') && (
                <View
                  style={{
                    flexWrap: 'wrap',
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ color: muted, fontSize: 15 }}>
                    {t(signingUp ? 'hasAccount' : 'newUser')}
                  </Text>
                  {secondaryText(signingUp ? 'signIn' : 'create', () => {
                    set(initial);
                    agree(false);
                    review(false);
                    move(signingUp ? 'login' : 'details');
                  })}
                </View>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
