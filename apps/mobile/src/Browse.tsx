import { FiltersButton } from './FiltersButton';
import { useState, useRef } from 'react';
import {
  Text,
  View,
  Pressable,
  ScrollView,
  FlatList,
  TextInput,
  useWindowDimensions,
  ActivityIndicator,
  Keyboard,
  StyleSheet,
} from 'react-native';
import {
  ArrowLeft,
  Search,
  X,
  Clock3,
  ChevronRight,
} from 'lucide-react-native';
import { Button, useApp } from './AppState';
import { DishCard, Places, Heading, cardSize, columnCount } from './Rails';
import {
  discoveryPath,
  topCategories,
  type Category,
  type Collection,
  type Shop,
  type Dish,
  type Kind,
  type Filters,
} from './discoveryData';
import { useResource } from './catalogResource';
import { usePages } from './usePages';

type Mode = 'nearby' | Kind | Collection;
type Props = {
  geo: string;
  mode?: Mode;
  back: () => void;
  onOpen: (dish: Dish) => void;
  onShop: (shop: Shop) => void;
  recent: string[];
  saveRecent: (items: string[]) => void;
};

function Chips({
  options,
}: {
  options: { label: string; selected: boolean; select: () => void }[];
}) {
  const { ink, card, bg } = useApp();
  return (
    <View>
      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 18, gap: 8 }}
      >
        {options.map(({ label, selected, select }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={select}
            style={({ pressed }) => ({
              borderRadius: 24,
              minHeight: 44,
              paddingHorizontal: 15,
              justifyContent: 'center',
              opacity: pressed ? 0.7 : 1,
              backgroundColor: selected ? ink : card,
            })}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 14,
                color: selected ? bg : ink,
                fontWeight: '600',
              }}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}
