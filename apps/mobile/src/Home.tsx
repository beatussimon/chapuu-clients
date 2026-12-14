import { Confirmation } from './Confirmation';
import { Account } from './Account';
import { ChapuuHomeIcon } from './ChapuuHomeIcon';
import { Avatar } from './Avatar';
import { Scanner } from './Scanner';
import { ScanLine } from 'lucide-react-native';
import { PreferencesGate, usePreferences } from './PreferencesGate';
import { Storefront, type Place } from './Storefront';
import { Reservations } from './Reservations';
import { OrderCenter } from './OrderCenter';
import { ItemSheet } from './ItemSheet';
import { Bag } from './Bag';
import { reportOrders, useAlerts } from './alerts';
import { CardProvider } from './CardActions';
import { Saved } from './Rails';
import { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  BackHandler,
  AppState,
  Platform,
  Pressable,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import {
  Heart,
  Search,
  ShoppingBag,
  ShoppingCart,
  UserRound,
  MapPin,
  ChevronDown,
} from 'lucide-react-native';
import { useApp, Brand } from './AppState';
import { Discovery } from './Discovery';
import { useResource } from './catalogResource';
import type { Shop } from './discoveryData';
import { useCart, type Product, type Selections, type Line } from './cart';
import {
  initialOptions,
  validOptions,
} from '../../web/src/utils/pricing/productOptions.js';

type Tab = 'favorites' | 'home' | 'search' | 'cart' | 'orders' | 'you';
type Order = {
  id: number;
  code: string;
  state: string;
  store_name: string;
  total_amount: string;
};
const icons = {
  home: ChapuuHomeIcon,
  search: Search,
  cart: ShoppingCart,
  orders: ShoppingBag,
  you: UserRound,
};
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
  const { bg, ink, muted, card, t, accent, user, area, motion } = useApp();
  const nav = useRouter();
  const [tab, setTab] = useState<Tab>('home'),
    [origin, start] = useState(0),
    [shop, openShop] = useState<Place | null>(null);
  const [product, open] = useState<Product | null>(null),
    [selected, pick] = useState<Selections>({});

  const { prefs } = usePreferences();
  const [confirmation, setConfirmation] = useState<{
    id: string;
    code: string;
  }>();
  const [target, track] = useState<string>();
  const [live, showLive] = useState(false);
  const cart = useCart(user?.public_id);
  const [editing, setEditing] = useState<Line>();
  const [scanning, scan] = useState(false);
  const [past, startPast] = useState(false);
  const [blocked, block] = useState(false);
  const [intent, choose] = useState<Product | null>(resume?.product ?? null);
  const geo = area
    ? 'lat=' + area.lat + '&lng=' + area.lng + '&radius=' + prefs.radius_km
    : '';
  const orders = useResource<Order[] | { results: Order[] }>(
    tab === 'home' && !shop && user ? 'orders/?exclude_inactive=true' : '',
    true,
  );
  // The account and order views manage their own refresh cycles.
  const watchHome = tab === 'home' && !shop && !!user && active && live;
  useEffect(() => {
    if (!watchHome) return;
    const refresh = () => {
      if (AppState.currentState === 'active') orders.retry();
    };
    const id = setInterval(refresh, 45000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') orders.retry();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [watchHome]);
  const detail = useResource<Product>(
    intent ? 'products/' + (intent.public_id || intent.id) + '/' : '',
  );
  useEffect(() => {
    if (detail.data) {
      open(detail.data);
      const same = resume?.product.id === detail.data.id;
      pick(
        editing && validOptions(detail.data, editing.selected_options)
          ? editing.selected_options
          : same && resume && validOptions(detail.data, resume.selected)
            ? resume.selected
            : initialOptions(detail.data),
      );
      block(false);
    }
  }, [detail.data, editing]);
  const tabs: Exclude<Tab, 'favorites'>[] = user
    ? ['home', 'search', 'cart', 'orders', 'you']
    : ['home', 'search', 'you'];
  const [booking, setBooking] = useState<Shop | 'list'>();
  const [preorder, setPreorder] = useState<{
    storeId: number;
    id: number;
    storeName: string;
    arrival: string;
  }>();
  const [table, setTable] = useState<{
    storeId: number;
    id: number;
    number: string;
    expires: number;
  }>();
  useEffect(() => {
    if (!table) return;
    const id = setTimeout(
      () => setTable(undefined),
      Math.max(0, table.expires - Date.now()),
    );
    return () => clearTimeout(id);
  }, [table]);
  const goOrders = useCallback(() => {
    track(undefined);
    setConfirmation(undefined);
    startPast(false);
    openShop(null);
    setTab('orders');
  }, []);
  const history = () => {
    if (!user) nav.push('/sign-in');
    else {
      goOrders();
      startPast(true);
    }
  };
  const alerts = useAlerts(goOrders);
  useEffect(() => {
    const data = orders.data;
    const rows = Array.isArray(data) ? data : data?.results;
    if (rows) {
      showLive(rows.length > 0);
      if (rows.length) reportOrders(rows);
    }
  }, [orders.data]);
  const close = () => {
    choose(null);
    setEditing(undefined);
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
  const purchases = Array.isArray(orders.data)
    ? orders.data
    : orders.data?.results;
  return (
    <CardProvider cart={cart}>
      <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
        {!shop && (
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
                  accessibilityLabel={t('scanCode')}
                  onPress={() => scan(true)}
                  style={{
                    minWidth: 40,
                    minHeight: 44,
                    justifyContent: 'center',
                    alignItems: 'center',
                  }}
                >
                  <ScanLine size={21} color={ink} />
                </Pressable>
              )}
              {user && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('favorites')}
                  accessibilityState={{
                    selected: tab === 'favorites' && !shop,
                  }}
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
        )}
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
            onOrders={goOrders}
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
        {shop && (
          <Storefront
            key={shop.id}
            table={table?.storeId === shop.id ? table.number : undefined}
            place={shop}
            preorder={
              preorder?.storeId === shop.id ? preorder.arrival : undefined
            }
            endPreorder={() => setPreorder(undefined)}
            back={() => openShop(null)}
            open={(p) => {
              remember(null);
              choose(p);
            }}
            reserve={(s) => {
              if (!user) nav.push('/sign-in');
              else setBooking(s);
            }}
            orders={history}
          />
        )}
        {!shop && tab === 'you' && (
          <Account
            book={() => setBooking('list')}
            orders={goOrders}
            favorites={() => setTab('favorites')}
            alerts={alerts}
          />
        )}
        {confirmation && (
          <Modal
            visible
            animationType={motion ? 'slide' : 'none'}
            onRequestClose={goOrders}
          >
            <SafeAreaView style={{ backgroundColor: bg, flex: 1 }}>
              <Confirmation
                {...confirmation}
                track={() => {
                  goOrders();
                  track(confirmation.id);
                }}
                browse={() => {
                  setConfirmation(undefined);
                  setTab('home');
                }}
              />
            </SafeAreaView>
          </Modal>
        )}
        {!shop && tab === 'cart' && (
          <Bag
            edit={(line) => {
              setEditing(line);
              choose(line.product);
            }}
            cart={cart}
            shop={openShop}
            browse={() => setTab('home')}
            preorder={preorder}
            table={table}
            done={(storeId, code, id) => {
              cart.clearStore(storeId);
              if (preorder?.storeId === storeId) setPreorder(undefined);
              if (table?.storeId === storeId) setTable(undefined);
              setConfirmation({ id, code });
              showLive(true);
            }}
          />
        )}
        {!shop && tab === 'orders' && (
          <OrderCenter
            initialHistory={past}
            key={target || 'list'}
            reference={target}
            onBookings={() => setBooking('list')}
            onExplore={() => setTab('home')}
            onLive={showLive}
            cart={cart}
            onCart={() => setTab('cart')}
            menu={openShop}
          />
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
                  startPast(false);
                  track(undefined);
                  setTab(id);
                  block(false);
                }}
                accessibilityLabel={id === 'you' ? t('you') : undefined}
                accessibilityRole="tab"
                aria-selected={activeTab}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 6,
                  gap: 5,
                }}
              >
                {id === 'orders' && live && (
                  <View
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      top: 4,
                      left: '56%',
                      width: 9,
                      height: 9,
                      backgroundColor: accent,
                      borderRadius: 6,
                      borderWidth: 1,
                      borderColor: bg,
                      zIndex: 2,
                    }}
                  />
                )}
                {id === 'you' && user ? (
                  <Avatar user={user} size={24} selected={activeTab} />
                ) : (
                  <Icon
                    color={color}
                    size={22}
                    strokeWidth={activeTab ? 2.5 : 1.7}
                  />
                )}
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
        {scanning && (
          <Modal
            visible
            animationType={motion ? 'slide' : 'none'}
            onRequestClose={() => scan(false)}
          >
            <Scanner
              close={() => scan(false)}
              accept={(result) => {
                scan(false);
                if ('order' in result) {
                  goOrders();
                  track(result.order);
                  return;
                }
                if ('product' in result) {
                  choose(result.product);
                  return;
                }
                setTable(
                  result.table
                    ? { ...result.table, expires: Date.now() + 14400000 }
                    : undefined,
                );
                setPreorder(undefined);
                openShop(result.place);
                if (result.book) setBooking(result.place);
              }}
            />
          </Modal>
        )}
        {!!booking && (
          <Modal
            visible
            onRequestClose={() => setBooking(undefined)}
            animationType={motion ? 'slide' : 'none'}
          >
            <Reservations
              store={booking === 'list' ? undefined : booking}
              onBrowse={() => {
                setBooking(undefined);
                openShop(null);
                setTab('home');
              }}
              onClose={() => setBooking(undefined)}
              onPreorder={(r) => {
                setTable(undefined);
                setPreorder(r);
                setBooking(undefined);
                openShop({ id: r.storeId, name: r.storeName });
              }}
            />
          </Modal>
        )}
        <Modal
          visible={!!intent}
          onRequestClose={close}
          animationType={motion ? 'slide' : 'none'}
          presentationStyle="pageSheet"
        >
          {intent && (
            <ItemSheet
              related={(p) => {
                open(null);
                remember(null);
                choose(p);
              }}
              orders={history}
              lines={cart.lines}
              editing={editing}
              key={intent.id}
              product={product}
              close={close}
              retry={detail.retry}
              failed={detail.error}
              busy={!!user && !cart.ready}
              blocked={
                blocked ? t(cart.failed ? 'storage' : 'stock') : undefined
              }
              selected={selected}
              pick={pick}
              store={(p) => {
                close();
                openShop({ id: p.store_id, name: p.store_name });
              }}
              add={(quantity) => {
                if (!product) return;
                if (!user) {
                  close();
                  remember({ product, selected });
                  nav.push('/sign-in');
                  return;
                }
                if (
                  cart.change(
                    {
                      product,
                      quantity,
                      selected_options: selected,
                      store: { id: product.store_id, name: product.store_name },
                    },
                    editing,
                  )
                ) {
                  close();
                  openShop(null);
                  setTab('cart');
                } else block(true);
              }}
            />
          )}
        </Modal>
      </SafeAreaView>
    </CardProvider>
  );
}
