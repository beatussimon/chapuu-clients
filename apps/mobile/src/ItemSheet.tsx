import {
  activePercent,
  salePrice,
  unitPrice,
} from '../../web/src/utils/pricing/price.js';
import { useState, useRef } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  View,
  Share,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  Check,
  ChevronRight,
  Star,
  Minus,
  Plus,
  X,
  Share2,
} from 'lucide-react-native';
import { Button, useApp } from './AppState';
import { Favorite } from './CardActions';
import { uri } from './catalogResource';
import { Gallery } from './Gallery';
import { ProductLocation, Related } from './Related';
import { Reviews } from './Reviews';
import type { Line, Product, Selections } from './cart';
import {
  validOptions,
  toggleChoice,
  availableQuantity,
} from '../../web/src/utils/pricing/productOptions.js';
import { productPath } from '../../web/src/utils/publicLinks.js';
import type { Dish } from './discoveryData';
type Details = Dish & {
  image2_url?: string;
  is_vegan?: boolean;
  is_vegetarian?: boolean;
  volume_prices?: { min_quantity: number; unit_price: string }[];
};
type Props = {
  product: Details | null;
  close: () => void;
  retry: () => void;
  failed: boolean;
  busy: boolean;
  blocked?: string;
  selected: Selections;
  pick: (s: Selections) => void;
  add: (quantity: number) => void;
  store: (p: Product) => void;
  editing?: Line;
  lines: Line[];
  orders: () => void;
  related: (d: Dish) => void;
};
export function ItemSheet({
  product: p,
  close,
  retry,
  failed,
  busy,
  blocked,
  selected,
  pick,
  add,
  store,
  editing,
  lines,
  orders,
  related,
}: Props) {
  const {
    t,
    bg,
    ink,
    muted,
    card,
    accent,
    user,
    motion,
    currency: { format: money },
  } = useApp();
  const [amount, change] = useState(editing?.quantity || 1);
  const [zoom, showPhoto] = useState(false);
  const [photo, index] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const start = useRef(0),
    jump = useRef(false);
  const go = () =>
    scroll.current?.scrollTo({ y: start.current, animated: motion });
  const [problem, fail] = useState(false);
  const { width, height } = useWindowDimensions();
  const size = Math.min(width - 36, Math.floor(height * 0.47), 480);
  const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
  const heading = { fontWeight: '700', color: ink, fontSize: 18 } as const;
  const circle = {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: card,
    borderRadius: 24,
  } as const;
  const images = p
    ? [uri(p.image_url || p.thumbnail_url), uri(p.image2_url)].filter(
        (x): x is string => !!x,
      )
    : [];
  const item = p && {
    product: p,
    quantity: amount,
    selected_options: selected,
  };
  const already = lines.reduce(
    (n, l) => (l !== editing && l.product.id === p?.id ? n + l.quantity : n),
    0,
  );
  const unit = item ? unitPrice(item, amount + already) : 0;
  const rating = Number(p?.avg_rating ?? p?.rating);
  const max = p ? Math.min(999, availableQuantity(lines, p, editing)) : 0;
  const unavailable =
    !p ||
    p.computed_is_available === false ||
    p.is_active === false ||
    p.store_is_open === false;

  return (
    <SafeAreaView style={{ backgroundColor: bg, flex: 1 }}>
      <View
        style={{
          width: '100%',
          alignSelf: 'center',
          flex: 1,
          maxWidth: 560,
          paddingHorizontal: 18,
        }}
      >
        <View style={[row, { minHeight: 60, justifyContent: 'space-between' }]}>
          <Pressable
            style={circle}
            accessibilityRole="button"
            accessibilityLabel={t('close')}
            onPress={close}
          >
            <X color={ink} size={21} />
          </Pressable>
          {p && (
            <Pressable
              style={[row, { flexShrink: 1, minHeight: 44 }]}
              accessibilityRole="button"
              accessibilityLabel={t('openStore')}
              onPress={() => store(p)}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontSize: 15,
                  color: ink,
                  fontWeight: '600',
                  flexShrink: 1,
                }}
              >
                {p.store_name}
              </Text>
              <ChevronRight size={17} color={muted} />
            </Pressable>
          )}
          {p && (
            <Pressable
              style={circle}
              accessibilityRole="button"
              accessibilityLabel={t('sharePlace')}
              onPress={() => {
                const path = productPath(p);
                if (path)
                  Share.share({ message: 'https://chapuu.com' + path }).catch(
                    () => fail(true),
                  );
              }}
            >
              <Share2 color={ink} size={18} />
            </Pressable>
          )}
        </View>
        {failed ? (
          <Button secondary label={t('retry')} onPress={retry} />
        ) : !p ? (
          <View style={{ gap: 16 }}>
            <View
              style={{
                width: size,
                height: size,
                alignSelf: 'center',
                borderRadius: 24,
                backgroundColor: card,
              }}
            />
            <View
              style={{
                width: '72%',
                borderRadius: 8,
                height: 24,
                backgroundColor: card,
              }}
            />
            <ActivityIndicator color={accent} />
          </View>
        ) : (
          <>
            <ScrollView
              ref={scroll}
              onScrollBeginDrag={() => {
                jump.current = false;
              }}
              onContentSizeChange={() => {
                if (jump.current) go();
              }}
              contentContainerStyle={{ gap: 14, paddingBottom: 28 }}
            >
              {!!images.length && (
                <View
                  style={{
                    width: size,
                    height: size,
                    alignSelf: 'center',
                    borderRadius: 25,
                    backgroundColor: card,
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('expandPhoto')}
                    onPress={() => showPhoto(true)}
                  >
                    <Image
                      source={{ uri: images[photo] }}
                      style={{ width: size, height: size, borderRadius: 25 }}
                      contentFit="cover"
                    />
                  </Pressable>
                  {zoom && (
                    <Gallery
                      photos={images}
                      initial={photo}
                      close={() => showPhoto(false)}
                    />
                  )}
                  <Favorite item={p} />
                  {!!activePercent(p) && (
                    <Text
                      style={{
                        position: 'absolute',
                        left: 12,
                        top: 12,
                        color: '#fff',
                        backgroundColor: '#056e50',
                        padding: 9,
                        borderRadius: 18,
                        fontWeight: '700',
                      }}
                    >
                      -{p.discount_percent}%
                    </Text>
                  )}
                </View>
              )}
              {images.length > 1 && (
                <View style={[row, { justifyContent: 'center' }]}>
                  {images.map((image, i) => (
                    <Pressable
                      key={i}
                      onPress={() => index(i)}
                      accessibilityRole="button"
                      accessibilityLabel={t('storePhotos') + ' ' + (i + 1)}
                      accessibilityState={{ selected: i === photo }}
                      style={{
                        borderRadius: 15,
                        padding: 2,
                        borderWidth: 2,
                        borderColor: i === photo ? accent : card,
                      }}
                    >
                      <Image
                        source={{ uri: image }}
                        style={{ height: 44, width: 44, borderRadius: 10 }}
                      />
                    </Pressable>
                  ))}
                </View>
              )}
              <Text
                accessibilityRole="header"
                style={{
                  color: ink,
                  fontWeight: '800',
                  fontSize: 27,
                  letterSpacing: -0.7,
                }}
              >
                {p.name}
              </Text>
              <View style={[row, { flexWrap: 'wrap' }]}>
                <Text
                  style={{ fontSize: 21, fontWeight: '700', color: accent }}
                >
                  {money(unit)}
                </Text>
                {unit < Number(p.price) && (
                  <Text
                    style={{ textDecorationLine: 'line-through', color: muted }}
                  >
                    {money(p.price)}
                  </Text>
                )}
                <Pressable
                  testID="product-rating"
                  accessibilityRole="button"
                  accessibilityLabel={
                    t('itemFeedback') +
                    (rating > 0
                      ? ' ' + rating.toFixed(1) + ' (' + p.review_count + ')'
                      : '')
                  }
                  onPress={() => {
                    jump.current = true;
                    go();
                  }}
                  style={[row, { gap: 4, minHeight: 44 }]}
                >
                  {rating > 0 ? (
                    <>
                      <Star size={15} color="#efa52e" fill="#efa52e" />
                      <Text style={{ fontWeight: '600', color: ink }}>
                        {rating.toFixed(1)} ({p.review_count})
                      </Text>
                    </>
                  ) : (
                    <Text style={{ fontWeight: '600', color: ink }}>
                      {t('placeReviews')}
                    </Text>
                  )}
                  <ChevronRight size={15} color={muted} />
                </Pressable>
                {!!p.estimated_prep_time_minutes && (
                  <Text style={{ color: muted }}>
                    · {p.estimated_prep_time_minutes} {t('mins')}
                  </Text>
                )}
              </View>
              {(p.is_vegan || p.is_vegetarian) && (
                <Text style={{ color: accent, fontWeight: '600' }}>
                  {t(p.is_vegan ? 'vegan' : 'vegetarian')}
                </Text>
              )}
              {!!p.description && (
                <Text style={{ color: muted, fontSize: 16, lineHeight: 23 }}>
                  {p.description}
                </Text>
              )}
              {!!p.volume_prices?.length && (
                <View style={{ gap: 8 }}>
                  <View style={[row, { flexWrap: 'wrap' }]}>
                    <Text style={heading}>{t('bulk')}</Text>
                    {!!p.options?.length && (
                      <Text style={{ color: muted }}>
                        {t('priceBeforeOptions')}
                      </Text>
                    )}
                  </View>
                  {(p.volume_prices[0].min_quantity > 1
                    ? [
                        { min_quantity: 1, unit_price: p.price },
                        ...p.volume_prices,
                      ]
                    : p.volume_prices
                  ).map((tier, i, tiers) => {
                    const next = tiers[i + 1]?.min_quantity;
                    const active =
                      amount + already >= tier.min_quantity &&
                      (!next || amount + already < next);
                    const target = Math.max(1, tier.min_quantity - already);
                    const disabled =
                      target > max || (!!next && already + target >= next);
                    return (
                      <Pressable
                        key={tier.min_quantity}
                        testID={'tier-' + tier.min_quantity}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled }}
                        disabled={disabled}
                        onPress={() => change(target)}
                        style={[
                          row,
                          {
                            paddingHorizontal: 16,
                            minHeight: 48,
                            borderRadius: 24,
                            backgroundColor: active ? accent + '1f' : card,
                            opacity: disabled ? 0.6 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? accent : ink,
                            fontWeight: '700',
                            flex: 1,
                          }}
                        >
                          {tier.min_quantity}
                          {next ? '–' + (next - 1) : '+'}
                        </Text>
                        <Text style={{ color: active ? accent : ink }}>
                          {money(salePrice(p, tier.min_quantity))}{' '}
                          {t('perPiece')}
                        </Text>
                        {active ? (
                          <Check size={17} color={accent} />
                        ) : (
                          <ChevronRight size={17} color={muted} />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {editing && !validOptions(p, editing.selected_options) && (
                <Text accessibilityRole="alert" style={{ color: muted }}>
                  {t('changedChoices')}
                </Text>
              )}
              {p.options?.map((group) => (
                <View key={group.id} style={{ gap: 8 }}>
                  <Text style={heading}>{group.title}</Text>
                  {group.choices.map((c) => {
                    const chosen =
                      selected[group.id] ?? (group.type === 'single' ? '' : []);
                    const checked = Array.isArray(chosen)
                      ? chosen.includes(c.id)
                      : chosen === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        accessibilityRole={
                          group.type === 'single' ? 'radio' : 'checkbox'
                        }
                        accessibilityState={{ checked }}
                        onPress={() =>
                          pick({
                            ...selected,
                            [group.id]: toggleChoice(group, chosen, c.id),
                          })
                        }
                        style={[
                          row,
                          {
                            paddingHorizontal: 16,
                            minHeight: 50,
                            borderRadius: 25,
                            backgroundColor: checked ? accent + '20' : card,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: checked ? accent : ink,
                            fontWeight: '600',
                            flex: 1,
                          }}
                        >
                          {c.name}
                        </Text>
                        {!!Number(c.price_delta) && (
                          <Text style={{ color: muted }}>
                            + {money(c.price_delta)}
                          </Text>
                        )}
                        {checked && <Check color={accent} size={18} />}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              {!editing && <ProductLocation id={p.store_id} />}
              <View
                onLayout={(e) => {
                  start.current = e.nativeEvent.layout.y;
                }}
                style={{ paddingTop: 12 }}
              >
                <Reviews
                  product={p.id}
                  store={p.store_id}
                  orders={() => {
                    close();
                    orders();
                  }}
                />
              </View>
              {!editing && <Related item={p} open={related} />}
            </ScrollView>
            <View style={{ gap: 10, paddingVertical: 12 }}>
              {amount > max && !unavailable && (
                <Text style={{ color: muted }}>{t('stock')}</Text>
              )}
              {(problem || blocked) && (
                <Text accessibilityRole="alert" style={{ color: muted }}>
                  {blocked || t('actionFailed')}
                </Text>
              )}
              {user && !unavailable && (
                <View style={[row, { justifyContent: 'space-between' }]}>
                  <View
                    style={[row, { borderRadius: 24, backgroundColor: card }]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('less')}
                      style={circle}
                      disabled={amount <= 1}
                      onPress={() => change(amount - 1)}
                    >
                      <Minus size={19} color={amount > 1 ? ink : muted} />
                    </Pressable>
                    <Text style={heading}>{amount}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('plusOne')}
                      disabled={amount >= max}
                      style={circle}
                      onPress={() => change(amount + 1)}
                    >
                      <Plus size={19} color={amount >= max ? muted : ink} />
                    </Pressable>
                  </View>
                  <Text
                    style={[heading, { flexShrink: 1, textAlign: 'right' }]}
                  >
                    {money(unit * amount)}
                  </Text>
                </View>
              )}
              <Button
                label={t(
                  unavailable
                    ? 'unavailable'
                    : user
                      ? editing
                        ? 'updateBag'
                        : 'add'
                      : 'loginCart',
                )}
                disabled={
                  unavailable ||
                  !validOptions(p, selected) ||
                  busy ||
                  amount > max
                }
                onPress={() => add(amount)}
              />
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}
