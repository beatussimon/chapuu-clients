import { parseLines, storageKey } from './cartRules';
import { useState, useEffect, useRef } from 'react';
import Storage from 'expo-sqlite/kv-store';
import { mergeCart } from '../../web/src/utils/pricing/productOptions.js';

export type Option = {
  id: string;
  title: string;
  type: string;
  choices: { id: string; name: string; price_delta: string }[];
};
export type Product = {
  id: number;
  public_id: string;
  store_id: number;
  store_name: string;
  name: string;
  price: string;
  description?: string;
  options?: Option[];
  store_is_open?: boolean;
  thumbnail_url?: string;
  image_url?: string;
  computed_is_available?: boolean;
  stock_quantity?: number;
  requires_inventory?: boolean;
};
export type Selections = Record<string, string | string[]>;
export type Line = {
  product: Product;
  quantity: number;
  selected_options: Selections;
  store: { id: number; name: string };
};

export function useCart(owner?: string) {
  const key = storageKey(owner);
  const [state, update] = useState<{ key: string | null; lines: Line[] }>({
    key: null,
    lines: [],
  });
  const ref = useRef(state);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let valid = true;
    fail(false);
    function load(lines: Line[]) {
      if (!valid) return;
      ref.current = { key, lines };
      update(ref.current);
    }
    if (key)
      Storage.getItem(key)
        .then((raw) => {
          load(parseLines<Line>(raw));
        })
        .catch(() => {
          if (valid) fail(true);
        });
    else load([]);
    return () => {
      valid = false;
    };
  }, [key]);
  function change(item: Line, previous?: Line) {
    if (!key || ref.current.key !== key) return false;
    const current = ref.current.lines;
    const next: Line[] | null =
      previous && item.quantity === 0
        ? current.filter((line) => line !== previous)
        : mergeCart(current, item, previous);
    if (!next) return false;
    return save(next);
  }
  function clearStore(id: number) {
    return save(ref.current.lines.filter((l) => l.store.id !== id));
  }
  function save(next: Line[]) {
    if (!key || ref.current.key !== key) return false;
    try {
      Storage.setItemSync(key, JSON.stringify(next));
    } catch {
      fail(true);
      return false;
    }
    fail(false);
    ref.current = { key, lines: next };
    update(ref.current);
    return true;
  }
  const ready = !!key && state.key === key;
  return {
    replace: save,
    ready,
    lines: ready ? state.lines : [],
    change,
    clearStore,
    failed,
  };
}
