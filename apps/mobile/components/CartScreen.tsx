import React, { useMemo, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Platform, 
  LayoutAnimation, 
  UIManager,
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
  Bike, 
  Plus, 
  Minus, 
  Tag, 
  ChevronRight, 
  Sparkles,
  ShoppingBag
} from 'lucide-react-native';
import { useRouter } from 'expo-router';

import { useUser } from '../context/UserContext';
import { colors, spacing, borderRadius } from '../theme';
import OptimizedImage from './OptimizedImage';
import PriceDisplay from './PriceDisplay';
import ScalePressable from './ScalePressable';
import { triggerLightHaptic, triggerSelectionHaptic, triggerHeavyHaptic, triggerMediumHaptic } from '../hooks/useHaptics';
import { CartItem } from '../types';
import { normalizeStoreId, normalizeStoreName } from '../utils/cartNormalizer';

// Suggested cross-sell items matching mockup ("Pairs well with")
const SUGGESTED_ADDONS = [
  {
    id: 9901,
    name: 'Mirchi ka Salan',
    price: 49,
    image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80',
    is_veg: true,
  },
  {
    id: 9902,
    name: 'Gulab Jamun (2 pc)',
    price: 59,
    image_url: 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?w=400&q=80',
    is_veg: true,
  },
  {
    id: 9903,
    name: 'Garlic Raita Bowl',
    price: 39,
    image_url: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?w=400&q=80',
    is_veg: true,
  }
];

