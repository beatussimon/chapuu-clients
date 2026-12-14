import { useState, useEffect } from 'react';
import {
  Text,
  View,
  Pressable,
  ScrollView,
  RefreshControl,
  BackHandler,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  Search,
  SlidersHorizontal,
  ArrowRight,
  ShoppingBag,
} from 'lucide-react-native';
import { Button, useApp } from './AppState';
import { Destinations } from './Destinations';
import { DishGrid, Places } from './Rails';
import type { Feed, Collection, Shop, Dish, Kind } from './discoveryData';
import { useResource } from './catalogResource';
import { Browse } from './Browse';

type Props = {
  geo: string;
  visible: boolean;
  searching: boolean;
  onSearch: () => void;
  onHome: () => void;
  onOpen: (d: Dish) => void;
  onShop: (s: Shop) => void;
  order?: string;
  onOrders: () => void;
};
type Mode = 'nearby' | 'categories' | Kind | Collection;

export function Discovery({
  geo,
  visible,
  searching,
  onSearch,
  onHome,
  onOpen,
  onShop,
  order,
  onOrders,
}: Props) {
  const { muted, card, t, ink, accent } = useApp();
  const { width, height } = useWindowDimensions();
  const compact = height < 670;
  const [recent, saveRecent] = useState<string[]>([]);
  const [mode, go] = useState<Mode>();
  const [wide, widen] = useState(false);
  const area = wide ? geo.replace('radius=5', 'radius=15') : geo;
  const feed = useResource<Feed>('stats/billboard/?' + area);
  const { data } = feed;
  const behind = searching || !!mode;
  const back = () => {
    go(undefined);
    onHome();
  };
  useEffect(() => {
    if (searching) go(undefined);
  }, [searching]);
  useEffect(() => {
    if (Platform.OS !== 'android' || !visible || !behind) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => sub.remove();
  }, [visible, behind]);
  const popular = data?.popular_dishes?.length
    ? data.popular_dishes
    : data?.trending_items;
  const empty =
    data &&
    ![data.quick_bites, data.top_stores, popular, data.highly_rated].some(
      (a) => a?.length,
    );
  const pending = !data && !feed.error;
  return (
    <View style={{ display: visible ? 'flex' : 'none', flex: 1, minHeight: 0 }}>
      <ScrollView
        style={{ display: behind ? 'none' : 'flex', flex: 1 }}
        contentContainerStyle={{
          gap: compact ? 10 : 16,
          paddingTop: compact ? 0 : 6,
          paddingBottom: 32,
        }}
        refreshControl={
          <RefreshControl
            refreshing={feed.refreshing && !!data}
            onRefresh={feed.retry}
            tintColor={accent}
          />
        }
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingHorizontal: 18,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('search')}
            onPress={onSearch}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              minHeight: compact ? 44 : 50,
              gap: 10,
              backgroundColor: card,
              borderRadius: 26,
              paddingHorizontal: 16,
            }}
          >
            <Search size={20} color={muted} />
            <Text
              style={{ flex: 1, fontSize: 15, color: muted }}
              numberOfLines={1}
            >
              {t(width < 350 ? 'shortHint' : 'searchHint')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('categories')}
            onPress={() => go('categories')}
            style={{
              width: compact ? 44 : 49,
              height: compact ? 44 : 49,
              borderRadius: 25,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: card,
            }}
          >
            <SlidersHorizontal color={ink} size={20} />
          </Pressable>
        </View>
        <Destinations go={go} />
        {!!order && (
          <Pressable
            accessibilityRole="button"
            onPress={onOrders}
            style={{
              marginHorizontal: 18,
              padding: 16,
              borderRadius: 18,
              backgroundColor: accent + '18',
              gap: 12,
              alignItems: 'center',
              flexDirection: 'row',
            }}
          >
            <ShoppingBag color={accent} size={20} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: ink, fontWeight: '700' }}>
                {t('active')}
              </Text>
              <Text numberOfLines={1} style={{ color: muted }}>
                {order}
              </Text>
            </View>
            <ArrowRight color={ink} size={18} />
          </Pressable>
        )}
        {feed.error && (
          <View style={{ paddingHorizontal: 18, gap: 10 }}>
            <Text accessibilityRole="alert" style={{ color: muted }}>
              {t('offline')}
            </Text>
            <Button label={t('retry')} onPress={feed.retry} />
          </View>
        )}
        {(empty || wide) && (
          <View style={{ paddingHorizontal: 18, gap: 10 }}>
            {empty && (
              <Text style={{ color: muted, textAlign: 'center' }}>
                {t('noResults')}
              </Text>
            )}
            <Button
              secondary
              label={t(wide ? 'narrow' : 'widen')}
              onPress={() => widen(!wide)}
            />
          </View>
        )}
        {(pending || !!data) && (
          <>
            <DishGrid
              label="quick"
              data={pending ? undefined : data?.quick_bites || []}
              onOpen={onOpen}
              go={() => go('quick')}
            />
            <Places
              data={pending ? undefined : data?.top_stores || []}
              onOpen={onShop}
              go={() => go('nearby')}
            />
            <DishGrid
              label="popular"
              data={pending ? undefined : popular || []}
              onOpen={onOpen}
              go={() => go('popular')}
            />
            <DishGrid
              label="rated"
              data={pending ? undefined : data?.highly_rated || []}
              onOpen={onOpen}
              go={() => go('rated')}
            />
          </>
        )}
      </ScrollView>
      {behind && (
        <Browse
          recent={recent}
          saveRecent={saveRecent}
          key={searching ? 'search' : mode}
          geo={area}
          mode={searching ? undefined : mode}
          back={back}
          onOpen={onOpen}
          onShop={onShop}
        />
      )}
    </View>
  );
}
