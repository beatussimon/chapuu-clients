import { usePreferences } from './PreferencesGate';
import { rank } from './preferencesData';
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
import { ArrowRight, ShoppingBag } from 'lucide-react-native';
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
  onHome: () => void;
  onOpen: (d: Dish) => void;
  onShop: (s: Shop) => void;
  order?: string;
  onOrders: () => void;
};
type Mode = 'nearby' | Kind | Collection;

export function Discovery({
  geo,
  visible,
  searching,
  onHome,
  onOpen,
  onShop,
  order,
  onOrders,
}: Props) {
  const { muted, t, ink, accent } = useApp();
  const { prefs } = usePreferences();
  const { height } = useWindowDimensions();
  const compact = height < 670;
  const [recent, saveRecent] = useState<string[]>([]);
  const [mode, go] = useState<Mode>();
  const [wide, widen] = useState(false);
  const area = wide ? geo.replace(/radius=\d+/, 'radius=15') : geo;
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
            {prefs.radius_km !== 15 && (
              <Button
                secondary
                label={t(
                  wide
                    ? prefs.radius_km === 5
                      ? 'narrow'
                      : 'resetRadius'
                    : 'widen',
                )}
                onPress={() => widen(!wide)}
              />
            )}
          </View>
        )}
        {(pending || !!data) && (
          <>
            <DishGrid
              label="quick"
              data={pending ? undefined : rank(data?.quick_bites, prefs)}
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
              data={pending ? undefined : rank(popular, prefs)}
              onOpen={onOpen}
              go={() => go('popular')}
            />
            <DishGrid
              label="rated"
              data={pending ? undefined : rank(data?.highly_rated, prefs)}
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
