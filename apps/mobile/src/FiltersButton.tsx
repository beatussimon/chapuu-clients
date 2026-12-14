import { useState } from 'react';
import { View, ScrollView, Modal, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SlidersHorizontal, X } from 'lucide-react-native';
import { useApp, Button } from './AppState';

import type { Filters, Kind } from './discoveryData';
import type { MessageKey } from '@chapuu/shared/i18n';
export function FiltersButton({
  filters,
  apply,
  kind,
  collection,
}: {
  filters: Filters;
  apply: (v: Filters) => void;
  kind?: Kind;
  collection: boolean;
}) {
  const {
    ink,
    bg,
    muted,
    t,
    accent,
    card,
    motion,
    currency: { format: money },
  } = useApp();
  const [draft, update] = useState<Filters>({});
  const [visible, show] = useState(false);
  const count = Object.entries(filters).filter(
    ([k, v]) => v && !(k === 'kind' && kind) && k !== 'category',
  ).length;
  const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
  function group<K extends keyof Filters>(
    label: MessageKey,
    key: K,
    values: [Filters[K], string][],
  ) {
    return (
      <View style={{ gap: 10 }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: ink }}>
          {t(label)}
        </Text>
        <View style={[row, { flexWrap: 'wrap' }]}>
          {values.map(([v, title]) => {
            const selected = draft[key] === v;
            return (
              <Pressable
                key={title}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  const next = { ...draft, [key]: selected ? undefined : v };
                  if (key === 'scope' && next.scope !== 'products') {
                    next.budget = undefined;
                    next.minutes = undefined;
                  }
                  if (
                    !collection &&
                    !selected &&
                    (key === 'minutes' || key === 'budget')
                  )
                    next.scope = 'products';
                  update(next);
                }}
                style={{
                  backgroundColor: selected ? ink : card,
                  justifyContent: 'center',
                  paddingHorizontal: 16,
                  minHeight: 44,
                  borderRadius: 24,
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '600',
                    color: selected ? bg : ink,
                  }}
                >
                  {title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('filterTitle')}
        onPress={() => {
          update(filters);
          show(true);
        }}
        style={[
          row,
          {
            minHeight: 46,
            minWidth: 44,
            justifyContent: 'center',
            borderRadius: 24,
            backgroundColor: card,
            paddingHorizontal: 12,
          },
        ]}
      >
        <SlidersHorizontal size={19} color={count ? accent : ink} />
        {count > 0 && (
          <Text style={{ color: accent, fontWeight: '700' }}>{count}</Text>
        )}
      </Pressable>
      {visible && (
        <Modal
          visible
          onRequestClose={() => show(false)}
          animationType={motion ? 'slide' : 'none'}
          presentationStyle="pageSheet"
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
            <View style={[row, { minHeight: 64, paddingHorizontal: 18 }]}>
              <Text
                accessibilityRole="header"
                style={{ color: ink, fontWeight: '800', fontSize: 23, flex: 1 }}
              >
                {t('filterTitle')}
              </Text>
              <Pressable
                onPress={() => show(false)}
                accessibilityRole="button"
                accessibilityLabel={t('close')}
                style={[
                  row,
                  {
                    height: 44,
                    width: 44,
                    borderRadius: 24,
                    backgroundColor: card,
                    justifyContent: 'center',
                  },
                ]}
              >
                <X color={ink} size={20} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ gap: 22, padding: 18 }}>
              {!collection &&
                group('filterScope', 'scope', [
                  [undefined, t('allItems')],
                  ['products', t('goodsTab')],
                  ['stores', t('placesFilter')],
                ])}
              {group('orderFilter', 'sort', [
                [undefined, t('recommendedSort')],
                ['distance', t('nearestSort')],
                ['rating', t('rated')],
                ['popular', t(collection ? 'popularSort' : 'reviewedSort')],
                ['name', t('alphaSort')],
              ])}
              {group(
                'distanceFilter',
                'radius',
                [3, 5, 10, 15].map((n) => [String(n), n + ' ' + t('km')]),
              )}
              {!kind &&
                group('whereFilter', 'kind', [
                  ['restaurants', t('restaurants')],
                  ['stores', t('stores')],
                ])}
              {group('foodFilter', 'diet', [
                ['vegetarian', t('vegetarian')],
                ['vegan', t('vegan')],
              ])}
              {draft.scope !== 'stores' && (
                <>
                  {group(
                    'maxBudget',
                    'budget',
                    [5000, 10000, 20000].map((n) => [String(n), money(n)]),
                  )}
                  {group(
                    'maxPrep',
                    'minutes',
                    [15, 30].map((n) => [String(n), n + ' ' + t('mins')]),
                  )}
                </>
              )}
              {group('availabilityFilter', 'open', [[true, t('openNow')]])}
              {group('ratingFilter', 'rating', [[true, '4.5 +']])}
            </ScrollView>
            <View
              style={[
                row,
                {
                  paddingHorizontal: 18,
                  paddingVertical: 12,
                  borderTopWidth: 1,
                  borderColor: card,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                onPress={() => update({ kind })}
                style={{ minHeight: 46, justifyContent: 'center', flex: 1 }}
              >
                <Text style={{ color: muted, fontWeight: '600' }}>
                  {t('clearAll')}
                </Text>
              </Pressable>
              <View style={{ flex: 2 }}>
                <Button
                  label={t('seeFiltered')}
                  onPress={() => {
                    apply(draft);
                    show(false);
                  }}
                />
              </View>
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}
