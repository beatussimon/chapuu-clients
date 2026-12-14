import { useState, useEffect, type ReactNode } from 'react';
import {
  Pressable,
  View,
  Text,
  ScrollView,
  useWindowDimensions,
  StyleSheet,
} from 'react-native';
import { Image } from 'expo-image';
import {
  ArrowRight,
  BadgeCheck,
  TrendingUp,
  Clock3,
  Star,
  Utensils,
  Store,
  MapPin,
} from 'lucide-react-native';
import { useApp } from './AppState';
import type { MessageKey } from '@chapuu/shared/i18n';
import { uri } from './catalogResource';
import { Favorite, QuickAdd, useSaved } from './CardActions';
import { activePercent, salePrice } from '../../web/src/utils/pricing/price.js';
import type { Shop, Dish, Collection } from './discoveryData';
import { Button } from './AppState';

export function Cover({
  image,
  thumb,
  store = false,
}: {
  image?: string;
  thumb?: string;
  store?: boolean;
}) {
  const { card, muted, motion } = useApp();
  const [failed, setFailed] = useState<string[]>([]);
  const source = [uri(thumb), uri(image)].find((x) => x && !failed.includes(x));
  const Icon = store ? Store : Utensils;
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: card,
          justifyContent: 'center',
          alignItems: 'center',
        },
      ]}
    >
      {source ? (
        <Image
          source={{ uri: source }}
          recyclingKey={source}
          contentFit="cover"
          style={StyleSheet.absoluteFill}
          onError={() => setFailed((prev) => [...prev, source])}
          transition={motion ? 120 : 0}
          cachePolicy="memory-disk"
        />
      ) : (
        <Icon size={27} color={muted} />
      )}
    </View>
  );
}

export function Heading({ label, go }: { label: MessageKey; go?: () => void }) {
  const { ink, card, t } = useApp();
  return (
    <View style={styles.heading}>
      <Text
        accessibilityRole="header"
        style={{
          flex: 1,
          fontSize: 22,
          fontWeight: '800',
          color: ink,
          letterSpacing: -0.55,
        }}
      >
        {t(label)}
      </Text>
      {go && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('view') + ' ' + t(label)}
          style={({ pressed }) => ({
            paddingVertical: 6,
            opacity: pressed ? 0.6 : 1,
          })}
          hitSlop={6}
          onPress={go}
        >
          <View
            style={{
              width: 32,
              height: 32,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 18,
              backgroundColor: card,
            }}
          >
            <ArrowRight size={18} color={ink} />
          </View>
        </Pressable>
      )}
    </View>
  );
}
function Caption({ children }: { children: ReactNode }) {
  return <View style={[styles.caption, { bottom: 8 }]}>{children}</View>;
}
function Skeleton({ size }: { size: number }) {
  const { card } = useApp();
  return (
    <View style={{ gap: 9, width: size }}>
      {[0.86, 0.59, 0.4].map((f) => (
        <View
          key={f}
          style={{
            backgroundColor: card,
            width: size * f,
            borderRadius: 8,
            height: 14,
          }}
        />
      ))}
    </View>
  );
}
// Keep the native shelf and its loading state aligned with web DiscoveryProducts.
const previewSize = (width: number) => (width >= 1024 ? 10 : 6);
export const columnCount = (width: number) =>
  width >= 1024 ? 5 : width >= 600 ? 3 : 2;
export const cardSize = (width: number) =>
  Math.floor((width - 36 - 12 * (columnCount(width) - 1)) / columnCount(width));
function Price({ dish }: { dish: Dish }) {
  const {
    ink,
    accent,
    currency: { format: money },
  } = useApp();
  const [, tick] = useState(0);
  const now = Date.now(),
    percent = activePercent(dish, now);
  const boundary = Math.min(
    ...[dish.discount_starts_at, dish.discount_ends_at]
      .map((v) => (v ? Date.parse(v) : NaN))
      .filter((v) => v > now),
  );
  useEffect(() => {
    if (!Number.isFinite(boundary)) return;
    const timer = setTimeout(
      () => tick((n) => n + 1),
      Math.min(2147483647, Math.max(0, boundary - Date.now() + 10)),
    );
    return () => clearTimeout(timer);
  }, [boundary, now]);
  return (
    <View>
      <Text
        style={{
          color: percent ? accent : ink,
          fontSize: 13,
          fontWeight: '800',
        }}
      >
        {money(salePrice(dish, 1, percent))}
      </Text>
      {!!percent && (
        <Text style={{ fontWeight: '700', color: accent, fontSize: 12 }}>
          -{percent}%
        </Text>
      )}
    </View>
  );
}
function Seller({ label, business }: { label: string; business?: boolean }) {
  const { muted } = useApp();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        flex: 1,
        minWidth: 0,
      }}
    >
      <Text
        numberOfLines={1}
        style={{ fontSize: 12, color: muted, flexShrink: 1, minWidth: 0 }}
      >
        {label}
      </Text>
      {business !== undefined && (
        <BadgeCheck
          size={14}
          color="#15221d"
          fill={business ? '#ffb72f' : '#44e4ad'}
          strokeWidth={1.8}
        />
      )}
    </View>
  );
}

