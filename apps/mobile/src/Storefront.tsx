import { useState, useMemo } from 'react';
import {
  Modal,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  Linking,
  Share,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowLeft,
  ChevronRight,
  Star,
  CalendarDays,
  Search,
  Share2,
  MapPin,
  BadgeCheck,
  X,
  Navigation,
  Phone,
} from 'lucide-react-native';
import { Image } from 'expo-image';
import { Button, useApp } from './AppState';
import { useResource, uri } from './catalogResource';
import { Favorite } from './CardActions';
import { DishCard, cardSize, columnCount } from './Rails';
import type { Shop, Dish } from './discoveryData';
import { storePath } from '../../web/src/utils/publicLinks.js';
import { arrivalLabel } from './booking';
import { Gallery } from './Gallery';
import { Reviews } from './Reviews';

export type Place = Shop & {
  panel?: 'menu' | 'info' | 'reviews';
  handle?: string;
  location?: string;
  contact_phone?: string;
  store_type?: string;
  accepts_reservations?: boolean;
  working_hours?: string;
  directions?: string;
  latitude?: string;
  longitude?: string;
  gallery_images?: { image_url?: string; caption: string }[];
  avg_rating?: number;
  review_count?: number;
};
type MenuItem = Dish & {
  category_name?: string;
  is_vegan?: boolean;
  is_vegetarian?: boolean;
};
type Props = {
  place: Place;
  preorder?: string;
  endPreorder: () => void;
  back: () => void;
  open: (item: Dish) => void;
  reserve: (store: Shop) => void;
  orders: () => void;
  table?: string;
};
export function Storefront({
  preorder,
  endPreorder,
  place,
  back,
  open,
  reserve,
  orders,
  table,
}: Props) {
  const { ink, bg, card, muted, accent, t, motion, locale } = useApp();
  const { width } = useWindowDimensions();
  const [zoom, showPhoto] = useState<number>();
  const [panel, view] = useState(place.panel === 'info' ? 'info' : 'menu');
  const [reading, read] = useState(place.panel === 'reviews');
  const [query, search] = useState('');
  const [category, filter] = useState('');
  const [diet, setDiet] = useState(place.diet);
  const [error, fail] = useState(false);
  const details = useResource<Place>(
    'stores/' + (place.public_id || place.id) + '/',
  );
  const menu = useResource<MenuItem[] | { results: MenuItem[] }>(
    'products/?store=' + place.id + (diet ? '&diet=' + diet : ''),
  );
  const info = details.data || place;
  const products = Array.isArray(menu.data) ? menu.data : menu.data?.results;
  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          products?.map((p) => p.category_name).filter((s): s is string => !!s),
        ),
      ),
    [products],
  );
  const current = categories.includes(category) ? category : '';
  const shown = useMemo(
    () =>
      products?.filter(
        (p) =>
          (!current || current === p.category_name) &&
          p.name.toLowerCase().includes(query.toLowerCase().trim()),
      ),
    [products, query, current],
  );
  const image = uri(info.image_url || place.image_url);
  const photos = [
    image,
    ...(info.gallery_images || []).map((g) => uri(g.image_url)),
  ].filter((u): u is string => !!u);
  const cols = columnCount(width),
    size = cardSize(width);
  const rating = Number(info.avg_rating);
  const action = async (fn: () => Promise<unknown>) => {
    fail(false);
    try {
      await fn();
    } catch {
      fail(true);
    }
  };
  const coordinates =
    info.latitude != null && info.longitude != null
      ? info.latitude + ',' + info.longitude
      : info.location;
  const phone = info.contact_phone?.replace(/[^0-9+]/g, '');
  const retry = () => {
    details.retry();
    menu.retry();
  };
  const circle = {
    height: 44,
    width: 44,
    borderRadius: 24,
    backgroundColor: card,
    alignItems: 'center',
    justifyContent: 'center',
  } as const;
  const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
  const label = { color: ink, fontSize: 17, fontWeight: '700' } as const;
  const header = (
    <View style={{ gap: 18, paddingBottom: 18 }}>
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('back')}
          onPress={back}
          style={circle}
        >
          <ArrowLeft size={20} color={ink} />
        </Pressable>
        <Text
          style={{
            color: muted,
            flex: 1,
            textAlign: 'center',
            fontWeight: '600',
          }}
          numberOfLines={1}
        >
          {table
            ? t('tableLabel') + ' ' + table
            : info.handle
              ? '@' + info.handle
              : ''}
        </Text>
        <Pressable
          style={circle}
          accessibilityRole="button"
          accessibilityLabel={t('sharePlace')}
          onPress={() =>
            action(() =>
              Share.share({ message: 'https://chapuu.com' + storePath(info) }),
            )
          }
        >
          <Share2 color={ink} size={19} />
        </Pressable>
      </View>
      <View style={[row, { gap: 16 }]}>
        <View
          style={{
            width: width < 365 ? 86 : 104,
            aspectRatio: 1,
            backgroundColor: card,
            borderRadius: 24,
          }}
        >
          <Pressable
            disabled={!photos.length}
            accessibilityRole="button"
            accessibilityLabel={t('expandPhoto')}
            onPress={() => showPhoto(0)}
            style={{ width: '100%', height: '100%' }}
          >
            <Image
              source={image ? { uri: image } : require('../assets/logo.png')}
              contentFit={image ? 'cover' : 'contain'}
              tintColor={image ? undefined : muted}
              style={{ width: '100%', height: '100%', borderRadius: 24 }}
            />
          </Pressable>
          <Favorite item={info} store />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={[row, { gap: 5 }]}>
            <Text
              style={{
                flexShrink: 1,
                color: ink,
                fontWeight: '800',
                fontSize: width < 365 ? 19 : 21,
                letterSpacing: -0.65,
              }}
            >
              {info.name}
            </Text>
            {info.is_business && (
              <BadgeCheck size={18} fill="#ffbf32" color="#513009" />
            )}
          </View>
          <View style={[row, { flexWrap: 'wrap', gap: 5 }]}>
            <Pressable
              onPress={() => read(true)}
              testID="store-rating"
              accessibilityRole="button"
              accessibilityLabel={
                t('shopFeedback') +
                (rating > 0
                  ? ' ' + rating.toFixed(1) + ' (' + info.review_count + ')'
                  : '')
              }
              style={[row, { minHeight: 44, gap: 5 }]}
            >
              {rating > 0 ? (
                <>
                  <Star size={15} fill="#ffc15b" color="#ffc15b" />
                  <Text style={{ color: ink, fontWeight: '600' }}>
                    {rating.toFixed(1)} ({info.review_count})
                  </Text>
                </>
              ) : (
                <Text style={{ color: ink, fontWeight: '600' }}>
                  {t('placeReviews')}
                </Text>
              )}
              <ChevronRight color={muted} size={15} />
            </Pressable>
            {place.distance_km != null && (
              <Text style={{ color: muted }}>
                {rating > 0 ? ' · ' : ''}
                {place.distance_km} {t('km')}
              </Text>
            )}
          </View>
          <View style={[row, { gap: 6 }]}>
            {info.is_open != null && (
              <Text
                style={{
                  color: info.is_open ? accent : muted,
                  fontWeight: '600',
                }}
              >
                {t(info.is_open ? 'opening' : 'closed')}
              </Text>
            )}
            {!!info.location && (
              <Text numberOfLines={1} style={{ color: muted, flexShrink: 1 }}>
                {info.location}
              </Text>
            )}
          </View>
        </View>
      </View>
      {typeof info.working_hours === 'string' &&
        !!info.working_hours &&
        panel === 'menu' && (
          <Text style={{ color: muted, fontSize: 14 }}>
            {t('workingTime')} · {info.working_hours}
          </Text>
        )}
      {preorder && (
        <View
          style={{
            gap: 8,
            backgroundColor: card,
            padding: 16,
            borderRadius: 20,
          }}
        >
          <Text style={label}>
            {t('arrivalPlan')} · {arrivalLabel(preorder, locale)}
          </Text>
          <Text style={{ color: muted }}>{t('separateMeal')}</Text>
          <Button secondary label={t('endPlan')} onPress={endPreorder} />
        </View>
      )}
      {!preorder && info.accepts_reservations && (
        <Pressable
          accessibilityRole="button"
          onPress={() => reserve(info)}
          style={({ pressed }) => [
            row,
            {
              justifyContent: 'center',
              minHeight: 48,
              borderRadius: 26,
              backgroundColor: ink,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <CalendarDays color={bg} size={18} />
          <Text style={{ fontSize: 16, fontWeight: '700', color: bg }}>
            {t('goBook')}
          </Text>
        </Pressable>
      )}
      <View
        style={{
          flexDirection: 'row',
          borderBottomWidth: 1,
          borderColor: card,
        }}
      >
        {(['menu', 'info'] as const).map((id) => (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: panel === id }}
            onPress={() => view(id)}
            style={{
              flex: 1,
              paddingVertical: 12,
              borderBottomColor: panel === id ? accent : 'transparent',
              borderBottomWidth: 2,
            }}
          >
            <Text
              style={{
                color: panel === id ? ink : muted,
                fontSize: 15,
                fontWeight: '700',
                textAlign: 'center',
              }}
            >
              {t(
                id === 'menu'
                  ? info.store_type === 'SHOP'
                    ? 'goodsTab'
                    : 'menuTab'
                  : 'aboutPlace',
              )}
            </Text>
          </Pressable>
        ))}
      </View>
      {(error || details.error || menu.error) && (
        <>
          <Text accessibilityRole="alert" style={{ color: muted }}>
            {t(error ? 'actionFailed' : 'offline')}
          </Text>
          <Button
            secondary
            label={t('retry')}
            onPress={() => {
              fail(false);
              retry();
            }}
          />
        </>
      )}
      {panel === 'menu' && (
        <>
          <View
            style={[
              row,
              {
                borderRadius: 24,
                paddingHorizontal: 15,
                backgroundColor: card,
                minHeight: 46,
              },
            ]}
          >
            <Search size={18} color={muted} />
            <TextInput
              accessibilityLabel={t('browseHere')}
              placeholder={t('browseHere')}
              placeholderTextColor={muted}
              style={{ flex: 1, minHeight: 44, color: ink, fontSize: 16 }}
              value={query}
              onChangeText={search}
              returnKeyType="search"
            />
            {!!query && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('clear')}
                hitSlop={10}
                onPress={() => search('')}
              >
                <X color={muted} size={18} />
              </Pressable>
            )}
          </View>
          {(categories.length > 1 || diet) && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 8 }}
            >
              {diet && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setDiet(undefined)}
                  style={[
                    row,
                    {
                      backgroundColor: accent + '1a',
                      borderRadius: 24,
                      paddingHorizontal: 16,
                      minHeight: 44,
                    },
                  ]}
                >
                  <Text style={{ color: accent }}>{t(diet)}</Text>
                  <X color={accent} size={14} />
                </Pressable>
              )}
              {['', ...categories].map((c) => (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityState={{ selected: current === c }}
                  onPress={() => filter(c)}
                  style={{
                    minHeight: 44,
                    paddingHorizontal: 16,
                    justifyContent: 'center',
                    borderRadius: 24,
                    backgroundColor: current === c ? ink : card,
                  }}
                >
                  <Text
                    style={{
                      fontWeight: '600',
                      color: current === c ? bg : ink,
                    }}
                  >
                    {c || t('allItems')}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {shown?.length === 0 && (
            <Text style={{ color: muted }}>{t('noResults')}</Text>
          )}
        </>
      )}

      {panel === 'info' && (
        <>
          {!!info.location && (
            <View style={row}>
              <MapPin color={accent} size={20} />
              <Text style={[label, { flex: 1 }]}>{info.location}</Text>
            </View>
          )}
          {!!info.directions && (
            <Text style={{ color: muted, lineHeight: 22 }}>
              {info.directions}
            </Text>
          )}
          {typeof info.working_hours === 'string' && !!info.working_hours && (
            <View style={{ gap: 6 }}>
              <Text style={label}>{t('workingTime')}</Text>
              <Text style={{ color: muted }}>{info.working_hours}</Text>
            </View>
          )}
          {coordinates && (
            <Pressable
              accessibilityRole="button"
              style={[row, { minHeight: 48 }]}
              onPress={() =>
                action(() =>
                  Linking.openURL(
                    'https://www.google.com/maps/search/?api=1&query=' +
                      encodeURIComponent(coordinates),
                  ),
                )
              }
            >
              <Navigation size={18} color={accent} />
              <Text style={{ color: accent, fontWeight: '600' }}>
                {t('directions')}
              </Text>
            </Pressable>
          )}
          {!!phone && (
            <Pressable
              accessibilityRole="button"
              style={[row, { minHeight: 48 }]}
              onPress={() => action(() => Linking.openURL('tel:' + phone))}
            >
              <Phone size={18} color={accent} />
              <Text style={{ color: accent, fontWeight: '600' }}>
                {t('callStore')} · {phone}
              </Text>
            </Pressable>
          )}
          {!!info.gallery_images?.length && (
            <>
              <Text style={label}>{t('storePhotos')}</Text>
              <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
                {info.gallery_images.map(
                  (img, i) =>
                    uri(img.image_url) && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                          showPhoto(photos.indexOf(uri(img.image_url)!))
                        }
                        key={i}
                        style={{ width: size, gap: 6 }}
                      >
                        <Image
                          source={{ uri: uri(img.image_url) }}
                          style={{
                            width: size,
                            height: size,
                            borderRadius: 18,
                          }}
                        />
                        <Text style={{ color: muted }}>{img.caption}</Text>
                      </Pressable>
                    ),
                )}
              </ScrollView>
            </>
          )}
          {!coordinates &&
            !phone &&
            !info.gallery_images?.length &&
            !info.working_hours && (
              <Text style={{ color: muted }}>{t('noDetails')}</Text>
            )}
        </>
      )}
    </View>
  );
  return (
    <>
      <FlatList
        key={cols}
        data={
          panel === 'menu'
            ? shown ||
              (menu.error ? [] : Array<MenuItem | undefined>(4).fill(undefined))
            : []
        }
        numColumns={cols}
        keyExtractor={(item, index) => String(item?.id ?? 's' + index)}
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: 28,
          paddingTop: 6,
        }}
        columnWrapperStyle={
          cols > 1 ? { gap: 12, paddingBottom: 20 } : undefined
        }
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={!!details.data && details.refreshing}
            tintColor={accent}
            onRefresh={retry}
          />
        }
        renderItem={({ item }) => (
          <DishCard inStore dish={item} width={size} onOpen={open} />
        )}
      />
      {zoom !== undefined && photos[zoom] && (
        <Gallery
          photos={photos}
          initial={zoom}
          close={() => showPhoto(undefined)}
        />
      )}
      {reading && (
        <Modal
          transparent
          animationType={motion ? 'fade' : 'none'}
          visible
          onRequestClose={() => read(false)}
        >
          <View
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: 'rgba(0,0,0,0.62)',
            }}
          >
            <Pressable
              accessible={false}
              onPress={() => read(false)}
              style={{ flex: 1 }}
            />
            <View
              accessibilityViewIsModal
              style={{
                backgroundColor: bg,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                width: '100%',
                maxWidth: 560,
                maxHeight: '87%',
                alignSelf: 'center',
                paddingHorizontal: 20,
                paddingTop: 12,
              }}
            >
              <View style={[row, { paddingBottom: 14 }]}>
                <Text
                  numberOfLines={2}
                  style={{
                    color: ink,
                    fontWeight: '800',
                    fontSize: 21,
                    letterSpacing: -0.55,
                    flex: 1,
                  }}
                >
                  {info.name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('close')}
                  onPress={() => read(false)}
                  style={circle}
                >
                  <X size={20} color={ink} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={{ paddingBottom: 46 }}>
                <Reviews
                  store={info.id}
                  orders={() => {
                    read(false);
                    orders();
                  }}
                />
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}
