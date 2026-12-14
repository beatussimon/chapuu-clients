import { useState } from 'react';
import { View, Text, ScrollView, Pressable, Linking } from 'react-native';
import { useApp, Button } from './AppState';
import { useResource } from './catalogResource';
import type { Dish } from './discoveryData';
import type { Place } from './Storefront';
import { DishCard } from './Rails';
export function Related({
  item,
  open,
}: {
  item: Dish;
  open: (d: Dish) => void;
}) {
  const { ink, t, muted } = useApp();
  const { data, error, retry } = useResource<Dish[] | { results: Dish[] }>(
    'products/' + (item.public_id || item.id) + '/related/?page_size=8',
  );
  const list = (Array.isArray(data) ? data : data?.results)?.filter(
    (d) => d.id !== item.id && d.is_active !== false,
  );
  return error ? (
    <Button label={t('retry')} secondary onPress={retry} />
  ) : list?.length ? (
    <View style={{ gap: 12 }}>
      <Text style={{ color: ink, fontWeight: '700', fontSize: 20 }}>
        {t('relatedTitle')}
      </Text>
      <ScrollView
        horizontal
        contentContainerStyle={{ gap: 12 }}
        showsHorizontalScrollIndicator={false}
      >
        {list.map((d) => (
          <DishCard key={d.id} dish={d} width={158} onOpen={open} />
        ))}
      </ScrollView>
    </View>
  ) : null;
}
export function ProductLocation({ id }: { id: number }) {
  const [failed, fail] = useState(false);
  const { data: s } = useResource<Place>('stores/' + id + '/');
  const { ink, muted, t, accent } = useApp();
  const to =
    s?.latitude && s?.longitude ? s.latitude + ',' + s.longitude : s?.location;
  return to ? (
    <View style={{ gap: 5 }}>
      <Text style={{ color: ink, fontSize: 18, fontWeight: '700' }}>
        {t('shopAddress')}
      </Text>
      <Text style={{ color: muted }}>{s?.location || s?.name}</Text>
      <Pressable
        onPress={() =>
          Linking.openURL(
            'https://www.google.com/maps/search/?api=1&query=' +
              encodeURIComponent(to),
          )
            .then(() => fail(false))
            .catch(() => fail(true))
        }
        accessibilityRole="button"
        style={{ justifyContent: 'center', minHeight: 44 }}
      >
        <Text style={{ fontWeight: '600', color: accent }}>
          {t('directions')}
        </Text>
      </Pressable>
      {failed && (
        <Text accessibilityRole="alert" style={{ color: muted }}>
          {t('actionFailed')}
        </Text>
      )}
    </View>
  ) : null;
}