export function DishCard({
  inStore = false,
  dish,
  width,
  onOpen,
  shelf,
}: {
  inStore?: boolean;
  dish?: Dish;
  width: number;
  onOpen: (d: Dish) => void;
  shelf?: Collection;
}) {
  const { card, ink, muted, motion, t } = useApp();
  const { fontScale, height } = useWindowDimensions();
  const short = height < 670;
  const minutes = dish?.estimated_prep_time_minutes;
  const rating = Number(dish?.rating ?? dish?.avg_rating);
  const closed =
    dish?.store_is_open === false || dish?.computed_is_available === false;
  const quick = shelf === 'quick' && !!minutes;
  const popular = shelf === 'popular' && !!dish?.times_ordered;
  const Badge = quick ? Clock3 : TrendingUp;
  const compact = width < 164 || fontScale > 1.1;
  const open = () => dish && onOpen(dish);
  return (
    <View style={{ width, gap: 4 }}>
      <Pressable
        disabled={!dish}
        accessible={!!dish}
        accessibilityRole="button"
        style={({ pressed }) => ({
          gap: 7,
          opacity: pressed ? 0.82 : 1,
          transform: [{ scale: motion && pressed ? 0.975 : 1 }],
        })}
        onPress={open}
      >
        <View
          testID="product-cover"
          style={{
            width,
            height: width,
            borderRadius: 14,
            overflow: 'hidden',
            backgroundColor: card,
          }}
        >
          {dish && (
            <>
              <Cover thumb={dish.thumbnail_url} image={dish.image_url} />
              {(quick || popular) && (
                <View
                  style={[
                    styles.caption,
                    { top: 8, maxWidth: width - 52, paddingHorizontal: 7 },
                  ]}
                >
                  <Badge size={13} color="white" />
                  <Text
                    style={[styles.white, { flexShrink: 1 }]}
                    numberOfLines={1}
                  >
                    {quick
                      ? minutes + ' ' + t(compact ? 'mins' : 'prep')
                      : dish.times_ordered + ' ' + t('ordered')}
                  </Text>
                </View>
              )}
              {rating > 0 && !!dish.review_count && (
                <Caption>
                  <Star size={12} fill="#ffba36" color="#ffba36" />
                  <Text style={styles.white}>
                    {rating.toFixed(1)} ({dish.review_count})
                  </Text>
                </Caption>
              )}
            </>
          )}
        </View>
        {dish ? (
          <View style={{ gap: 4 }}>
            <Text
              numberOfLines={2}
              style={{
                fontWeight: '700',
                fontSize: 14,
                lineHeight: short ? 18 : 20,
                minHeight: (short ? 36 : 40) * fontScale,
                letterSpacing: -0.12,
                color: ink,
              }}
            >
              {dish.name}
            </Text>
            {!inStore && (
              <View
                style={{
                  flexDirection: 'row',
                  gap: 4,
                  alignItems: 'center',
                  minHeight: 16 * fontScale,
                }}
              >
                <Seller
                  label={dish.store_name}
                  business={dish.store_is_business}
                />
                {dish.distance_km != null &&
                  Number.isFinite(+dish.distance_km) && (
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 12, color: muted, flexShrink: 0 }}
                    >
                      {'· ' +
                        Number(Number(dish.distance_km).toFixed(1)) +
                        ' ' +
                        t('km')}
                    </Text>
                  )}
              </View>
            )}
          </View>
        ) : (
          <View
            style={{
              height: (short ? 56 : 60) * fontScale + 44,
              justifyContent: 'space-between',
            }}
          >
            <View style={{ gap: 6 }}>
              {[0.83, 0.44].map((f) => (
                <View
                  key={f}
                  style={{
                    width: width * f,
                    height: 14,
                    backgroundColor: card,
                    borderRadius: 10,
                  }}
                />
              ))}
            </View>
            <View
              style={{
                width: width * 0.74,
                height: 12,
                backgroundColor: card,
                borderRadius: 10,
              }}
            />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View
                style={{
                  width: width * 0.42,
                  height: 14,
                  backgroundColor: card,
                  borderRadius: 10,
                }}
              />
              <View
                style={{
                  width: width * 0.36,
                  height: 36,
                  backgroundColor: card,
                  borderRadius: 22,
                }}
              />
            </View>
          </View>
        )}
      </Pressable>
      {dish && (
        <>
          <Favorite item={dish} />
          <View
            style={{
              flexDirection: 'row',
              minHeight: 40,
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 4,
              flexWrap: 'wrap',
            }}
          >
            <Price dish={dish} />
            {closed ? (
              <Text style={{ fontSize: 12, color: muted }}>
                {t(dish.store_is_open === false ? 'closed' : 'soldOut')}
              </Text>
            ) : (
              <QuickAdd dish={dish} open={open} />
            )}
          </View>
        </>
      )}
    </View>
  );
}
export function CardGrid({
  data,
  onOpen,
  shelf,
}: {
  data?: Dish[];
  onOpen: (d: Dish) => void;
  shelf?: Collection;
}) {
  const { width } = useWindowDimensions();
  const size = cardSize(width);
  const entries =
    data || Array<Dish | undefined>(previewSize(width)).fill(undefined);
  return (
    <View
      style={{
        paddingHorizontal: 18,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        columnGap: 12,
        rowGap: 20,
      }}
    >
      {entries.map((dish, i) => (
        <DishCard
          key={dish?.id ?? 's' + i}
          dish={dish}
          width={size}
          onOpen={onOpen}
          shelf={shelf}
        />
      ))}
    </View>
  );
}
export function DishGrid({
  data,
  label,
  go,
  onOpen,
}: {
  data?: Dish[];
  label: Collection;
  go: () => void;
  onOpen: (d: Dish) => void;
}) {
  const { width } = useWindowDimensions();
  if (data && !data.length) return null;
  return (
    <View testID={'shelf-' + label}>
      <Heading label={label} go={go} />
      <CardGrid
        data={data?.slice(0, previewSize(width))}
        onOpen={onOpen}
        shelf={label}
      />
    </View>
  );
}
export function Places({
  data,
  onOpen,
  go,
  label = 'nearby',
}: {
  label?: MessageKey;
  data?: Shop[];
  onOpen: (shop: Shop) => void;
  go?: () => void;
}) {
  const { ink, card, muted, t } = useApp();
  const { width } = useWindowDimensions();
  const size = cardSize(width);
  if (data && !data.length) return null;
  return (
    <View>
      <Heading label={label} go={go} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.rail}
      >
        {(data || [undefined, undefined, undefined]).map((s, i) => (
          <View key={s?.id ?? i} style={{ width: size }}>
            <Pressable
              accessibilityRole="button"
              disabled={!s}
              accessible={!!s}
              onPress={() => s && onOpen(s)}
              style={({ pressed }) => ({
                width: size,
                gap: 7,
                opacity: pressed ? 0.78 : 1,
              })}
            >
              <View
                testID="store-cover"
                style={{
                  height: size,
                  borderRadius: 17,
                  overflow: 'hidden',
                  backgroundColor: card,
                }}
              >
                {s && <Cover image={s.image_url} store />}
                {s?.is_open === false && (
                  <Caption>
                    <Text style={styles.white}>{t('closed')}</Text>
                  </Caption>
                )}
              </View>
              {s ? (
                <>
                  <Text
                    style={{ fontSize: 15, color: ink, fontWeight: '700' }}
                    numberOfLines={1}
                  >
                    {s.name}
                  </Text>
                  {s.distance_km != null && Number.isFinite(+s.distance_km) && (
                    <View
                      style={{
                        flexDirection: 'row',
                        gap: 3,
                        alignItems: 'center',
                      }}
                    >
                      <MapPin size={13} color={muted} />
                      <Text style={{ color: muted, fontSize: 13 }}>
                        {Number(s.distance_km).toFixed(1)} {t('km')}
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                <Skeleton size={size} />
              )}
            </Pressable>
            {s && <Favorite item={s} store />}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    marginBottom: 6,
    paddingHorizontal: 18,
    gap: 8,
  },
  rail: { gap: 12, paddingHorizontal: 18, alignItems: 'flex-start' },
  caption: {
    position: 'absolute',
    left: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 16,
    backgroundColor: '#080b0cca',
  },
  white: { color: 'white', fontWeight: '700', fontSize: 12 },
});
export function Saved({
  onOpen,
  onShop,
}: {
  onOpen: (d: Dish) => void;
  onShop: (s: Shop) => void;
}) {
  const { products, stores, busy, error, retry, page, more, go } = useSaved();
  const { user, t, muted } = useApp();
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ gap: 16, paddingBottom: 24 }}
    >
      <Heading label="favorites" />
      {error ? (
        <Button label={t('retry')} onPress={retry} />
      ) : busy ? (
        <Text style={{ color: muted, paddingHorizontal: 18 }}>
          {t('loading')}
        </Text>
      ) : !products.length && !stores.length && page === 1 && !more ? (
        <Text style={{ color: muted, paddingHorizontal: 18 }}>
          {t(user ? 'noSaved' : 'loginFav')}
        </Text>
      ) : (
        <>
          <Places data={stores} onOpen={onShop} label="stores" />
          {(page > 1 || more) && (
            <View
              style={{
                paddingHorizontal: 18,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }}
            >
              {page > 1 && (
                <Button
                  secondary
                  label={t('back')}
                  onPress={() => go(page - 1)}
                />
              )}
              {more && (
                <Button
                  secondary
                  label={t('moreResults')}
                  onPress={() => go(page + 1)}
                />
              )}
            </View>
          )}
          <CardGrid data={products} onOpen={onOpen} />
        </>
      )}
    </ScrollView>
  );
}
