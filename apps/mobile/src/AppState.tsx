import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  AppState,
  Modal,
  Pressable,
  ScrollView,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import {
  languages,
  preference,
  resolveLocale,
  translate,
  type Locale,
  type MessageKey,
  type Preference,
} from '@chapuu/shared/i18n';
import { Check, ChevronDown } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { restoreSession, signOut, type Customer } from './session';

import { useCurrency } from './currency';
export type Area = {
  countryCode?: string;
  name: string;
  lat: number;
  lng: number;
};
type Theme = 'auto' | 'light' | 'dark';
type AppStateValue = {
  currency: ReturnType<typeof useCurrency>;
  setCurrency: (code: string) => void;
  theme: Theme;
  setTheme: (p: Theme) => void;
  dark: boolean;
  bg: string;
  card: string;
  ink: string;
  muted: string;
  accent: string;
  motion: boolean;
  t: (key: MessageKey) => string;
  locale: Locale;
  choice: Preference;
  setChoice: (p: Preference) => void;
  ready: boolean;
  area: Area | null;
  setArea: (a: Area | null) => void;
  user: Customer | null;
  login: (u: Customer) => void;
  logout: () => Promise<void>;
};
const AppContext = createContext<AppStateValue | null>(null);
export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw Error('Missing app provider');
  return value;
}
const deviceTags = () => getLocales().map((entry) => entry.languageTag);
export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, changeTheme] = useState<Theme>('auto');
  const system = useColorScheme();
  const dark = theme === 'auto' ? system === 'dark' : theme === 'dark',
    motion = !useReducedMotion();
  const [tags, setTags] = useState(deviceTags);
  const [choice, choose] = useState<Preference>('auto');
  const [area, select] = useState<Area | null>(null);
  const [code, selectCode] = useState('auto');
  const currency = useCurrency(area?.countryCode, code);
  const [restored, restore] = useState(false);
  const [ready, init] = useState(false);
  const [user, login] = useState<Customer | null>(null);
  useEffect(() => {
    let valid = true;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setTags(deviceTags());
    });
    Promise.all(
      ['language', 'area.gps.v1', 'theme', 'display.currency'].map((k) =>
        SecureStore.getItemAsync(k).catch(() => null),
      ),
    )
      .then(([language, loc, style, choice]) => {
        if (!valid) return;
        choose(preference(language));
        if (choice) selectCode(choice);
        if (style === 'dark' || style === 'light') changeTheme(style);
        if (loc)
          try {
            const a = JSON.parse(loc);
            if (
              typeof a?.name === 'string' &&
              Number.isFinite(a.lat) &&
              Number.isFinite(a.lng)
            )
              select(a);
          } catch {
            /* ignore incompatible older area */
          }
      })
      .finally(() => {
        if (valid) init(true);
      });
    restoreSession()
      .then((u) => {
        if (valid && u) login(u);
      })
      .catch(() => {})
      .finally(() => {
        if (valid) restore(true);
      });
    return () => {
      valid = false;
      sub.remove();
    };
  }, []);
  const locale = resolveLocale(choice, tags);
  const persist = (key: string, value: string) =>
    void SecureStore.setItemAsync(key, value).catch(() => {});
  return (
    <AppContext.Provider
      value={{
        currency,
        setCurrency: (c) => {
          selectCode(c);
          persist('display.currency', c);
        },
        dark,
        motion,
        bg: dark ? '#0b0b0b' : '#fff',
        card: dark ? '#202022' : '#f3f4f5',
        ink: dark ? '#fafafa' : '#121212',
        muted: dark ? '#b0afb7' : '#565863',
        accent: dark ? '#44e4ad' : '#047452',
        ready: ready && restored,
        area,
        choice,
        locale,
        t: (key) => translate(locale, key),
        user,
        login,
        logout: async () => {
          login(null);
          await signOut();
        },
        setArea: (a) => {
          select(a);
          persist('area.gps.v1', a ? JSON.stringify(a) : '');
        },
        theme,
        setTheme: (p) => {
          changeTheme(p);
          persist('theme', p);
        },
        setChoice: (p) => {
          choose(p);
          persist('language', p);
        },
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
export function Button({
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  const { card, ink, bg, motion } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        justifyContent: 'center',
        paddingHorizontal: 18,
        paddingVertical: 12,
        borderRadius: 32,
        backgroundColor: secondary ? card : ink,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        transform: [{ scale: motion && pressed ? 0.98 : 1 }],
      })}
    >
      <Text
        style={{
          textAlign: 'center',
          fontWeight: '700',
          fontSize: 16,
          color: secondary ? ink : bg,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Brand() {
  const { ink } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Image
        source={require('../assets/logo.png')}
        tintColor={ink}
        style={{ width: 28, height: 28 }}
      />
      <Text
        style={{
          fontWeight: '900',
          letterSpacing: 1,
          fontSize: 20,
          color: ink,
        }}
      >
        CHAPUU
      </Text>
    </View>
  );
}
export function Language() {
  const [open, setOpen] = useState(false);
  const { ink, card, bg, t, choice, locale, setChoice, motion } = useApp();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('language') + ' ' + languages[locale]}
        onPress={() => setOpen(true)}
        style={{
          minHeight: 44,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
        }}
      >
        <Text style={{ fontWeight: '600', color: ink }}>
          {languages[locale]}
        </Text>
        <ChevronDown size={16} color={ink} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType={motion ? 'fade' : 'none'}
        onRequestClose={() => setOpen(false)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: 'flex-end',
            backgroundColor: '#0007',
          }}
        >
          <Pressable
            style={{ flex: 1 }}
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            onPress={() => setOpen(false)}
          />
          <SafeAreaView
            edges={['bottom']}
            style={{
              backgroundColor: bg,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 20,
              maxHeight: '85%',
            }}
          >
            <ScrollView>
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: '700',
                  marginBottom: 14,
                  color: ink,
                }}
              >
                {t('language')}
              </Text>
              {(['auto', 'en', 'sw', 'zh-Hans'] as const).map((k) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: k === choice }}
                  key={k}
                  onPress={() => {
                    setChoice(k);
                    setOpen(false);
                  }}
                  style={{
                    backgroundColor: k === choice ? card : bg,
                    padding: 16,
                    borderRadius: 16,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={{ color: ink, fontSize: 16 }}>
                    {k === 'auto' ? t('auto') : languages[k]}
                  </Text>
                  {k === choice && <Check color={ink} size={19} />}
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}
