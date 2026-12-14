import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { View, Text, ActivityIndicator, Modal } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useApp, Button } from './AppState';
import { apiFetch } from './session';
import {
  defaults,
  fieldsOnly,
  validPreferences,
  type Preferences,
} from './preferencesData';
import { Survey } from './Survey';

import { WelcomePulse } from './WelcomePulse';
const path = 'auth/users/me/preferences/';
const guestKey = 'preferences.guest.v1';
const Context = createContext<{ prefs: Preferences; edit: () => void } | null>(
  null,
);
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw Error('Missing preference provider');
  return value;
}

export function PreferencesGate({ children }: { children: ReactNode }) {
  const { user, bg, muted, accent, t, motion, logout } = useApp();
  const [ready, setReady] = useState(false);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [prefs, apply] = useState<Preferences>();

  const [celebrate, show] = useState(false);
  const [editing, edit] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const c = new AbortController();
    fail(false);
    async function load() {
      if (user) {
        const response = await apiFetch(path, { signal: c.signal });
        if (!response.ok) throw Error();
        const value = await response.json();
        if (c.signal.aborted) return;
        if (value.configured === true && validPreferences(value))
          apply(fieldsOnly(value));
        else if (value.configured !== false) throw Error();
        // A guest record never gets silently associated with an account.
      } else {
        const local = await SecureStore.getItemAsync(guestKey);
        if (local && !c.signal.aborted) {
          const value = await Promise.resolve()
            .then(() => JSON.parse(local))
            .catch(() => null);
          if (validPreferences(value)) apply(fieldsOnly(value));
        }
      }
      if (!c.signal.aborted) setReady(true);
    }
    load().catch(() => {
      if (!c.signal.aborted) fail(true);
    });
    return () => {
      alive.current = false;
      c.abort();
    };
  }, [attempt, user?.public_id]);
  async function save(next: Preferences) {
    const fields = fieldsOnly(next);
    if (user) {
      const res = await apiFetch(path, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      if (!res.ok) throw Error();
      const value = await res.json();
      if (!validPreferences(value)) throw Error();
      if (alive.current) apply(fieldsOnly(value));
    } else {
      await SecureStore.setItemAsync(
        guestKey,
        JSON.stringify({ ...fields, allergies: [], other_allergy: '' }),
        { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
      );
      if (alive.current) apply(fields);
    }
    if (alive.current) {
      if (motion && !editing) show(true);
      edit(false);
    }
  }
  const finish = useRef(() => show(false)).current;
  if (!ready)
    return (
      <View
        style={{
          backgroundColor: bg,
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
        }}
      >
        {failed ? (
          <>
            <Text style={{ color: muted }}>{t('restorePrefs')}</Text>
            <Button label={t('retry')} onPress={() => retry((n) => n + 1)} />
            {user && (
              <Button
                secondary
                label={t('signOut')}
                onPress={() => void logout()}
              />
            )}
          </>
        ) : (
          <ActivityIndicator color={accent} />
        )}
      </View>
    );
  if (!prefs) return <Survey initial={defaults} save={save} />;
  return (
    <Context.Provider value={{ prefs, edit: () => edit(true) }}>
      {children}
      {celebrate && motion && <WelcomePulse done={finish} />}
      {editing && (
        <Modal
          animationType={motion ? 'slide' : 'none'}
          onRequestClose={() => edit(false)}
        >
          <Survey initial={prefs} save={save} cancel={() => edit(false)} />
        </Modal>
      )}
    </Context.Provider>
  );
}
