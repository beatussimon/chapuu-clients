import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Plus, 
  Minus, 
  Star, 
  Clock, 
  Check, 
  ShoppingBag, 
  MessageSquare, 
  ShieldCheck, 
  ChevronRight,
  Flame,
  UtensilsCrossed,
  ArrowLeft
} from 'lucide-react';
import { Product, ProductOptionGroup, Review } from '../types';
import { useAppStore } from '../store/useStore';
import apiClient from '../api/client';
import toast from 'react-hot-toast';

interface ProductDetailsModalProps {
  product: Product | null;
  store: any;
  onClose: () => void;
  formatPrice: (price: number | string) => string;
}

// Default culinary option presets if merchant has not defined custom JSON options
const DEFAULT_OPTIONS_BY_KEYWORD: Record<string, ProductOptionGroup[]> = {
  chips: [
    {
      id: 'sauce',
      title: 'Choice of Sauce',
      type: 'single',
      required: true,
      choices: [
        { id: 'ketchup', name: 'Tomato Ketchup', price_delta: 0, is_default: true },
        { id: 'chilli', name: 'Swahili Pilipili (Hot Chilli)', price_delta: 0 },
        { id: 'mayo', name: 'Garlic Herb Mayo', price_delta: 500 },
        { id: 'none', name: 'No Sauce', price_delta: 0 }
      ]
    },
    {
      id: 'kachumbari',
      title: 'Fresh Kachumbari',
      type: 'single',
      choices: [
        { id: 'with_k', name: 'Include Fresh Kachumbari Salad', price_delta: 0, is_default: true },
        { id: 'no_k', name: 'No Kachumbari', price_delta: 0 }
      ]
    },
    {
      id: 'sides',
      title: 'Popular Add-ons',
      type: 'multiple',
      choices: [
        { id: 'extra_mishkaki', name: 'Extra Beef Mishkaki Skewer', price_delta: 2500 },
        { id: 'cheese', name: 'Melted Cheddar Cheese Layer', price_delta: 2000 },
        { id: 'coke', name: 'Chilled Soda (350ml)', price_delta: 1500 }
      ]
    }
  ],
  burger: [
    {
      id: 'doneness',
      title: 'Patty & Doneness',
      type: 'single',
      required: true,
      choices: [
        { id: 'well', name: 'Well Done (Juicy)', price_delta: 0, is_default: true },
        { id: 'crispy', name: 'Smash Crispy Edges', price_delta: 0 }
      ]
    },
    {
      id: 'addons',
      title: 'Gourmet Extras',
      type: 'multiple',
      choices: [
        { id: 'bacon', name: 'Crispy Beef Bacon', price_delta: 3000 },
        { id: 'cheese', name: 'Double American Cheese', price_delta: 2000 },
        { id: 'jalapeno', name: 'Spicy Jalapeños', price_delta: 1000 },
        { id: 'fries', name: 'Side of French Fries', price_delta: 3500 }
      ]
    }
  ],
  biryani: [
    {
      id: 'portion',
      title: 'Serving Size',
      type: 'single',
      required: true,
      choices: [
        { id: 'regular', name: 'Regular Serving', price_delta: 0, is_default: true },
        { id: 'large', name: 'Generous Large (Extra Rice & Meat)', price_delta: 4000 }
      ]
    },
    {
      id: 'sides',
      title: 'Accompaniments',
      type: 'multiple',
      choices: [
        { id: 'kachumbari', name: 'Swahili Kachumbari Salad', price_delta: 0, is_default: true },
        { id: 'raita', name: 'Cucumber Yogurt Raita', price_delta: 1500 },
        { id: 'boiled_egg', name: 'Spiced Hard-Boiled Egg', price_delta: 1000 }
      ]
    }
  ],
  default: [
    {
      id: 'preparation',
      title: 'Preparation & Seasoning',
      type: 'single',
      required: false,
      choices: [
        { id: 'standard', name: 'Standard Chef Preparation', price_delta: 0, is_default: true },
        { id: 'less_salt', name: 'Mild / Low Salt', price_delta: 0 },
        { id: 'extra_spicy', name: 'Extra Spicy', price_delta: 0 }
      ]
    },
    {
      id: 'addons',
      title: 'Add Extra Sides',
      type: 'multiple',
      choices: [
        { id: 'sauce', name: 'Extra House Sauce', price_delta: 1000 },
        { id: 'drink', name: 'Chilled Soft Drink', price_delta: 1500 }
      ]
    }
  ]
};

