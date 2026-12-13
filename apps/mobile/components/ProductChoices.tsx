import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Check, Minus, Plus } from 'lucide-react-native';
import type { Product, CartItem } from '../types';
import { useUser } from '../context/UserContext';
import {
  availableQuantity, initialOptions, limits, mergeCart, toggleChoice, unitPrice, validGroup,
} from '../../web/src/utils/pricing/productOptions';
import PriceDisplay from './PriceDisplay';
import { triggerSelectionHaptic } from '../hooks/useHaptics';

type Props = {
  product: Product;
  store: unknown;
  previous?: CartItem;
  onDone: () => void;
  light?: boolean;
};

export default function ProductChoices({ product, store, previous, onDone, light }: Props) {
  const { cart, updateCart } = useUser();
  const [quantity, setQuantity] = useState(previous?.quantity ?? 1);
  const [values, setValues] = useState<Record<string, string | string[]>>(
    () => ({ ...initialOptions(product), ...previous?.selected_options })
  );
  const [error, setError] = useState('');
  const main = light ? '#101010' : '#FFFFFF';
  const muted = light ? '#53535C' : '#B4B4BC';
  const contrast = light ? '#FFFFFF' : '#101010';
  const lineColor = light ? '#D6D6D8' : '#333338';
  const groups = product.options || [];
  const incomplete = groups.find(group => !validGroup(group, values[group.id]));
  const otherUnits = cart.reduce((n, line) =>
    line !== previous && line.product?.id === product.id ? n + line.quantity : n, 0);
  const capacity = Math.min(999999, availableQuantity(cart, product, previous));
  const draft = { product, store, quantity, selected_options: values };
  const price = unitPrice(draft, quantity + otherUnits);
  const unavailable = !store || product.is_active === false || product.computed_is_available === false;
  const reason = unavailable ? 'Currently unavailable'
    : quantity > capacity ? (capacity ? 'Only ' + capacity + ' available' : 'No more stock available')
    : incomplete ? 'Complete ' + incomplete.title : '';

  function confirm() {
    if (reason) return;
    const next = mergeCart(cart, { ...draft, id: previous?.id ?? Math.random().toString() }, previous);
    if (!next) {
      setError('Review your selections or reopen this product from the menu.');
      return;
    }
    updateCart(next);
    triggerSelectionHaptic();
    onDone();
  }

  return <View style={styles.container}>
    {groups.map(group => {
      const [min, max] = limits(group);
      const single = group.type === 'single';
      const value = values[group.id];
      const selected = Array.isArray(value) ? value : value ? [value] : [];
      const rule = min === max ? 'Choose ' + min
        : min ? 'Choose ' + min + '–' + max : 'Optional · up to ' + max;
      return <View key={group.id}>
        <Text style={[styles.title, { color: main }]}>{group.title}</Text>
        <Text style={{ color: muted }}>{rule}</Text>
        {group.choices.map(choice => {
          const active = selected.includes(choice.id);
          const disabled = !single && !active && selected.length >= max;
          return <Pressable key={choice.id} disabled={disabled}
            accessibilityRole={single ? 'radio' : 'checkbox'} accessibilityState={{ checked: active, disabled }}
            onPress={() => {
              setError('');
              setValues(old => ({ ...old, [group.id]: toggleChoice(group, old[group.id], choice.id) }));
            }}
            style={[styles.row, { borderBottomColor: lineColor, opacity: disabled ? .45 : 1 }]}>
            <View style={[styles.mark, { borderRadius: single ? 12 : 5, borderColor: active ? main : muted,
              backgroundColor: active ? main : 'transparent' }]}>
              {active && <Check color={contrast} size={15} />}
            </View>
            <Text style={{ color: main, flex: 1 }}>{choice.name}</Text>
            {!!Number(choice.price_delta) && <Text style={{ color: muted }}>
              +<PriceDisplay amount={choice.price_delta ?? 0} />
            </Text>}
          </Pressable>;
        })}
        {single && !min && !!selected.length && <Pressable accessibilityRole="button"
          style={styles.control} onPress={() => setValues(old => ({ ...old, [group.id]: '' }))}>
          <Text style={{ color: muted }}>Clear selection</Text>
        </Pressable>}
      </View>;
    })}
    {!!product.volume_prices?.length && <View>
      <Text style={[styles.title, { color: main }]}>Quantity pricing · before extras</Text>
      {product.volume_prices.map(tier => {
        const target = tier.min_quantity - otherUnits;
        const disabled = target < 1 || target > capacity;
        return <Pressable key={tier.min_quantity} disabled={disabled} accessibilityRole="button"
          onPress={() => setQuantity(target)} style={styles.control}>
          <Text style={{ color: disabled ? muted : main }}>{tier.min_quantity}+ combined · <PriceDisplay amount={tier.unit_price} /> each</Text>
        </Pressable>;
      })}
    </View>}
    <View style={[styles.row, { borderBottomColor: lineColor }]}>
      <Text style={{ flex: 1, color: main }}><PriceDisplay amount={price} /> each</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" style={styles.control}
        onPress={() => setQuantity(n => n - 1)} disabled={quantity <= 1}>
        <Minus size={18} color={quantity <= 1 ? muted : main} />
      </Pressable>
      <Text style={{ color: main }}>{quantity}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" style={styles.control}
        onPress={() => setQuantity(n => n + 1)} disabled={quantity >= capacity}>
        <Plus size={18} color={quantity >= capacity ? muted : main} />
      </Pressable>
    </View>
    {!!error && <Text accessibilityRole="alert" style={{ color: main }}>{error}</Text>}
    <Pressable disabled={!!reason} accessibilityRole="button" onPress={confirm}
      style={[styles.confirm, { backgroundColor: main, opacity: reason ? .65 : 1 }]}>
      <Text style={{ color: contrast, fontWeight: '700' }}>
        {reason || (previous ? 'Update cart' : 'Add to cart')}
        {!reason && <> · <PriceDisplay amount={price * quantity} /></>}
      </Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 16, marginVertical: 16, paddingBottom: 36 },
  title: { fontWeight: '700', fontSize: 16, marginBottom: 4 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  mark: { width: 21, height: 21, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  control: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  confirm: { minHeight: 50, paddingHorizontal: 16, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
