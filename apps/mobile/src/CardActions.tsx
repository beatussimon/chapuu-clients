import {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from 'react';
import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { Heart, Plus, X, SlidersHorizontal } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useApp, Button } from './AppState';
import { apiFetch, request } from './session';
import { useResource } from './catalogResource';
import { type Dish, type Shop } from './discoveryData';
import type { useCart } from './cart';
import { salePrice } from '../../web/src/utils/pricing/price.js';
import type { MessageKey } from '@chapuu/shared/i18n';

type Saved = { products: number[]; stores: number[] };
type Actions = {
  saved: Saved;
  pending: Set<string>;
  save: (item: Dish | Shop, store: boolean) => void;
  add: (dish: Dish, open: () => void) => void;
  counts: Map<number, number>;
};
const Context = createContext<Actions | null>(null);
export function useSavedCount() {
  const { saved } = useActions();
  return saved.products.length + saved.stores.length;
}
function useActions() {
  const value = useContext(Context);
  if (!value) throw Error('Missing card actions');
  return value;
}

export function CardProvider({
  cart,
  children,
}: {
  cart: ReturnType<typeof useCart>;
  children: ReactNode;
}) {
  const { user, ink, card, t } = useApp();
  const router = useRouter();
  const [saved, change] = useState<Saved>(() => ({
    products: user?.favorite_products || [],
    stores: user?.favorite_stores || [],
  }));
  const [pending, update] = useState(new Set<string>());
  const tasks = useRef(new Map<string, AbortController>()).current;
  const [error, fail] = useState<MessageKey>();
  useEffect(
    () => () => {
      tasks.forEach((task) => task.abort());
      tasks.clear();
    },
    [tasks],
  );
  async function run(
    key: string,
    task: (signal: AbortSignal) => Promise<void>,
    message: MessageKey,
  ) {
    if (tasks.has(key)) return;
    const c = new AbortController();
    tasks.set(key, c);
    update(new Set(tasks.keys()));
    fail(undefined);
    try {
      await task(c.signal);
    } catch {
      if (!c.signal.aborted) fail(message);
    } finally {
      tasks.delete(key);
      if (!c.signal.aborted) update(new Set(tasks.keys()));
    }
  }
  function save(item: Dish | Shop, store: boolean) {
    if (!user) {
      router.push('/sign-in');
      return;
    }
    const type = store ? 'stores' : 'products';
    const remove = saved[type].includes(item.id);
    const path = store
      ? 'auth/users/me/favorites/' + (remove ? '?store_id=' + item.id : '')
      : 'products/' + (item.public_id || item.id) + '/favorite/';
    void run(
      type + item.id,
      async (signal) => {
        const result = await apiFetch(path, {
          signal,
          method: remove ? 'DELETE' : store ? 'POST' : 'PUT',
          ...(store && !remove
            ? {
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ store_id: item.id }),
              }
            : {}),
        });
        if (!result.ok) throw Error();
        if (!signal.aborted)
          change((prev) => ({
            ...prev,
            [type]: remove
              ? prev[type].filter((id) => id !== item.id)
              : [...prev[type], item.id],
          }));
      },
      'saveFailed',
    );
  }
  function add(dish: Dish, open: () => void) {
    if (!user || dish.has_options || dish.options?.length) {
      open();
      return;
    }
    void run(
      'add' + dish.id,
      async (signal) => {
        const result = await request(
          'products/' + (dish.public_id || dish.id) + '/',
          { signal },
        );
        if (!result.ok) throw Error();
        const fresh: Dish = await result.json();
        if (signal.aborted) return;
        if (
          fresh.id !== dish.id ||
          !fresh.store_id ||
          fresh.store_id !== dish.store_id ||
          fresh.options?.length ||
          !fresh.is_active ||
          !fresh.computed_is_available ||
          !fresh.store_is_open ||
          salePrice(fresh) !== salePrice(dish)
        ) {
          open();
          return;
        }
        if (
          !cart.change({
            product: fresh,
            quantity: 1,
            selected_options: {},
            store: { id: fresh.store_id, name: fresh.store_name },
          })
        )
          fail('stock');
      },
      'offline',
    );
  }
  const counts = new Map<number, number>();
  for (const l of cart.lines)
    counts.set(l.product.id, (counts.get(l.product.id) || 0) + l.quantity);
  return (
    <Context.Provider value={{ saved, pending, save, add, counts }}>
      {children}
      {error && (
        <View
          style={{
            position: 'absolute',
            bottom: 98,
            left: 16,
            right: 16,
            backgroundColor: card,
            borderRadius: 20,
            flexDirection: 'row',
            alignItems: 'center',
            paddingLeft: 16,
            elevation: 6,
          }}
        >
          <Text accessibilityRole="alert" style={{ flex: 1, color: ink }}>
            {t(cart.failed ? 'storage' : error)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            style={{ padding: 16 }}
            onPress={() => fail(undefined)}
          >
            <X color={ink} size={18} />
          </Pressable>
        </View>
      )}
    </Context.Provider>
  );
}