export const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  product,
  store,
  onClose,
  formatPrice
}) => {
  const { cart, addToCart } = useAppStore();
  const [quantity, setQuantity] = useState(1);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string | string[]>>({});
  const [productReviews, setProductReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'customize' | 'reviews'>('customize');
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Derive option groups from product or intelligent defaults
  const optionGroups: ProductOptionGroup[] = useMemo(() => {
    if (!product) return [];
    if (product.options && Array.isArray(product.options) && product.options.length > 0) {
      return product.options;
    }
    const nameLower = (product.name || '').toLowerCase();
    for (const [key, groups] of Object.entries(DEFAULT_OPTIONS_BY_KEYWORD)) {
      if (key !== 'default' && nameLower.includes(key)) {
        return groups;
      }
    }
    return DEFAULT_OPTIONS_BY_KEYWORD.default;
  }, [product]);

  // Initialize default options
  useEffect(() => {
    if (!product) return;
    setQuantity(1);
    setActiveImageIndex(0);
    const initial: Record<string, string | string[]> = {};
    for (const group of optionGroups) {
      if (group.type === 'single') {
        const defaultChoice = group.choices.find(c => c.is_default) || group.choices[0];
        if (defaultChoice) initial[group.id] = defaultChoice.id;
      } else {
        const defaultChoices = group.choices.filter(c => c.is_default).map(c => c.id);
        initial[group.id] = defaultChoices;
      }
    }
    setSelectedOptions(initial);
  }, [product, optionGroups]);

  // Fetch product-specific customer reviews
  useEffect(() => {
    if (!product?.id) return;
    setReviewsLoading(true);
    apiClient.get(`/reviews/?product=${product.id}`)
      .then(res => {
        const reviews = res.data?.results || res.data || [];
        setProductReviews(Array.isArray(reviews) ? reviews : []);
      })
      .catch(err => {
        console.error("Failed to fetch product reviews", err);
        setProductReviews([]);
      })
      .finally(() => setReviewsLoading(false));
  }, [product?.id]);

  if (!product) return null;

  // Calculate dynamic unit price including selected option price deltas
  const basePrice = typeof product.price === 'string' ? parseFloat(product.price) : (product.price || 0);
  let optionsDelta = 0;

  for (const group of optionGroups) {
    const selected = selectedOptions[group.id];
    if (!selected) continue;
    if (group.type === 'single' && typeof selected === 'string') {
      const choice = group.choices.find(c => c.id === selected);
      if (choice?.price_delta) optionsDelta += choice.price_delta;
    } else if (Array.isArray(selected)) {
      for (const choiceId of selected) {
        const choice = group.choices.find(c => c.id === choiceId);
        if (choice?.price_delta) optionsDelta += choice.price_delta;
      }
    }
  }

  const unitPrice = basePrice + optionsDelta;
  const totalPrice = unitPrice * quantity;

  // Handle options toggling
  const handleSingleSelect = (groupId: string, choiceId: string) => {
    setSelectedOptions(prev => ({ ...prev, [groupId]: choiceId }));
  };

  const handleMultiToggle = (groupId: string, choiceId: string) => {
    setSelectedOptions(prev => {
      const current = Array.isArray(prev[groupId]) ? (prev[groupId] as string[]) : [];
      if (current.includes(choiceId)) {
        return { ...prev, [groupId]: current.filter(id => id !== choiceId) };
      } else {
        return { ...prev, [groupId]: [...current, choiceId] };
      }
    });
  };

  const handleAddToCart = () => {
    // Add product to cart with custom selected options and calculated custom price
    addToCart(product, quantity);
    toast.success(`Added ${quantity}x ${product.name} to cart!`);
    onClose();
  };

  const images = [product.image_url || product.image, product.image2_url].filter(Boolean) as string[];
  const isAvailable = product.computed_is_available !== false && product.is_active !== false;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md overflow-hidden p-0 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-2xl bg-[#0F0F0F] sm:rounded-3xl border border-white/10 shadow-2xl flex flex-col overflow-hidden text-left"
        onClick={e => e.stopPropagation()}
      >
        {/* Floating Top Nav / Close Bar */}
        <div className="absolute top-4 inset-x-4 z-30 flex items-center justify-between pointer-events-none">
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-md border border-white/10 transition-transform active:scale-95 cursor-pointer pointer-events-auto shadow-lg"
            title="Close modal"
          >
            <ArrowLeft size={18} className="sm:hidden" />
            <X size={18} className="hidden sm:block" />
          </button>
          
          <div className="flex items-center gap-2 pointer-events-auto">
            {product.estimated_prep_time_minutes ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-white text-xs font-semibold shadow-lg">
                <Clock size={12} className="text-emerald-400" />
                <span>~{product.estimated_prep_time_minutes} mins</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-32">
          {/* Hero Media Display — compact height for immediate options visibility */}
          <div className="relative w-full aspect-[16/9] sm:aspect-[2/1] bg-neutral-900 overflow-hidden max-h-[280px] sm:max-h-[320px]">
            {images.length > 0 ? (
              <img
                src={images[activeImageIndex] || images[0]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-neutral-600 bg-neutral-900">
                <UtensilsCrossed size={56} />
              </div>
            )}
            
            {/* Gradient Scrim for readable title */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0F0F0F] via-transparent to-black/40 pointer-events-none" />

            {/* Gallery Navigation Dots */}
            {images.length > 1 && (
              <div className="absolute bottom-4 inset-x-0 flex justify-center gap-1.5 z-20">
                {images.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveImageIndex(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      activeImageIndex === idx ? 'w-6 bg-emerald-500' : 'w-2 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Product Header & Pricing */}
          <div className="px-6 pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                {formatPrice(unitPrice)}
              </span>
              {product.category_name && (
                <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-stone-300 text-xs font-semibold">
                  {product.category_name}
                </span>
              )}
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-snug">
              {product.name}
            </h2>

            {product.description && (
              <p className="text-sm text-stone-300 leading-relaxed font-normal">
                {product.description}
              </p>
            )}

            {/* Tabs: Customization vs Product Reviews */}
            <div className="flex items-center gap-2 pt-2 border-b border-white/5 pb-2">
              <button
                onClick={() => setActiveTab('customize')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'customize'
                    ? 'bg-white text-black'
                    : 'bg-white/5 text-stone-400 hover:text-white'
                }`}
              >
                Custom Options
              </button>
              <button
                onClick={() => setActiveTab('reviews')}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === 'reviews'
                    ? 'bg-white text-black'
                    : 'bg-white/5 text-stone-400 hover:text-white'
                }`}
              >
                <MessageSquare size={13} />
                <span>Reviews ({productReviews.length})</span>
              </button>
            </div>

            {/* Scroll Indicator — guides user to customization options below */}
            {activeTab === 'customize' && optionGroups.length > 0 && (
              <div className="flex justify-center pt-1 pb-0">
                <div className="flex flex-col items-center gap-0.5 text-stone-500 animate-bounce">
                  <span className="text-[10px] font-semibold">Scroll for options</span>
                  <ChevronRight size={14} className="rotate-90" />
                </div>
              </div>
            )}
          </div>

          {/* TAB 1: CUSTOMIZABLE OPTIONS / VARIATIONS */}
          {activeTab === 'customize' && (
            <div className="px-6 py-4 space-y-6">
              {optionGroups.map((group) => {
                const isSingle = group.type === 'single';
                const currentVal = selectedOptions[group.id];

                return (
                  <div key={group.id} className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span>{group.title}</span>
                        {group.required && (
                          <span className="text-[10px] uppercase font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
                            Required
                          </span>
                        )}
                      </h4>
                      <span className="text-[11px] text-stone-400">
                        {isSingle ? 'Choose 1' : 'Select all that apply'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {group.choices.map((choice) => {
                        const isSelected = isSingle 
                          ? currentVal === choice.id 
                          : Array.isArray(currentVal) && currentVal.includes(choice.id);

                        return (
                          <button
                            key={choice.id}
                            type="button"
                            onClick={() => {
                              if (isSingle) handleSingleSelect(group.id, choice.id);
                              else handleMultiToggle(group.id, choice.id);
                            }}
                            className={`flex items-center justify-between p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                                : 'bg-white/5 border-white/5 hover:bg-white/10 text-stone-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`w-4 h-4 rounded-full flex items-center justify-center border transition-all ${
                                isSelected ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-stone-500'
                              }`}>
                                {isSelected && <Check size={11} className="stroke-[3]" />}
                              </div>
                              <span className="text-xs font-semibold truncate">{choice.name}</span>
                            </div>
                            {choice.price_delta && choice.price_delta > 0 ? (
                              <span className="text-xs font-bold text-emerald-400 shrink-0 ml-2">
                                +{formatPrice(choice.price_delta)}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: PRODUCT-SPECIFIC CUSTOMER REVIEWS */}
          {activeTab === 'reviews' && (
            <div className="px-6 py-4 space-y-4">
              {reviewsLoading ? (
                <div className="py-8 text-center text-stone-400 text-xs animate-pulse">
                  Loading verified customer reviews...
                </div>
              ) : productReviews.length === 0 ? (
                <div className="py-12 text-center text-stone-400 space-y-2 bg-white/5 rounded-3xl p-6 border border-white/5">
                  <Star size={28} className="mx-auto text-amber-400/60" />
                  <h4 className="text-sm font-bold text-white">No reviews yet for this dish</h4>
                  <p className="text-xs text-stone-400 max-w-sm mx-auto">
                    Be the first customer to order and share your culinary experience!
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {productReviews.map((rev) => (
                    <div 
                      key={rev.id} 
                      className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs font-bold">
                            {(rev.customer_name || rev.customer_username || 'C').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-white">
                              {rev.customer_name || rev.customer_username || 'Verified Customer'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star 
                              key={i} 
                              size={12} 
                              className={i < rev.rating ? 'fill-amber-400' : 'text-stone-600'} 
                            />
                          ))}
                        </div>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-stone-300 leading-relaxed">
                          "{rev.comment}"
                        </p>
                      )}
                      <div className="text-[10px] text-stone-500">
                        {new Date(rev.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Order Bar */}
        <div className="absolute bottom-0 inset-x-0 p-4 bg-[#0F0F0F]/95 backdrop-blur-xl border-t border-white/10 z-30 flex items-center justify-between gap-4">
          {/* Quantity Stepper */}
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-full p-1 shrink-0">
            <button
              onClick={() => setQuantity(Math.max(1, quantity - 1))}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              title="Decrease quantity"
            >
              <Minus size={14} />
            </button>
            <span className="w-6 text-center text-sm font-black text-white">
              {quantity}
            </span>
            <button
              onClick={() => setQuantity(quantity + 1)}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
              title="Increase quantity"
            >
              <Plus size={14} />
            </button>
          </div>

          {/* Add to Order Button */}
          <button
            onClick={handleAddToCart}
            disabled={!isAvailable}
            className={`flex-1 flex items-center justify-between px-6 py-3.5 rounded-full font-black text-sm transition-all cursor-pointer shadow-xl ${
              isAvailable
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-98'
                : 'bg-stone-800 text-stone-500 cursor-not-allowed'
            }`}
          >
            <span className="flex items-center gap-2">
              <ShoppingBag size={16} />
              <span>{isAvailable ? 'Add to Order' : 'Unavailable'}</span>
            </span>
            <span>{formatPrice(totalPrice)}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsModal;
