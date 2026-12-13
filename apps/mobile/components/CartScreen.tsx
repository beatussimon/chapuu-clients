import StoreName from './StoreName';
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  LayoutAnimation,
  UIManager,
  Modal,
  TouchableOpacity,
  Alert
} from 'react-native';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Trash2,
  ArrowRight,
  Plus,
  Minus,
  ShoppingBag
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { useUser } from '../context/UserContext';
import { colors, spacing, borderRadius } from '../theme';
import OptimizedImage from './OptimizedImage';
import ProductChoices from './ProductChoices';
import { availableQuantity, optionText } from '../../web/src/utils/pricing/productOptions';
import PriceDisplay from './PriceDisplay';
import ScalePressable from './ScalePressable';
import { triggerLightHaptic, triggerSelectionHaptic, triggerHeavyHaptic, triggerMediumHaptic } from '../hooks/useHaptics';
import { CartItem } from '../types';
import { itemStoreId, quoteCart } from '../../web/src/utils/pricing/price';
import { normalizeStoreName } from '../utils/cartNormalizer';

export default function CartScreen() {
  const router = useRouter();
  const [editing, setEditing] = useState<CartItem | null>(null);
  const { cart, updateCart, token, theme } = useUser();


  const isLight = theme === 'light';

  // Palette tokens based on Editorial Monochrome (Option 5)
  const themeColors = useMemo(() => {
    return {
      bg: isLight ? '#FFFFFF' : '#0A0A0A',
      cardBg: isLight ? '#FFFFFF' : '#141414',
      cardBorder: isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)',
      textPrimary: isLight ? '#09090B' : '#FFFFFF',
      textSecondary: isLight ? '#71717A' : '#A1A1AA',
      textMuted: isLight ? '#A1A1AA' : '#71717A',


      pillPrimaryBg: isLight ? '#000000' : '#FFFFFF',
      pillPrimaryText: isLight ? '#FFFFFF' : '#000000',
      pillSecondaryBg: isLight ? '#F4F4F5' : '#1F1F23',

      stepperBg: isLight ? '#F4F4F5' : '#1C1C1E',
      stepperBtnText: isLight ? '#09090B' : '#FFFFFF',

    };
  }, [isLight]);

  const groups = useMemo(() => {
    const byStore = new Map<string, CartItem[]>();
    for (const item of cart) {
      const key = itemStoreId(item) || 'unknown';
      if (!byStore.has(key)) byStore.set(key, []);
      byStore.get(key)!.push(item);
    }
    return Array.from(byStore.entries());
  }, [cart]);

  // Item counts & calculations
  const totalItemCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }, [cart]);

  const adjust = (item: CartItem, delta: number) => {
    if (delta > 0 && item.product && delta > availableQuantity(cart, item.product, undefined)) {
      Alert.alert('Limited stock', 'The store has fewer units available. Check other options in your cart.');
      return;
    }
    triggerMediumHaptic();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    updateCart(cart.flatMap(row => {
      if (row !== item) return [row];
      const quantity = row.quantity + delta;
      return quantity > 0 ? [{ ...row, quantity }] : [];
    }));
  };

  const handleClearCart = () => {
    Alert.alert(
      'Clear Cart',
      'Are you sure you want to remove all items from your cart?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            triggerHeavyHaptic();
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            updateCart([]);
          }
        }
      ]
    );
  };

  if (cart.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: themeColors.bg }]}>
        {/* Top Header */}
        <View style={styles.topHeader}>
          <ScalePressable onPress={() => router.back()} style={[styles.circleBtn, { backgroundColor: themeColors.pillSecondaryBg }]}>
            <ArrowLeft size={20} color={themeColors.textPrimary} />
          </ScalePressable>
          <View style={styles.headerTitles}>
            <Text style={[styles.headerMainTitle, { color: themeColors.textPrimary }]}>Your cart</Text>
            <Text style={[styles.headerSubtitle, { color: themeColors.textSecondary }]}>0 items</Text>
          </View>
        </View>

        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIconCircle, { backgroundColor: themeColors.pillSecondaryBg }]}>
            <ShoppingBag size={48} color={themeColors.textMuted} />
          </View>
          <Text style={[styles.emptyTitle, { color: themeColors.textPrimary }]}>Your cart is empty</Text>
          <Text style={[styles.emptySubtitle, { color: themeColors.textSecondary }]}>
            Add items from your favorite restaurants to get started!
          </Text>
          <ScalePressable
            onPress={() => router.push('/')}
            style={[styles.emptyActionBtn, { backgroundColor: themeColors.pillPrimaryBg }]}
          >
            <Text style={[styles.emptyActionText, { color: themeColors.pillPrimaryText }]}>Browse restaurants</Text>
          </ScalePressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: themeColors.bg }]}>
      <Modal visible={!!editing} animationType="slide" onRequestClose={() => setEditing(null)}>
        <SafeAreaView style={[styles.container, { backgroundColor: themeColors.bg }]}>
          <ScrollView contentContainerStyle={{ padding: 20 }}>
            <TouchableOpacity accessibilityRole="button" style={{ minHeight: 44 }} onPress={() => setEditing(null)}>
              <Text style={{ color: themeColors.textSecondary }}>Cancel</Text>
            </TouchableOpacity>
            {editing?.product && <>
              <Text style={[styles.headerMainTitle, { color: themeColors.textPrimary }]}>{editing.product.name}</Text>
              <ProductChoices product={editing.product} store={editing.store} previous={editing}
                onDone={() => setEditing(null)} light={isLight} />
            </>}
          </ScrollView>
        </SafeAreaView>
      </Modal>
      {/* 1. Header Bar */}
      <View style={styles.topHeader}>
        <ScalePressable onPress={() => router.back()} style={[styles.circleBtn, { backgroundColor: themeColors.pillSecondaryBg }]}>
          <ArrowLeft size={20} color={themeColors.textPrimary} />
        </ScalePressable>
        <View style={styles.headerTitles}>
          <Text style={[styles.headerMainTitle, { color: themeColors.textPrimary }]}>Your cart</Text>
          <Text style={[styles.headerSubtitle, { color: themeColors.textSecondary }]}>
            {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} · {groups.length} {groups.length === 1 ? 'store' : 'stores'}
          </Text>
        </View>
        <TouchableOpacity onPress={handleClearCart} style={styles.clearBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={[styles.clearBtnText, { color: themeColors.textSecondary }]}>Clear</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {groups.map(([storeId, items]) => {
          const store = items[0].store ?? items[0].product?.store;
          const storeName = normalizeStoreName(store);
          const business = typeof store === 'object' && store && 'is_business' in store
            ? store.is_business : undefined;
          const quote = quoteCart(items.filter(row => row.product), store);
          const canCheckout = /^[1-9][0-9]*$/.test(storeId) && items.every(row => row.product?.id && Number.isFinite(Number(row.product.price)));
          return (
          <View key={storeId} style={styles.cartItemsList}>
            <StoreName business={typeof business === 'boolean' ? business : undefined} style={[styles.toPayLabel, { color: themeColors.textPrimary }]}>
              {storeName === 'Unknown Store' ? 'Store ' + storeId : storeName}
            </StoreName>
            {items.map((item, index) => (
              <View
                key={String(item.id ?? index)}
                style={[
                  styles.cartItemCard,
                  {
                    backgroundColor: themeColors.cardBg,
                    borderColor: themeColors.cardBorder
                  }
                ]}
              >
                {/* Dish Thumbnail */}
                <View style={styles.itemImageWrapper}>
                  <OptimizedImage
                    src={typeof item.product?.image_url === 'string' ? item.product.image_url : undefined}
                    style={styles.itemImage}
                    placeholderType="product"
                  />
                </View>

                {/* Dish Content */}
                <View style={styles.itemDetails}>
                  <View style={styles.itemTitleRow}>
                    <Text style={[styles.itemName, { color: themeColors.textPrimary }]} numberOfLines={1}>
                      {item.product?.name}
                    </Text>
                    <ScalePressable onPress={() => adjust(item, -item.quantity)} style={styles.deleteIconBtn}>
                      <Trash2 size={16} color={themeColors.textMuted} />
                    </ScalePressable>
                  </View>

                  {!!item.product?.options?.length && <TouchableOpacity accessibilityRole="button"
                    style={{ minHeight: 44, justifyContent: 'center' }} onPress={() => setEditing(item)}>
                    <Text style={{ color: themeColors.textSecondary }}>{optionText(item) || 'No extras'}</Text>
                    <Text style={{ color: themeColors.textPrimary, fontWeight: '600' }}>Edit options</Text>
                  </TouchableOpacity>}
                  {item.product && item.quantity > 1 && <Text style={{ color: themeColors.textSecondary }}>
                    <PriceDisplay amount={quote.unitPrice(item)} /> each
                  </Text>}
                  {!item.product?.options?.length && item.product?.volume_prices?.map(tier => (
                    <TouchableOpacity key={tier.min_quantity}
                      accessibilityRole="button"
                      accessibilityLabel={'Set quantity to ' + tier.min_quantity}
                      onPress={() => adjust(item, tier.min_quantity - item.quantity)}
                      style={{ minHeight: 44, justifyContent: 'center' }}>
                      <Text style={{ color: themeColors.textPrimary }}>
                        Set {tier.min_quantity} · <PriceDisplay amount={tier.unit_price} /> each before extras
                      </Text>
                    </TouchableOpacity>
                  ))}
                  {/* Quantity Stepper & Price Row */}
                  <View style={styles.itemBottomRow}>
                    {/* Stepper Pill */}
                    <View style={[styles.stepperPill, { backgroundColor: themeColors.stepperBg }]}>
                      <ScalePressable onPress={() => adjust(item, -1)} style={styles.stepperBtn}>
                        <Minus size={14} color={themeColors.stepperBtnText} strokeWidth={2.5} />
                      </ScalePressable>
                      <Text style={[styles.stepperQtyText, { color: themeColors.stepperBtnText }]}>
                        {item.quantity}
                      </Text>
                      <ScalePressable onPress={() => adjust(item, 1)} style={styles.stepperBtn}>
                        <Plus size={14} color={themeColors.stepperBtnText} strokeWidth={2.5} />
                      </ScalePressable>
                    </View>

                    <PriceDisplay amount={item.product ? quote.unitPrice(item) * item.quantity : 0}
                      numberOfLines={1} adjustsFontSizeToFit
                      style={[styles.priceCurrent, { color: themeColors.textPrimary, flexShrink: 1 }]} />
                  </View>
                </View>
              </View>
            ))}
            {quote.volumeSaving > 0 && <Text style={{ color: themeColors.textSecondary }}>
              Quantity savings included · <PriceDisplay amount={quote.volumeSaving} />
            </Text>}
            {quote.discount > 0 ? <Text style={{ color: themeColors.textPrimary }}>
              Online discount ({quote.percent}%) · <PriceDisplay amount={-quote.discount} />
            </Text> : quote.percent > 0 && quote.minimum > quote.subtotal && <Text style={{ color: themeColors.textSecondary }}>
              Add <PriceDisplay amount={quote.minimum - quote.subtotal} /> for {quote.percent}% off online
            </Text>}
            <View style={styles.toPayRow}>
              <View style={[styles.stickyPriceCol, { flex: 1 }]}>
                <Text style={[styles.stickyDeliveryText, { color: themeColors.textSecondary }]}>Items total</Text>
                <PriceDisplay amount={quote.total} adjustsFontSizeToFit numberOfLines={1}
                  style={[styles.stickyPriceText, { color: themeColors.textPrimary }]} />
              </View>
              <ScalePressable accessibilityRole="button" disabled={!canCheckout}
                onPress={() => {
                  triggerSelectionHaptic();
                  if (!token) return router.push('/login');
                  router.push({ pathname: '/checkout', params: { store: storeId } });
                }}
                style={[styles.checkoutMainBtn, { backgroundColor: themeColors.pillPrimaryBg, opacity: canCheckout ? 1 : 0.5 }]}>
                <Text style={[styles.checkoutMainText, { color: themeColors.pillPrimaryText }]}>Checkout</Text>
                <ArrowRight size={18} color={themeColors.pillPrimaryText} />
              </ScalePressable>
            </View>
            {!canCheckout && <Text style={{ color: themeColors.textSecondary }}>Remove unavailable items and add them again from the store.</Text>}
            <ScalePressable onPress={() => router.push({ pathname: '/(tabs)/tab2', params: { store: storeId } })}>
              <Text style={[styles.addMoreText, { color: themeColors.textPrimary, textAlign: 'center', paddingVertical: 8 }]}>Add more items</Text>
            </ScalePressable>
          </View>
          );
        })}
        <View style={{ height: 110 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
  },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: {
    flex: 1,
    marginLeft: 14,
  },
  headerMainTitle: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 16,
  },
  cartItemsList: {
    gap: 12,
  },
  cartItemCard: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  itemImageWrapper: {
    width: 72,
    height: 72,
    borderRadius: 14,
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: '100%',
    borderRadius: 14,
  },
  itemDetails: {
    flex: 1,
    justifyContent: 'space-between',
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  deleteIconBtn: {
    padding: 4,
  },
  itemBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 10,
  },
  stepperBtn: {
    padding: 4,
  },
  stepperQtyText: {
    fontSize: 13,
    fontWeight: '700',
    minWidth: 14,
    textAlign: 'center',
  },
  priceCurrent: {
    fontSize: 15,
    fontWeight: '800',
  },
  addMoreText: {
    fontSize: 14,
    fontWeight: '700',
  },
  toPayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toPayLabel: {
    fontSize: 16,
    fontWeight: '800',
  },
  stickyPriceCol: {
    gap: 2,
  },
  stickyPriceText: {
    fontSize: 18,
    fontWeight: '900',
  },
  stickyDeliveryText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  checkoutMainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 26,
    paddingVertical: 14,
    borderRadius: 9999,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  checkoutMainText: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    marginTop: 60,
  },
  emptyIconCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  emptyActionBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 9999,
  },
  emptyActionText: {
    fontSize: 14,
    fontWeight: '700',
  },
});
