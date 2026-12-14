import { useState, useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  View,
  Text,
  Pressable,
  Linking,
  AppState,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { X } from 'lucide-react-native';
import { Button, useApp } from './AppState';
import { WEB_URL } from './config';
import { request } from './session';
import { destination } from './scanData';
import type { Place } from './Storefront';
import type { Product } from './cart';
export type TableScan = { id: number; number: string; storeId: number };
export type ScanResult =
  | { order: string }
  | { place: Place; table?: TableScan; book: boolean }
  | { product: Product };
export function Scanner({
  close,
  accept,
}: {
  close: () => void;
  accept: (result: ScanResult) => void;
}) {
  const { ink, bg, muted, accent, t } = useApp();
  const [permission, ask, read] = useCameraPermissions();
  const [status, change] = useState<'idle' | 'pending' | 'error'>('idle');
  const [active, setActive] = useState(true);
  const lock = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const listener = AppState.addEventListener('change', (s) => {
      setActive(s === 'active');
      if (s === 'active') void read().catch(() => change('error'));
    });
    return () => {
      listener.remove();
      alive.current = false;
    };
  }, [read]);
  async function get(path: string) {
    const res = await request(path);
    if (!res.ok) throw Error();
    return res.json();
  }
  async function scan(code: string) {
    if (lock.current || !alive.current) return;
    lock.current = true;
    change('pending');
    try {
      const dest = destination(code, WEB_URL);
      if (!dest) throw Error();
      if ('order' in dest) {
        if (alive.current) accept(dest);
        return;
      }
      if ('product' in dest) {
        const product = await get('products/' + dest.product + '/');
        if (!product.id || !product.store_id) throw Error();
        if (alive.current) accept({ product });
        return;
      }
      const place: Place = await get('stores/' + dest.store + '/');
      if (!place.id || !place.name || (place.is_open === false && dest.table))
        throw Error();
      let table: TableScan | undefined;
      if (dest.table) {
        const rows = await get('stores/' + place.id + '/tables/');
        const row = rows.find(
          (t: { id: number; public_id?: string; is_active: boolean }) =>
            t.is_active &&
            (String(t.id) === dest.table || t.public_id === dest.table),
        );
        if (!row) throw Error();
        table = { storeId: place.id, id: row.id, number: String(row.number) };
      }
      if (dest.action === 'review') place.panel = 'reviews';
      if (alive.current)
        accept({
          place,
          table,
          book: dest.action === 'reserve' && !!place.accepts_reservations,
        });
    } catch {
      if (alive.current) change('error');
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 18,
          minHeight: 64,
        }}
      >
        <Text style={{ flex: 1, fontWeight: '800', fontSize: 23, color: ink }}>
          {t('scanCode')}
        </Text>
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          style={{
            height: 44,
            width: 44,
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <X color={ink} />
        </Pressable>
      </View>
      <View
        style={{
          flex: 1,
          alignSelf: 'center',
          width: '100%',
          maxWidth: 460,
          paddingHorizontal: 24,
          justifyContent: 'center',
          gap: 22,
        }}
      >
        {status === 'error' ? (
          <>
            <Text style={{ fontSize: 18, lineHeight: 26, color: ink }}>
              {t('invalidScan')}
            </Text>
            <Button
              label={t('retry')}
              onPress={() => {
                lock.current = false;
                change('idle');
              }}
            />
          </>
        ) : !permission || status === 'pending' ? (
          <ActivityIndicator color={accent} />
        ) : permission.granted ? (
          <>
            <View
              style={{
                width: '100%',
                aspectRatio: 1,
                overflow: 'hidden',
                borderRadius: 32,
                backgroundColor: '#151515',
              }}
            >
              {active && (
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={({ data }) => void scan(data)}
                  onMountError={() => change('error')}
                />
              )}
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  inset: '10%',
                  borderColor: '#ffffffc0',
                  borderWidth: 2,
                  borderRadius: 24,
                }}
              />
            </View>
            <Text
              style={{
                fontSize: 16,
                textAlign: 'center',
                lineHeight: 23,
                color: muted,
              }}
            >
              {t('scanGuide')}
            </Text>
          </>
        ) : (
          <>
            <Text style={{ color: ink, fontSize: 18, lineHeight: 26 }}>
              {t('scanPrivacy')}
            </Text>
            <Button
              label={t(permission.canAskAgain ? 'allowCamera' : 'openSettings')}
              onPress={() => {
                void (
                  permission.canAskAgain ? ask() : Linking.openSettings()
                ).catch(() => change('error'));
              }}
            />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
