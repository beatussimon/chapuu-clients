import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { useState, useEffect } from 'react';
import { AppState, Platform, Linking } from 'react-native';
import { useApp } from './AppState';

type Status = { id: number | string; state: string };
let observer: ((orders: Status[]) => void) | undefined;
export function reportOrders(orders: Status[]) {
  observer?.(orders);
}
const channel = 'order-updates';
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});
export function useAlerts(open: () => void) {
  const { user, t, locale } = useApp();
  const key = user ? 'alerts.' + user.public_id : null;
  const [mode, setMode] = useState<'on' | 'off' | 'blocked' | 'failed'>('off');
  const [busy, wait] = useState(false);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    async function check() {
      try {
        const saved = await SecureStore.getItemAsync(key!);
        const p = await Notifications.getPermissionsAsync();
        if (alive)
          setMode(saved === 'on' ? (p.granted ? 'on' : 'blocked') : 'off');
      } catch {
        if (alive) setMode('failed');
      }
    }
    void check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, [key]);
  useEffect(() => {
    if (!key || mode !== 'on') return;
    const seen = new Map<string, string>();
    observer = (orders) => {
      let changed = false;
      for (const o of orders) {
        const id = String(o.id);
        if (seen.has(id) && seen.get(id) !== o.state) changed = true;
        seen.set(id, o.state);
      }
      if (changed && AppState.currentState === 'active') {
        void Notifications.scheduleNotificationAsync({
          content: {
            title: t('alertsChanged'),
            body: t('checkUpdates'),
            data: { target: 'orders' },
          },
          trigger: Platform.OS === 'android' ? { channelId: channel } : null,
        }).catch(() => setMode('failed'));
      }
    };
    return () => {
      observer = undefined;
    };
  }, [mode, key, locale]);
  useEffect(() => {
    if (!key || mode !== 'on') return;
    const sub = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        if (response.notification.request.content.data?.target === 'orders')
          open();
      },
    );
    return () => sub.remove();
  }, [mode, key, open]);
  async function toggle() {
    if (!key || busy) return;
    wait(true);
    try {
      if (mode === 'on') {
        await SecureStore.deleteItemAsync(key);
        setMode('off');
        return;
      }
      if (mode === 'blocked') {
        await Linking.openSettings();
        return;
      }
      if (Platform.OS === 'android')
        await Notifications.setNotificationChannelAsync(channel, {
          name: t('alertsTitle'),
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      const result = await Notifications.requestPermissionsAsync();
      if (!result.granted) {
        setMode('blocked');
        return;
      }
      await SecureStore.setItemAsync(key, 'on');
      setMode('on');
    } catch {
      setMode('failed');
    } finally {
      wait(false);
    }
  }
  return { mode, busy, toggle };
}