export function Favorite({
  item,
  store = false,
}: {
  item: Dish | Shop;
  store?: boolean;
}) {
  const { t } = useApp();
  const { saved, pending, save } = useActions();
  const type = store ? 'stores' : 'products';
  const active = saved[type].includes(item.id),
    busy = pending.has(type + item.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(active ? 'unsave' : 'saveItem') + ' ' + item.name}
      accessibilityState={{ selected: active, busy }}
      disabled={busy}
      style={({ pressed }) => ({
        position: 'absolute',
        top: 7,
        right: 7,
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 20,
        backgroundColor: '#080909a8',
        opacity: pressed ? 0.78 : 1,
      })}
      hitSlop={4}
      onPress={() => save(item, store)}
    >
      {busy ? (
        <ActivityIndicator color="white" size="small" />
      ) : (
        <Heart
          size={19}
          color={active ? '#ff718d' : 'white'}
          fill={active ? '#ff718d' : 'transparent'}
        />
      )}
    </Pressable>
  );
}
export function QuickAdd({ dish, open }: { dish: Dish; open: () => void }) {
  const { t, motion } = useApp();
  const { width, fontScale } = useWindowDimensions();
  const tight = width < 350 || fontScale > 1.1;
  const { counts, pending, add } = useActions();
  const busy = pending.has('add' + dish.id),
    choose = !!dish.has_options || !!dish.options?.length;
  const count = counts.get(dish.id) || 0;
  const Icon = tight && choose ? SlidersHorizontal : Plus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy }}
      accessibilityLabel={t(choose ? 'choose' : 'add') + ' ' + dish.name}
      hitSlop={4}
      disabled={busy}
      onPress={() => add(dish, open)}
      style={({ pressed }) => ({
        minHeight: 36,
        borderRadius: 24,
        paddingHorizontal: tight ? 10 : 8,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        backgroundColor: pressed ? '#045c45' : '#047857',
        transform: [{ scale: motion && pressed ? 0.95 : 1 }],
      })}
    >
      {busy ? (
        <ActivityIndicator color="white" size="small" />
      ) : (
        <>
          <Icon size={14} color="white" strokeWidth={2.6} />
          {(!tight || !!count) && (
            <Text
              style={{ color: 'white', fontSize: 12, fontWeight: '700' }}
              accessibilityLiveRegion="polite"
            >
              {tight
                ? count
                : choose
                  ? t('choose')
                  : count
                    ? count + ' ' + t('inCart')
                    : t('addShort')}
            </Text>
          )}
        </>
      )}
    </Pressable>
  );
}

type Result<T> = T[] | { results: T[]; next?: string };
export function useSaved() {
  const { saved } = useActions();
  const products = useResource<Result<Dish>>(
    saved.products.length ? 'products/?favorites=1' : '',
    true,
  );
  const [page, go] = useState(1);
  const lastSize = useRef(saved.stores.length);
  const stores = useResource<Result<Shop>>(
    saved.stores.length ? 'auth/users/me/favorites/?page=' + page : '',
    true,
  );
  const more =
    !!stores.data && !Array.isArray(stores.data) && !!stores.data.next;
  useEffect(() => {
    if (lastSize.current !== saved.stores.length) {
      lastSize.current = saved.stores.length;
      // Deletions move later stores across page boundaries.
      if (page > 1) go(1);
      else if (more) stores.retry();
    }
  }, [page, saved.stores.length, more, stores.retry]);
  function list<T extends { id: number }>(
    res: Result<T> | undefined,
    ids: number[],
  ) {
    return ((Array.isArray(res) ? res : res?.results) || []).filter((item) =>
      ids.includes(item.id),
    );
  }
  return {
    more,
    page,
    go,
    products: list(products.data, saved.products),
    stores: list(stores.data, saved.stores),
    error: products.error || stores.error,
    busy:
      products.refreshing ||
      stores.refreshing ||
      !!(saved.stores.length && !stores.data) ||
      !!(saved.products.length && !products.data),
    retry: () => {
      products.retry();
      stores.retry();
    },
  };
}
