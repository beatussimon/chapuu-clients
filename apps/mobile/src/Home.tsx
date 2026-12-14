import { PreferencesGate, usePreferences } from './PreferencesGate';
import { Pickup } from './Pickup';
import { CardProvider } from './CardActions';
import { Saved } from './Rails';
import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  BackHandler,
  Platform,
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
  Heart,
  Search,
  ShoppingBag,
  ShoppingCart,
  UserRound,
  X,
  MapPin,
  ChevronDown,
  Minus,
  Plus,
} from 'lucide-react-native';
import { useApp, Brand, Button, Language } from './AppState';
import { Discovery } from './Discovery';
import { money, uri, useResource } from './catalogResource';
import type { Shop } from './discoveryData';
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
type Tab = 'favorites' | 'home' | 'search' | 'cart' | 'orders' | 'you';
type Order = {
  id: number;
  code: string;
  state: string;
  store_name: string;
  total_amount: string;
};
const icons = {
  home: House,
  search: Search,
  cart: ShoppingCart,
  orders: ShoppingBag,
  you: UserRound,
};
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
export default function Home() {
  const { user, area } = useApp();
  const [resume, remember] = useState<{
    product: Product;
    selected: Selections;
  } | null>(null);
  return (
    <PreferencesGate key={user?.public_id || 'guest'}>
      <CustomerHome
        active={!!area}
        resume={user ? resume : null}
        remember={remember}
      />
    </PreferencesGate>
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
    [origin, start] = useState(0),
    [shop, openShop] = useState<Shop | null>(null);
  const [product, open] = useState<Product | null>(null),
    [selected, pick] = useState<Selections>({});
  const [history, past] = useState(false);
  const { prefs, edit } = usePreferences();
  const [received, confirmOrder] = useState<string>();
  const cart = useCart(user?.public_id);
  const [blocked, block] = useState(false);
  const [intent, choose] = useState<Product | null>(resume?.product ?? null);
  const geo = area
    ? 'lat=' + area.lat + '&lng=' + area.lng + '&radius=' + prefs.radius_km
    : '';
  const menu = useResource<Product[] | { results: Product[] }>(
    shop
      ? 'products/?store=' + shop.id + (shop.diet ? '&diet=' + shop.diet : '')
      : '',
  );
  const orders = useResource<Order[] | { results: Order[] }>(
    (tab === 'orders' || tab === 'home') && user
      ? 'orders/?' +
          (tab === 'orders' && history
            ? 'history=true'
            : 'exclude_inactive=true')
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
  const tabs: Exclude<Tab, 'favorites'>[] = user
    ? ['home', 'search', 'cart', 'orders', 'you']
    : ['home', 'search', 'you'];
  const current = shop ? menu : tab === 'orders' ? orders : menu;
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
  useEffect(() => {
    if (Platform.OS !== 'android' || !shop) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      openShop(null);
      return true;
    });
    return () => sub.remove();
  }, [shop]);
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
  const list = Array.isArray(menu.data) ? menu.data : menu.data?.results;
  const purchases = Array.isArray(orders.data)
    ? orders.data
    : orders.data?.results;
  return (
    <CardProvider cart={cart}>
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
          <View
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: 6,
            }}
          >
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
              <ChevronDown size={15} color={muted} />
            </Pressable>
            {user && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('favorites')}
                accessibilityState={{ selected: tab === 'favorites' && !shop }}
                onPress={() => {
                  openShop(null);
                  setTab('favorites');
                }}
                style={{
                  width: 44,
                  height: 44,
                  justifyContent: 'center',
                  alignItems: 'center',
                }}
              >
                <Heart
                  size={21}
                  color={ink}
                  fill={tab === 'favorites' && !shop ? ink : 'transparent'}
                />
              </Pressable>
            )}
          </View>
        </View>
        {active && (
          <Discovery
            key={geo + ':' + origin}
            geo={geo}
            visible={!shop && (tab === 'home' || tab === 'search')}
            searching={tab === 'search'}
            onHome={() => setTab('home')}
            onOpen={(p) => {
              remember(null);
              choose(p);
            }}
            onShop={openShop}
            order={tab === 'home' ? purchases?.[0]?.store_name : undefined}
            onOrders={() => {
              past(false);
              setTab('orders');
            }}
          />
        )}
        {!shop && tab === 'favorites' && (
          <Saved
            onOpen={(p) => {
              remember(null);
              choose(p);
            }}
            onShop={openShop}
          />
        )}
        {(shop ||
          (tab !== 'home' && tab !== 'search' && tab !== 'favorites')) && (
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
                {shop.diet && (
                  <Pressable
                    onPress={() => openShop({ ...shop, diet: undefined })}
                    accessibilityRole="button"
                    style={{ minHeight: 44 }}
                  >
                    <Text style={{ color: accent }}>{t(shop.diet)} ×</Text>
                  </Pressable>
                )}
                {items(list)}
                {list?.length === 0 && mutedText(t('noResults'))}
              </>
            ) : (
              <>
                {tab === 'you' && (
                  <>
                    <Text
                      style={{ fontWeight: '800', fontSize: 26, color: ink }}
                    >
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
                      secondary
                      label={
                        t('prefLabel') +
                        ' · ' +
                        prefs.radius_km +
                        ' ' +
                        t('km') +
                        ' · ' +
                        t(prefs.diet)
                      }
                      onPress={edit}
                    />
                    {user && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('favorites')}
                        onPress={() => setTab('favorites')}
                        style={{
                          minHeight: 48,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                        }}
                      >
                        <Heart color={ink} size={19} />
                        <Text
                          style={{
                            fontSize: 16,
                            fontWeight: '600',
                            color: ink,
                          }}
                        >
                          {t('favorites')}
                        </Text>
                      </Pressable>
                    )}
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
                    {received && (
                      <View
                        style={{
                          padding: 18,
                          gap: 8,
                          borderRadius: 20,
                          backgroundColor: card,
                        }}
                      >
                        <Text style={{ color: accent, fontWeight: '700' }}>
                          {t('pickupSuccess')} · {received}
                        </Text>
                        <Text style={{ color: muted }}>
                          {t('paymentPending')}
                        </Text>
                        {cart.failed && mutedText(t('storage'))}
                      </View>
                    )}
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
                            style={{
                              fontSize: 19,
                              fontWeight: '700',
                              color: ink,
                            }}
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
                          {mutedText(
                            t('subtotal') + ' · ' + money(quote.subtotal),
                          )}
                          <Pickup
                            lines={lines}
                            onDone={(code) => {
                              cart.clearStore(store.id);
                              confirmOrder(code);
                              past(false);
                              setTab('orders');
                            }}
                          />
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
        )}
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
              activeTab = id === (tab === 'favorites' ? 'you' : tab),
              color = activeTab ? accent : muted;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  openShop(null);
                  if (id === 'home' && tab === 'home' && !shop)
                    start((n) => n + 1);
                  setTab(id);
                  block(false);
                }}
                accessibilityRole="tab"
                aria-selected={activeTab}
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
                  strokeWidth={activeTab ? 2.5 : 1.7}
                />
                <Text
                  style={{
                    fontSize: 12,
                    color,
                    fontWeight: activeTab ? '700' : '400',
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
                        aspectRatio: 1,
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
    </CardProvider>
  );
}