export default function CartScreen() {
  const router = useRouter();
  const { cart, updateCart, userLocation, theme } = useUser();
  const [couponApplied, setCouponApplied] = useState(true);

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
      
      // Inverted Contrast Hero Card (Signature Pattern)
      heroBg: isLight ? '#181614' : '#FAF6F0',
      heroText: isLight ? '#FFFFFF' : '#181614',
      heroSubtext: isLight ? '#A1A1AA' : '#71717A',
      heroBtnBg: isLight ? '#FFFFFF' : '#000000',
      heroBtnText: isLight ? '#000000' : '#FFFFFF',

      // Pills & Buttons
      pillPrimaryBg: isLight ? '#000000' : '#FFFFFF',
      pillPrimaryText: isLight ? '#FFFFFF' : '#000000',
      pillSecondaryBg: isLight ? '#F4F4F5' : '#1F1F23',
      pillSecondaryText: isLight ? '#09090B' : '#FFFFFF',

      // Stepper & Addons
      stepperBg: isLight ? '#F4F4F5' : '#1C1C1E',
      stepperBtnText: isLight ? '#09090B' : '#FFFFFF',
      
      // Accents
      vegColor: '#10B981',
      nonVegColor: '#EF4444',
      savingsBannerBg: isLight ? 'rgba(16, 185, 129, 0.08)' : 'rgba(16, 185, 129, 0.12)',
      savingsBannerText: '#10B981',
      dashedBorder: isLight ? 'rgba(0, 0, 0, 0.15)' : 'rgba(255, 255, 255, 0.18)',
        };
  }, [isLight]);

  // Primary store calculation
  const primaryStoreName = useMemo(() => {
    if (cart.length === 0) return 'Chapuu';
    const firstItem = cart[0];
    const store = (firstItem as any).store || firstItem.product?.store;
    return normalizeStoreName(store) || 'House of Biryani';
  }, [cart]);

  // Item counts & calculations
  const totalItemCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  }, [cart]);

  const itemTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + ((item.product?.price || 0) * (item.quantity || 1)), 0);
  }, [cart]);

  const deliveryFee = 0; // FREE in mockup
  const gstAndCharges = Math.round(itemTotal * 0.05) || 24;
  const couponDiscount = couponApplied ? Math.min(Math.round(itemTotal * 0.4), 120) : 0;
  const totalSavings = couponDiscount + 40; // Including delivery savings
  const toPay = Math.max(0, itemTotal + deliveryFee + gstAndCharges - couponDiscount);

  const handleUpdateQty = (productId: number, delta: number) => {
    triggerMediumHaptic();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    
    const existing = cart.find(c => c.product?.id === productId);
    if (!existing) return;

    if (existing.quantity + delta <= 0) {
      updateCart(cart.filter(c => c.product?.id !== productId));
    } else {
      updateCart(cart.map(c => c.product?.id === productId ? { ...c, quantity: c.quantity + delta } : c));
    }
  };

  const handleRemoveItem = (productId: number) => {
    triggerHeavyHaptic();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    updateCart(cart.filter(item => item.product?.id !== productId));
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

  const handleAddAddon = (addon: typeof SUGGESTED_ADDONS[0]) => {
    triggerLightHaptic();
    const existing = cart.find(c => c.product?.id === addon.id);
    if (existing) {
      handleUpdateQty(addon.id, 1);
    } else {
      const newItem: CartItem = {
        id: addon.id,
        product: {
          id: addon.id,
          name: addon.name,
          price: addon.price,
          image_url: addon.image_url,
          store_id: 1,
          store_name: primaryStoreName,
          description: 'Delicious complement to your meal',
        },
        quantity: 1,
      };
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      updateCart([...cart, newItem]);
    }
  };

  const handleCheckout = () => {
    triggerSelectionHaptic();
    router.push('/checkout');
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
      {/* 1. Header Bar */}
      <View style={styles.topHeader}>
        <ScalePressable onPress={() => router.back()} style={[styles.circleBtn, { backgroundColor: themeColors.pillSecondaryBg }]}>
          <ArrowLeft size={20} color={themeColors.textPrimary} />
        </ScalePressable>
        <View style={styles.headerTitles}>
          <Text style={[styles.headerMainTitle, { color: themeColors.textPrimary }]}>Your cart</Text>
          <Text style={[styles.headerSubtitle, { color: themeColors.textSecondary }]}>
            {totalItemCount} {totalItemCount === 1 ? 'item' : 'items'} · {primaryStoreName}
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
        {/* 2. Delivery Inverted Contrast Hero Card */}
        <View style={[styles.deliveryHeroCard, { backgroundColor: themeColors.heroBg }]}>
          <View style={styles.deliveryHeroLeft}>
            <View style={[styles.deliveryIconBadge, { backgroundColor: isLight ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }]}>
              <Bike size={22} color={themeColors.heroText} />
            </View>
            <View style={styles.deliveryHeroTexts}>
              <Text style={[styles.deliveryHeroTitle, { color: themeColors.heroText }]}>
                Express · 25–35 min
              </Text>
              <Text style={[styles.deliveryHeroSubtitle, { color: themeColors.heroSubtext }]} numberOfLines={1}>
                {userLocation.name ? `Home · ${userLocation.name}` : 'Home · 24 Chapuu Street'}
              </Text>
            </View>
          </View>
          <ScalePressable 
            onPress={() => triggerLightHaptic()} 
            style={[styles.deliveryChangeBtn, { backgroundColor: themeColors.heroBtnBg }]}
          >
            <Text style={[styles.deliveryChangeText, { color: themeColors.heroBtnText }]}>Change</Text>
          </ScalePressable>
        </View>

        {/* 3. Cart Items Card List */}
        <View style={styles.cartItemsList}>
          {cart.map((item) => {
            const isVeg = (item.product as any)?.is_veg !== false;
            const originalPrice = Math.round((item.product?.price || 0) * 1.3);

          return (
              <View 
                key={item.product?.id} 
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
                    {/* Veg / Non-Veg Marker */}
                    <View style={[styles.vegIndicatorSquare, { borderColor: isVeg ? themeColors.vegColor : themeColors.nonVegColor }]}>
                      <View style={[styles.vegIndicatorDot, { backgroundColor: isVeg ? themeColors.vegColor : themeColors.nonVegColor }]} />
                  </View>
                    <Text style={[styles.itemName, { color: themeColors.textPrimary }]} numberOfLines={1}>
                      {item.product?.name}
                    </Text>
                    <ScalePressable onPress={() => handleRemoveItem(item.product?.id || 0)} style={styles.deleteIconBtn}>
                      <Trash2 size={16} color={themeColors.textMuted} />
                    </ScalePressable>
                </View>

                  <Text style={[styles.itemSubtext, { color: themeColors.textSecondary }]} numberOfLines={1}>
                    {primaryStoreName} · Serves 1
                  </Text>

                  {/* Quantity Stepper & Price Row */}
                  <View style={styles.itemBottomRow}>
                    {/* Stepper Pill */}
                    <View style={[styles.stepperPill, { backgroundColor: themeColors.stepperBg }]}>
                      <ScalePressable onPress={() => handleUpdateQty(item.product?.id || 0, -1)} style={styles.stepperBtn}>
                        <Minus size={14} color={themeColors.stepperBtnText} strokeWidth={2.5} />
                      </ScalePressable>
                      <Text style={[styles.stepperQtyText, { color: themeColors.stepperBtnText }]}>
                        {item.quantity}
                      </Text>
                      <ScalePressable onPress={() => handleUpdateQty(item.product?.id || 0, 1)} style={styles.stepperBtn}>
                        <Plus size={14} color={themeColors.stepperBtnText} strokeWidth={2.5} />
                      </ScalePressable>
              </View>

                    {/* Price & Strikethrough */}
                    <View style={styles.priceContainer}>
                      <Text style={[styles.priceCurrent, { color: themeColors.textPrimary }]}>
                        ₹{(item.product?.price || 0) * item.quantity}
                      </Text>
                      {originalPrice > 0 && (
                        <Text style={[styles.priceOriginal, { color: themeColors.textMuted }]}>
                          ₹{originalPrice * item.quantity}
                        </Text>
              )}
                      </View>
                      </View>
                    </View>
            </View>
          );
        })}
        </View>

        {/* 4. Add More Items Button */}
                        <ScalePressable 
                          onPress={() => {
            triggerSelectionHaptic();
            router.push('/');
                          }} 
          style={[styles.addMoreBtn, { borderColor: themeColors.dashedBorder }]}
                        >
          <Plus size={16} color={themeColors.textPrimary} strokeWidth={2.2} />
          <Text style={[styles.addMoreText, { color: themeColors.textPrimary }]}>Add more items</Text>
                        </ScalePressable>

        {/* 5. Applied Coupon Strip */}
        <View style={[styles.couponCard, { backgroundColor: themeColors.cardBg, borderColor: themeColors.cardBorder }]}>
          <View style={styles.couponLeft}>
            <View style={[styles.couponIconCircle, { backgroundColor: themeColors.pillSecondaryBg }]}>
              <Tag size={18} color={themeColors.textPrimary} />
            </View>
            <View style={styles.couponTexts}>
              <Text style={[styles.couponCode, { color: themeColors.textPrimary }]}>
                CHAPUU40 applied
              </Text>
              <Text style={[styles.couponDesc, { color: themeColors.textSecondary }]}>
                40% off up to ₹120
              </Text>
            </View>
          </View>
          <ChevronRight size={18} color={themeColors.textMuted} />
        </View>

        {/* 6. "Pairs well with" Cross-Sell Carousel */}
        <View style={styles.crossSellSection}>
          <Text style={[styles.sectionTitle, { color: themeColors.textPrimary }]}>
            Pairs well with
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.crossSellScroll}>
            {SUGGESTED_ADDONS.map((addon) => (
              <View 
                key={addon.id} 
                style={[
                  styles.addonCard, 
                  { 
                    backgroundColor: themeColors.cardBg, 
                    borderColor: themeColors.cardBorder 
                  }
                ]}
              >
                <OptimizedImage src={addon.image_url} style={styles.addonImage} placeholderType="product" />
                <View style={styles.addonInfo}>
                  <Text style={[styles.addonName, { color: themeColors.textPrimary }]} numberOfLines={1}>
                    {addon.name}
                  </Text>
                  <View style={styles.addonBottomRow}>
                    <Text style={[styles.addonPrice, { color: themeColors.textPrimary }]}>
                      ₹{addon.price}
                    </Text>
                        <ScalePressable 
                      onPress={() => handleAddAddon(addon)} 
                      style={[styles.addonAddBtn, { backgroundColor: themeColors.pillPrimaryBg }]}
                        >
                      <Text style={[styles.addonAddText, { color: themeColors.pillPrimaryText }]}>ADD</Text>
                        </ScalePressable>
                      </View>
                    </View>
                  </View>
                ))}
      </ScrollView>
              </View>

        {/* 7. Bill Details Card */}
        <View style={[styles.billCard, { backgroundColor: themeColors.cardBg, borderColor: themeColors.cardBorder }]}>
          <Text style={[styles.billHeading, { color: themeColors.textPrimary }]}>
            Bill details
          </Text>

          <View style={styles.billRow}>
            <Text style={[styles.billRowLabel, { color: themeColors.textSecondary }]}>Item total</Text>
            <Text style={[styles.billRowValue, { color: themeColors.textPrimary }]}>₹{itemTotal}</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={[styles.billRowLabel, { color: themeColors.textSecondary }]}>Delivery · 2.0 km</Text>
            <Text style={[styles.billRowValue, { color: themeColors.vegColor, fontWeight: '700' }]}>FREE</Text>
          </View>

          <View style={styles.billRow}>
            <Text style={[styles.billRowLabel, { color: themeColors.textSecondary }]}>GST & charges</Text>
            <Text style={[styles.billRowValue, { color: themeColors.textPrimary }]}>₹{gstAndCharges}</Text>
          </View>

          {/* Green Savings Pill Banner */}
          {totalSavings > 0 && (
            <View style={[styles.savingsBanner, { backgroundColor: themeColors.savingsBannerBg }]}>
              <Sparkles size={14} color={themeColors.savingsBannerText} />
              <Text style={[styles.savingsBannerText, { color: themeColors.savingsBannerText }]}>
                You save ₹{totalSavings} on this order
              </Text>
            </View>
          )}

          <View style={[styles.billDivider, { backgroundColor: themeColors.cardBorder }]} />

          <View style={styles.toPayRow}>
            <Text style={[styles.toPayLabel, { color: themeColors.textPrimary }]}>To pay</Text>
            <Text style={[styles.toPayAmount, { color: themeColors.textPrimary }]}>₹{toPay}</Text>
          </View>
        </View>

        {/* Bottom spacer for sticky checkout bar */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* 8. Fixed Bottom Sticky Checkout Bar */}
      <View style={[styles.stickyBottomBar, { backgroundColor: themeColors.cardBg, borderTopColor: themeColors.cardBorder }]}>
        <View style={styles.stickyPriceCol}>
          <Text style={[styles.stickyPriceText, { color: themeColors.textPrimary }]}>
            ₹{toPay}
          </Text>
          <Text style={[styles.stickyDeliveryText, { color: themeColors.vegColor }]}>
            FREE delivery
          </Text>
                </View>
                <ScalePressable
          onPress={handleCheckout} 
          style={[styles.checkoutMainBtn, { backgroundColor: themeColors.pillPrimaryBg }]}
                >
          <Text style={[styles.checkoutMainText, { color: themeColors.pillPrimaryText }]}>
            Checkout
          </Text>
          <ArrowRight size={18} color={themeColors.pillPrimaryText} strokeWidth={2.4} />
                </ScalePressable>
              </View>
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
  // Inverted Contrast Delivery Hero Card
  deliveryHeroCard: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  deliveryHeroLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  deliveryIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deliveryHeroTexts: {
    flex: 1,
  },
  deliveryHeroTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  deliveryHeroSubtitle: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  deliveryChangeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 9999,
  },
  deliveryChangeText: {
    fontSize: 13,
    fontWeight: '700',
  },
  // Cart Items List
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
  vegIndicatorSquare: {
    width: 14,
    height: 14,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegIndicatorDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  deleteIconBtn: {
    padding: 4,
  },
  itemSubtext: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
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
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  priceCurrent: {
    fontSize: 15,
    fontWeight: '800',
  },
  priceOriginal: {
    fontSize: 13,
    textDecorationLine: 'line-through',
  },
  // Add More Button
  addMoreBtn: {
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderRadius: 9999,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addMoreText: {
    fontSize: 14,
    fontWeight: '700',
  },
  // Coupon Strip
  couponCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  couponLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  couponIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponTexts: {
    gap: 2,
  },
  couponCode: {
    fontSize: 14,
    fontWeight: '700',
  },
  couponDesc: {
    fontSize: 12,
    fontWeight: '500',
  },
  // Cross-sell Carousel
  crossSellSection: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  crossSellScroll: {
    gap: 12,
  },
  addonCard: {
    width: 170,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  addonImage: {
    width: '100%',
    height: 100,
  },
  addonInfo: {
    padding: 10,
    gap: 6,
  },
  addonName: {
    fontSize: 13,
    fontWeight: '700',
  },
  addonBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addonPrice: {
    fontSize: 13,
    fontWeight: '800',
  },
  addonAddBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  addonAddText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  // Bill Details Card
  billCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  billHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  billRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  billRowLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  billRowValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  savingsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 8,
    marginTop: 4,
  },
  savingsBannerText: {
    fontSize: 12,
    fontWeight: '700',
  },
  billDivider: {
    height: 1,
    width: '100%',
    marginVertical: 4,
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
  toPayAmount: {
    fontSize: 18,
    fontWeight: '900',
  },
  // Sticky Bottom Bar
  stickyBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  // Empty State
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