export function Browse({
  geo,
  mode,
  back,
  onOpen,
  onShop,
  recent,
  saveRecent,
}: Props) {
  const { card, muted, ink, accent, t } = useApp();
  const collection =
    mode === 'quick' || mode === 'popular' || mode === 'rated'
      ? mode
      : undefined;
  const kind = mode === 'restaurants' || mode === 'stores' ? mode : undefined;
  const [q, search] = useState('');
  const [filters, filter] = useState<Filters>({ kind });
  const [wide, widen] = useState(false);
  const categories = useResource<Category[] | { results: Category[] }>(
    'categories/',
  );
  const groups = topCategories(
    (Array.isArray(categories.data)
      ? categories.data
      : categories.data?.results) || [],
  );
  const show = !!mode || !!q.trim() || Object.values(filters).some(Boolean);
  const path = show
    ? discoveryPath(
        wide ? geo.replace(/radius=\d+/, 'radius=15') : geo,
        wide ? { ...filters, radius: undefined } : filters,
        q,
        collection,
      )
    : '';
  const page = usePages(path, !!collection);
  const input = useRef<TextInput>(null);
  const { width } = useWindowDimensions();
  const columns = columnCount(width);
  const size = cardSize(width);
  const stores = filters.scope === 'products' ? [] : page.results?.stores || [];
  const products =
    filters.scope === 'stores' ? [] : page.results?.products || [];
  const empty = !!page.results && !stores.length && !products.length;
  function remember() {
    const query = q.trim();
    if (query)
      saveRecent([query, ...recent.filter((s) => s !== query)].slice(0, 5));
    Keyboard.dismiss();
  }
  const choose = (key: keyof Filters, value: boolean | string | undefined) => {
    Keyboard.dismiss();
    filter((prev) => ({
      ...prev,
      [key]: prev[key] === value ? undefined : value,
    }));
  };
  const actions = [
    ...(['vegan', 'vegetarian'] as const).map((diet) => ({
      label: t(diet),
      selected: filters.diet === diet,
      select: () => choose('diet', diet),
    })),
    {
      label: t('openNow'),
      selected: !!filters.open,
      select: () => choose('open', true),
    },
    {
      label: '4.5 +',
      selected: !!filters.rating,
      select: () => choose('rating', true),
    },
    ...(!kind
      ? (['restaurants', 'stores'] as const).map((k) => ({
          label: t(k),
          selected: k === filters.kind,
          select: () => choose('kind', k),
        }))
      : []),
  ];
  const names = Array.from(new Set(groups.map((g) => g.name)));
  return (
    <View style={{ flex: 1, gap: 12, minHeight: 0 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 14,
          gap: 6,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={back}
          style={styles.icon}
        >
          <ArrowLeft size={22} color={ink} />
        </Pressable>
        {mode ? (
          <Text
            accessibilityRole="header"
            style={{ fontWeight: '800', color: ink, fontSize: 23, flex: 1 }}
          >
            {t(mode)}
          </Text>
        ) : (
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 28,
              backgroundColor: card,
              paddingLeft: 16,
              gap: 8,
            }}
          >
            <Search size={18} color={muted} />
            <TextInput
              ref={input}
              accessibilityLabel={t('search')}
              value={q}
              onChangeText={search}
              autoFocus
              onSubmitEditing={remember}
              returnKeyType="search"
              autoCapitalize="none"
              maxLength={255}
              placeholder={t(width < 375 ? 'shortHint' : 'searchHint')}
              placeholderTextColor={muted}
              style={{
                color: ink,
                fontSize: 16,
                minHeight: 50,
                flex: 1,
                paddingRight: 8,
              }}
            />
            {!!q && (
              <Pressable
                style={styles.icon}
                accessibilityRole="button"
                accessibilityLabel={t('clear')}
                onPress={() => {
                  search('');
                  input.current?.focus();
                }}
              >
                <X size={18} color={muted} />
              </Pressable>
            )}
          </View>
        )}
        <FiltersButton
          filters={filters}
          apply={(next) => {
            widen(false);
            filter(next);
          }}
          kind={kind}
          collection={!!collection}
        />
      </View>
      <Chips options={actions} />
      {categories.error ? (
        <Pressable
          onPress={categories.retry}
          accessibilityRole="button"
          style={styles.action}
        >
          <Text style={{ color: accent }}>
            {t('categories')} · {t('retry')}
          </Text>
        </Pressable>
      ) : !categories.data ? (
        <View
          style={{
            height: 44,
            flexDirection: 'row',
            paddingHorizontal: 18,
            gap: 8,
          }}
        >
          {[60, 92, 104].map((w) => (
            <View
              key={w}
              style={{ backgroundColor: card, borderRadius: 22, width: w }}
            />
          ))}
        </View>
      ) : (
        !!names.length && (
          <Chips
            options={[
              {
                label: t('selectAll'),
                selected: !filters.category,
                select: () => choose('category', undefined),
              },
              ...names.map((name) => ({
                label: name,
                selected: filters.category === name,
                select: () => choose('category', name),
              })),
            ]}
          />
        )
      )}
      {!show ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20 }}
        >
          {!!recent.length && (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={{ fontWeight: '700', fontSize: 17, color: ink }}>
                  {t('recent')}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => saveRecent([])}
                  style={styles.action}
                >
                  <Text style={{ color: accent }}>{t('clear')}</Text>
                </Pressable>
              </View>
              {recent.map((term) => (
                <Pressable
                  key={term}
                  accessibilityRole="button"
                  onPress={() => {
                    search(term);
                    Keyboard.dismiss();
                  }}
                  style={{
                    minHeight: 48,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <Clock3 color={muted} size={18} />
                  <Text
                    numberOfLines={1}
                    style={{ flex: 1, color: ink, fontSize: 16 }}
                  >
                    {term}
                  </Text>
                  <ChevronRight size={17} color={muted} />
                </Pressable>
              ))}
            </>
          )}
        </ScrollView>
      ) : (
        <FlatList
          key={columns + '-' + path}
          data={
            page.pending && !page.results
              ? Array<Dish | undefined>(columns * 2).fill(undefined)
              : (products as (Dish | undefined)[])
          }
          numColumns={columns}
          initialNumToRender={4}
          keyExtractor={(item, i) => (item ? String(item.id) : 's' + i)}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 32 }}
          columnWrapperStyle={{
            paddingHorizontal: 18,
            gap: 12,
            marginBottom: 22,
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={products.length ? page.next : undefined}
          onEndReachedThreshold={0.45}
          refreshing={page.pending && !!page.results && !page.more}
          onRefresh={page.refresh}
          ListHeaderComponent={
            <>
              {wide && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.action}
                  onPress={() => widen(false)}
                >
                  <Text style={{ color: accent }}>
                    {t(geo.endsWith('radius=5') ? 'narrow' : 'resetRadius')}
                  </Text>
                </Pressable>
              )}
              {!!stores.length && (
                <Places
                  data={stores}
                  onOpen={(s) => {
                    remember();
                    onShop({ ...s, diet: filters.diet });
                  }}
                />
              )}
              {!!stores.length && !!products.length && (
                <Heading label="results" />
              )}
            </>
          }
          renderItem={({ item }) => (
            <DishCard
              shelf={collection}
              width={size}
              dish={item}
              onOpen={(dish) => {
                remember();
                onOpen(dish);
              }}
            />
          )}
          ListFooterComponent={
            <View style={{ paddingHorizontal: 18, gap: 12 }}>
              {page.error ? (
                <>
                  <Text style={{ color: muted }}>{t('offline')}</Text>
                  <Button label={t('retry')} onPress={page.retry} />
                </>
              ) : empty ? (
                <>
                  <Text
                    style={{
                      paddingVertical: 12,
                      fontSize: 16,
                      color: muted,
                      textAlign: 'center',
                    }}
                  >
                    {t('noResults')}
                  </Text>
                  {!wide &&
                    filters.radius !== '15' &&
                    !geo.endsWith('radius=15') && (
                      <Button label={t('widen')} onPress={() => widen(true)} />
                    )}
                  <Button
                    secondary
                    label={t('clearAll')}
                    onPress={() => {
                      filter({ kind });
                      search('');
                    }}
                  />
                </>
              ) : page.more ? (
                page.pending ? (
                  <ActivityIndicator color={accent} />
                ) : (
                  <Button
                    secondary
                    onPress={page.next}
                    label={t('moreResults')}
                  />
                )
              ) : null}
            </View>
          }
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  icon: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  action: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
