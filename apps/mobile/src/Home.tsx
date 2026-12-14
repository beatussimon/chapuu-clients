import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Modal,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  House,
  Search,
  ShoppingBag,
  ShoppingCart,
  UserRound,
  X,
  MapPin,
  Minus,
  Plus,
} from 'lucide-react-native';
import { useApp, Brand, Button, Language } from './AppState';
import { request, apiFetch } from './session';
import { API_URL } from './config';
import { useCart, type Product, type Selections, type Line } from './cart';
import {
  initialOptions,
  validOptions,
  toggleChoice,
  lineKey,
  optionText,
  quoteCart,
} from '../../web/src/utils/pricing/productOptions.js';
import { salePrice } from '../../web/src/utils/pricing/price.js';
import type { MessageKey } from '@chapuu/shared/i18n';
type Tab = 'home' | 'search' | 'cart' | 'orders' | 'you';
type Order = {
  id: number;
  code: string;
  state: string;
  store_name: string;
  total_amount: string;
};
type Shop = { id: number; name: string; image_url?: string };
type Dataset = {
  quick_bites?: Product[];
  popular_dishes?: Product[];
  highly_rated?: Product[];
  top_stores?: Shop[];
  results?: { products?: Product[]; stores?: Shop[] };
};
const money = (v: number | string) =>
  'TSh ' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });
const icons = {
  home: House,
  search: Search,
  cart: ShoppingCart,
  orders: ShoppingBag,
  you: UserRound,
};
const sections = [
  ['quick_bites', 'quick'],
  ['popular_dishes', 'popular'],
  ['highly_rated', 'rated'],
] as const;
function uri(path?: string) {
  if (!path) return undefined;
  try {
    const url = new URL(path, API_URL);
    return url.origin === new URL(API_URL).origin ? url.href : undefined;
  } catch {
    return undefined;
  }
}
function Picture({ source, size }: { source?: string; size: number }) {
  const { card, muted } = useApp();
  const src = uri(source);
  return (
    <Image
      contentFit={src ? 'cover' : 'contain'}
      tintColor={src ? undefined : muted}
      source={src ? { uri: src } : require('../assets/logo.png')}
      style={{
        width: size,
        height: size,
        backgroundColor: card,
        borderRadius: 18,
      }}
    />
  );
}
function useResource<T>(path: string, secure = false) {
  const [entry, save] = useState<{ path: string; data: T }>();
  const [failure, fail] = useState(''),
    [refreshing, spin] = useState(false),
    [seq, refresh] = useState(0);
  useEffect(() => {
    if (!path) {
      save(undefined);
      fail('');
      spin(false);
      return;
    }
    const c = new AbortController();
    spin(true);
    fail('');
    const timer = setTimeout(
      async () => {
        try {
          const result = await (secure ? apiFetch : request)(path, {
            signal: c.signal,
          });
          if (!result.ok) throw Error();
          const data = await result.json();
          if (!c.signal.aborted) save({ path, data });
        } catch {
          if (!c.signal.aborted) fail(path);
        } finally {
          if (!c.signal.aborted) spin(false);
        }
      },
      path.startsWith('search/') ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [path, seq, secure]);
  return {
    data: entry?.path === path ? entry.data : undefined,
    refreshing,
    error: !!path && failure === path,
    retry: () => refresh((n) => n + 1),
  };
}
export default function Home() {
  const { user, area } = useApp();
  const [resume, remember] = useState<{
    product: Product;
    selected: Selections;
  } | null>(null);
  return (
    <CustomerHome
      key={user?.public_id || 'guest'}
      active={!!area}
      resume={user ? resume : null}
      remember={remember}
    />
  );
}
type Selection = { product: Product; selected: Selections };
function CustomerHome({
  active,
  resume,
  remember,
}: {
  active: boolean;
  resume: Selection | null;
  remember: (s: Selection | null) => void;
}) {
  const { bg, ink, muted, card, t, accent, user, logout, area, motion } =
    useApp();
  const nav = useRouter();
  const [tab, setTab] = useState<Tab>('home'),
    [q, search] = useState(''),
    [shop, openShop] = useState<Shop | null>(null);
  const [product, open] = useState<Product | null>(null),
    [selected, pick] = useState<Selections>({});
  const [history, past] = useState(false);
  const cart = useCart(user?.public_id);
  const [blocked, block] = useState(false);
  const [intent, choose] = useState<Product | null>(resume?.product ?? null);
  const geo = area ? 'lat=' + area.lat + '&lng=' + area.lng + '&radius=5' : '';
  const listing = useResource<Dataset>(
    !active || shop
      ? ''
      : tab === 'home'
        ? 'stats/billboard/?' + geo
        : tab === 'search' && q.trim()
          ? 'search/?type=all&limit=15&q=' +
            encodeURIComponent(q.trim()) +
            '&' +
            geo
          : '',
  );
  const menu = useResource<Product[] | { results: Product[] }>(
    shop ? 'products/?store=' + shop.id : '',
  );
  const orders = useResource<Order[] | { results: Order[] }>(
    tab === 'orders' && user
      ? 'orders/?' + (history ? 'history=true' : 'exclude_inactive=true')
      : '',
    true,
  );
  const detail = useResource<Product>(
    intent ? 'products/' + (intent.public_id || intent.id) + '/' : '',
  );
  useEffect(() => {
    if (detail.data) {
      open(detail.data);
      const same = resume?.product.id === detail.data.id;
      pick(
        same && resume && validOptions(detail.data, resume.selected)
          ? resume.selected
          : initialOptions(detail.data),
      );
      block(false);
    }
  }, [detail.data]);
  const title = (id: MessageKey) => (
    <Text
      accessibilityRole="header"
      style={{ color: ink, fontSize: 21, fontWeight: '800' }}
    >
      {t(id)}
    </Text>
  );
  const mutedText = (text: string) => (
    <Text style={{ color: muted, fontSize: 15 }}>{text}</Text>
  );
  const tabs: Tab[] = user
    ? ['home', 'search', 'cart', 'orders', 'you']
    : ['home', 'search', 'you'];
  const current = shop ? menu : tab === 'orders' ? orders : listing;
  const grouped = useMemo(() => {
    const result = new Map<number, Line[]>();
    for (const line of cart.lines)
      result.set(line.store.id, [...(result.get(line.store.id) || []), line]);
    return Array.from(result.values());
  }, [cart.lines]);
  const close = () => {
    choose(null);
    remember(null);
    open(null);
  };
  const items = (data?: Product[]) =>
    data?.map((p) => (
      <Pressable
        key={p.id}
        accessibilityRole="button"
        onPress={() => {
          remember(null);
          choose(p);
        }}
        style={{
          flexDirection: 'row',
          gap: 12,
          alignItems: 'center',
          minHeight: 82,
        }}
      >
        <Picture source={p.thumbnail_url || p.image_url} size={76} />
        <View style={{ flex: 1, gap: 5 }}>
          <Text
            numberOfLines={2}
            style={{ color: ink, fontWeight: '700', fontSize: 16 }}
          >
            {p.name}
          </Text>
          <Text numberOfLines={1} style={{ color: muted, fontSize: 13 }}>
            {p.store_name || shop?.name}
          </Text>
          <Text style={{ color: accent, fontWeight: '700' }}>
            {money(salePrice(p))}
          </Text>
        </View>
      </Pressable>
    ));
  const shops = (data?: Shop[]) =>
    (data?.length ?? 0) > 0 && (
      <View style={{ gap: 12 }}>
        {title('stores')}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 14 }}
        >
          {data?.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => openShop(s)}
              accessibilityRole="button"
              style={{ width: 124, gap: 6 }}
            >
              <Picture source={s.image_url} size={124} />
              <Text style={{ color: ink, fontWeight: '700' }} numberOfLines={2}>
                {s.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  const data = listing.data;
  const list = Array.isArray(menu.data) ? menu.data : menu.data?.results;
  const purchases = Array.isArray(orders.data)
    ? orders.data
    : orders.data?.results;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 18,
          paddingVertical: 7,
          gap: 12,
        }}
      >
        <Brand />
        <Pressable
          accessibilityRole="button"
          onPress={() => nav.push('/area')}
          style={{
            minHeight: 44,
            flexShrink: 1,
            flexDirection: 'row',
            gap: 5,
            alignItems: 'center',
          }}
        >
          <MapPin size={16} color={accent} />
          <Text
            numberOfLines={1}
            style={{ flexShrink: 1, color: ink, fontWeight: '600' }}
          >
            {area?.name || t('area')}
          </Text>
        </Pressable>
      </View>
      <ScrollView
        key={tab + (shop?.id ?? '')}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: 32,
          gap: 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={current.refreshing && !!current.data}
            onRefresh={current.retry}
            tintColor={accent}
          />
        }
      >
        {shop ? (
          <>
            <Pressable
              onPress={() => openShop(null)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              {mutedText('‹  ' + t('back'))}
            </Pressable>
            <Text style={{ fontWeight: '800', color: ink, fontSize: 24 }}>
              {shop.name}
            </Text>
            {items(list)}
            {list?.length === 0 && mutedText(t('noResults'))}
          </>
        ) : (
          <>
            {tab === 'home' && (
              <>
                <Pressable
                  onPress={() => setTab('search')}
                  accessibilityRole="button"
                  style={{
                    minHeight: 50,
                    borderRadius: 30,
                    backgroundColor: card,
                    flexDirection: 'row',
                    gap: 12,
                    paddingHorizontal: 18,
                    alignItems: 'center',
                  }}
                >
                  <Search color={muted} size={19} />
                  {mutedText(t('searchHint'))}
                </Pressable>
                {shops(data?.top_stores)}
                {sections.map(([key, label]) =>
                  data?.[key]?.length ? (
                    <View key={key} style={{ gap: 14 }}>
                      {title(label)}
                      {items(data[key])}
                    </View>
                  ) : null,
                )}
                {data &&
                  !data.top_stores?.length &&
                  !sections.some(([key]) => data[key]?.length) &&
                  mutedText(t('noResults'))}
              </>
            )}
            {tab === 'search' && (
              <>
                <TextInput
                  autoFocus
                  placeholder={t('searchHint')}
                  accessibilityLabel={t('search')}
                  value={q}
                  onChangeText={search}
                  placeholderTextColor={muted}
                  style={{
                    color: ink,
                    backgroundColor: card,
                    minHeight: 52,
                    paddingHorizontal: 18,
                    borderRadius: 26,
                    fontSize: 16,
                  }}
                />
                {shops(data?.results?.stores)}
                {items(data?.results?.products)}
                {data?.results &&
                  !data.results.stores?.length &&
                  !data.results.products?.length &&
                  mutedText(t('noResults'))}
              </>
            )}
            {tab === 'you' && (
              <>
                <Text style={{ fontWeight: '800', fontSize: 26, color: ink }}>
                  {user?.first_name || t('you')}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  {mutedText(t('language'))}
                  <Language />
                </View>
                <Button
                  label={t(user ? 'signOut' : 'signIn')}
                  onPress={() => {
                    if (user) void logout();
                    else nav.push('/sign-in');
                  }}
                />
                {mutedText(t('test'))}
              </>
            )}
            {tab === 'orders' && (
              <>
                {title('orders')}
                <Pressable
                  onPress={() => past(!history)}
                  style={{ paddingVertical: 10 }}
                >
                  {mutedText(t(history ? 'active' : 'history'))}
                </Pressable>
                {purchases?.map((o) => (
                  <View
                    key={o.id}
                    style={{
                      padding: 18,
                      borderRadius: 20,
                      backgroundColor: card,
                      gap: 7,
                    }}
                  >
                    <Text style={{ color: ink, fontWeight: '700' }}>
                      {o.store_name} · {o.code}
                    </Text>
                    {mutedText(
                      o.state.replaceAll('_', ' ') +
                        ' · ' +
                        money(o.total_amount),
                    )}
                  </View>
                ))}
                {purchases?.length === 0 && mutedText(t('orderEmpty'))}
              </>
            )}
            {tab === 'cart' && (
              <>
                {title('cart')}
                {cart.failed && mutedText(t('storage'))}
                {cart.ready && !cart.lines.length && mutedText(t('empty'))}
                {grouped.map((lines) => {
                  const store = lines[0].store;
                  const quote = quoteCart(lines, store);
                  return (
                    <View
                      key={store.id}
                      style={{ gap: 15, paddingVertical: 10 }}
                    >
                      <Text
                        style={{ fontSize: 19, fontWeight: '700', color: ink }}
                      >
                        {store.name}
                      </Text>
                      {lines.map((l) => (
                        <View key={lineKey(l)} style={{ gap: 5 }}>
                          <Text
                            style={{
                              fontWeight: '600',
                              fontSize: 16,
                              color: ink,
                            }}
                          >
                            {l.product.name}
                          </Text>
                          {!!optionText(l) && mutedText(optionText(l))}
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 10,
                            }}
                          >
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('remove')}
                              style={{
                                padding: 12,
                                backgroundColor: card,
                                borderRadius: 24,
                              }}
                              onPress={() =>
                                block(
                                  !cart.change(
                                    { ...l, quantity: l.quantity - 1 },
                                    l,
                                  ),
                                )
                              }
                            >
                              <Minus color={ink} size={20} />
                            </Pressable>
                            <Text style={{ color: ink }}>{l.quantity}</Text>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={t('add')}
                              style={{
                                padding: 12,
                                backgroundColor: card,
                                borderRadius: 24,
                              }}
                              onPress={() =>
                                block(
                                  !cart.change(
                                    { ...l, quantity: l.quantity + 1 },
                                    l,
                                  ),
                                )
                              }
                            >
                              <Plus color={ink} size={20} />
                            </Pressable>
                            <Text
                              style={{
                                flex: 1,
                                color: ink,
                                textAlign: 'right',
                              }}
                            >
                              {money(quote.unitPrice(l) * l.quantity)}
                            </Text>
                          </View>
                        </View>
                      ))}
                      {mutedText(t('subtotal') + ' · ' + money(quote.subtotal))}
                    </View>
                  );
                })}
                {blocked && mutedText(t('stock'))}
              </>
            )}
          </>
        )}
        {current.error && (
          <View
            style={{
              padding: 18,
              backgroundColor: card,
              borderRadius: 24,
              gap: 16,
            }}
          >
            {mutedText(t('offline'))}
            <Button label={t('retry')} onPress={current.retry} />
          </View>
        )}
        {!current.data &&
          current.refreshing &&
          [1, 2, 3].map((i) => (
            <View
              key={i}
              style={{
                flexDirection: 'row',
                gap: 12,
                alignItems: 'center',
                minHeight: 82,
              }}
            >
              <View
                style={{
                  width: 76,
                  height: 76,
                  borderRadius: 18,
                  backgroundColor: card,
                }}
              />
              <View style={{ flex: 1, gap: 10 }}>
                {[0.85, 0.68, 0.4].map((w) => (
                  <View
                    key={w}
                    style={{
                      width: (w * 100 + '%') as `${number}%`,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: card,
                    }}
                  />
                ))}
              </View>
            </View>
          ))}
      </ScrollView>
      <View
        style={{
          flexDirection: 'row',
          paddingVertical: 6,
          borderTopWidth: 1,
          borderColor: card,
        }}
      >
        {tabs.map((id) => {
          const Icon = icons[id],
            color = id === tab ? ink : muted;
          return (
            <Pressable
              key={id}
              onPress={() => {
                openShop(null);
                setTab(id);
                block(false);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: id === tab }}
              style={{
                flex: 1,
                alignItems: 'center',
                paddingVertical: 6,
                gap: 5,
              }}
            >
              <Icon
                color={color}
                size={22}
                strokeWidth={id === tab ? 2.5 : 1.7}
              />
              <Text
                style={{
                  fontSize: 12,
                  color,
                  fontWeight: id === tab ? '700' : '400',
                }}
              >
                {t(id)}
                {id === 'cart' && cart.lines.length
                  ? ' ' + cart.lines.reduce((n, i) => n + i.quantity, 0)
                  : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Modal
        visible={!!intent}
        onRequestClose={close}
        animationType={motion ? 'slide' : 'none'}
        presentationStyle="pageSheet"
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: bg, paddingHorizontal: 20 }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            onPress={close}
            style={{ alignSelf: 'flex-end', padding: 12 }}
          >
            <X color={ink} />
          </Pressable>
          {detail.error ? (
            <Button label={t('retry')} onPress={detail.retry} />
          ) : !product ? (
            <ActivityIndicator color={accent} />
          ) : (
            <>
              <ScrollView
                contentContainerStyle={{ paddingBottom: 30, gap: 14 }}
              >
                {uri(product.image_url) && (
                  <Image
                    source={{ uri: uri(product.image_url) }}
                    style={{
                      width: '100%',
                      aspectRatio: 1.45,
                      borderRadius: 24,
                    }}
                  />
                )}
                {mutedText(product.store_name)}
                <Text style={{ fontSize: 26, fontWeight: '800', color: ink }}>
                  {product.name}
                </Text>
                <Text
                  style={{ fontSize: 20, fontWeight: '700', color: accent }}
                >
                  {money(salePrice(product))}
                </Text>
                {product.description && mutedText(product.description)}
                {product.options?.map((group) => (
                  <View key={group.id} style={{ gap: 6 }}>
                    <Text
                      style={{ color: ink, fontSize: 18, fontWeight: '700' }}
                    >
                      {group.title}
                    </Text>
                    {group.choices.map((c) => {
                      const chosen = selected[group.id],
                        checked = Array.isArray(chosen)
                          ? chosen.includes(c.id)
                          : chosen === c.id;
                      return (
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked }}
                          key={c.id}
                          onPress={() =>
                            pick({
                              ...selected,
                              [group.id]: toggleChoice(group, chosen, c.id),
                            })
                          }
                          style={{
                            padding: 15,
                            borderRadius: 18,
                            backgroundColor: card,
                            borderWidth: 1,
                            borderColor: checked ? accent : card,
                          }}
                        >
                          <Text style={{ color: ink }}>
                            {checked ? '✓  ' : ''}
                            {c.name}
                            {Number(c.price_delta)
                              ? ' + ' + money(c.price_delta)
                              : ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </ScrollView>
              {blocked && mutedText(t(cart.failed ? 'storage' : 'stock'))}
              <View style={{ paddingVertical: 12 }}>
                <Button
                  label={
                    product.computed_is_available === false ||
                    product.store_is_open === false
                      ? t('unavailable')
                      : user
                        ? t('add')
                        : t('loginCart')
                  }
                  disabled={
                    product.computed_is_available === false ||
                    product.store_is_open === false ||
                    !validOptions(product, selected) ||
                    (!!user && !cart.ready)
                  }
                  onPress={() => {
                    if (!user) {
                      close();
                      remember({ product, selected });
                      nav.push('/sign-in');
                      return;
                    }
                    if (
                      cart.change({
                        product,
                        quantity: 1,
                        selected_options: selected,
                        store: {
                          id: product.store_id,
                          name: product.store_name,
                        },
                      })
                    ) {
                      close();
                      openShop(null);
                      setTab('cart');
                    } else block(true);
                  }}
                />
              </View>
            </>
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
