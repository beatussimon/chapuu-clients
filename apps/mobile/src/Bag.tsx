import { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { Image } from 'expo-image';
import { Plus, Minus, ChevronRight, Trash2 } from 'lucide-react-native';
import { useApp, Button } from './AppState';
import { type Line, type useCart } from './cart';
import { money as base, uri } from './catalogResource';
import { Pickup } from './Pickup';
import {
  lineKey,
  quoteCart,
  optionText,
} from '../../web/src/utils/pricing/productOptions.js';
import type { Shop } from './discoveryData';
type Target = { id: number; storeId: number };
type Props = {
  edit: (line: Line) => void;
  cart: ReturnType<typeof useCart>;
  browse: () => void;
  shop: (s: Shop) => void;
  done: (storeId: number, code: string, id: string) => void;
  preorder?: Target;
  table?: Target;
};
export function Bag({
  edit,
  cart,
  browse,
  shop,
  done,
  preorder,
  table,
}: Props) {
  const {
    bg,
    card,
    muted,
    ink,
    accent,
    t,
    currency: { format: money, code },
  } = useApp();
  const [blocked, block] = useState(false);
  const groups = useMemo(() => {
    const byStore = new Map<number, Line[]>();
    for (const line of cart.lines) {
      const id = line.store.id;
      if (!byStore.has(id)) byStore.set(id, []);
      byStore.get(id)!.push(line);
    }
    return Array.from(byStore.values());
  }, [cart.lines]);
  const row = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
  const heading = { fontSize: 18, fontWeight: '700', color: ink } as const;
  const step = {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  } as const;
  return (
    <ScrollView
      contentContainerStyle={{
        paddingHorizontal: 18,
        paddingTop: 10,
        paddingBottom: 28,
        gap: 20,
        width: '100%',
        maxWidth: 650,
        alignSelf: 'center',
      }}
    >
      <Text
        accessibilityRole="header"
        style={{ fontSize: 29, fontWeight: '800', color: ink }}
      >
        {t('cart')}
      </Text>
      {cart.failed && (
        <Text accessibilityRole="alert" style={{ color: muted }}>
          {t('storage')}
        </Text>
      )}
      {!cart.ready && !cart.failed && <ActivityIndicator color={accent} />}
      {cart.ready && !cart.lines.length && (
        <View style={{ gap: 20, paddingVertical: 28 }}>
          <Text style={{ color: muted, fontSize: 17 }}>{t('empty')}</Text>
          <Button onPress={browse} label={t('exploreAgain')} />
        </View>
      )}
      {groups.map((lines) => {
        const store = lines[0].store;
        const quote = quoteCart(lines, store);
        return (
          <View
            key={store.id}
            style={{
              gap: 16,
              backgroundColor: card,
              borderRadius: 24,
              padding: 16,
            }}
          >
            <Pressable
              accessibilityRole="button"
              onPress={() => shop(store)}
              style={[row, { minHeight: 44 }]}
            >
              <Text style={[heading, { flex: 1 }]}>{store.name}</Text>
              <ChevronRight size={19} color={muted} />
            </Pressable>
            {lines.map((l) => {
              const image = uri(l.product.thumbnail_url || l.product.image_url);
              return (
                <View key={lineKey(l)} style={{ gap: 14 }}>
                  <View style={[row, { gap: 14 }]}>
                    {!!image && (
                      <Image
                        source={{ uri: image }}
                        style={{ width: 82, height: 82, borderRadius: 17 }}
                      />
                    )}
                    <View style={{ flex: 1, gap: 6 }}>
                      <Text
                        style={{ fontWeight: '700', fontSize: 17, color: ink }}
                      >
                        {l.product.name}
                      </Text>
                      {!!optionText(l) && (
                        <Text style={{ color: muted }}>{optionText(l)}</Text>
                      )}
                      <Text style={{ color: muted }}>
                        {money(quote.unitPrice(l))} {t('perPiece')}
                      </Text>
                    </View>
                    <Pressable
                      style={{
                        minHeight: 44,
                        justifyContent: 'center',
                        maxWidth: '30%',
                      }}
                      accessibilityRole="button"
                      onPress={() => edit(l)}
                    >
                      <Text style={{ color: accent, fontWeight: '600' }}>
                        {t('editItem')}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={[row, { justifyContent: 'space-between' }]}>
                    <View
                      style={[
                        row,
                        { gap: 3, borderRadius: 26, backgroundColor: bg },
                      ]}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('remove')}
                        onPress={() =>
                          block(
                            !cart.change({ ...l, quantity: l.quantity - 1 }, l),
                          )
                        }
                        style={step}
                      >
                        {l.quantity === 1 ? (
                          <Trash2 size={17} color={ink} />
                        ) : (
                          <Minus size={18} color={ink} />
                        )}
                      </Pressable>
                      <Text
                        style={{ fontSize: 16, color: ink, fontWeight: '700' }}
                      >
                        {l.quantity}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('add')}
                        onPress={() =>
                          block(
                            !cart.change({ ...l, quantity: l.quantity + 1 }, l),
                          )
                        }
                        style={step}
                      >
                        <Plus size={18} color={ink} />
                      </Pressable>
                    </View>
                    <Text
                      style={[heading, { flexShrink: 1, textAlign: 'right' }]}
                    >
                      {money(quote.unitPrice(l) * l.quantity)}
                    </Text>
                  </View>
                </View>
              );
            })}
            <Pressable
              onPress={() => shop(store)}
              accessibilityRole="button"
              style={[row, { minHeight: 44 }]}
            >
              <Plus size={18} color={accent} />
              <Text style={{ color: accent, fontWeight: '600', fontSize: 15 }}>
                {t('addMore')}
              </Text>
            </Pressable>
            <View style={{ height: 1, backgroundColor: muted + '33' }} />
            <Text style={{ color: ink, fontSize: 16, fontWeight: '600' }}>
              {t('subtotal') + ' · ' + money(quote.subtotal)}
            </Text>
            {code !== 'TZS' && (
              <Text style={{ color: muted, lineHeight: 20 }}>
                {base(quote.subtotal)} · {t('displayHint')}
              </Text>
            )}
            {blocked && (
              <Text accessibilityRole="alert" style={{ color: muted }}>
                {t('stock')}
              </Text>
            )}
            <Pickup
              lines={lines}
              initialTable={table?.storeId === store.id ? table : undefined}
              initialReservation={
                preorder?.storeId === store.id ? preorder : undefined
              }
              onDone={(code, id) => done(store.id, code, id)}
            />
          </View>
        );
      })}
    </ScrollView>
  );
}
