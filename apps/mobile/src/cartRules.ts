type Entry = {
  product: { id: number; store_id: number };
  store: { id: number };
  quantity: number;
};
export function storageKey(account?: string) {
  return account?.trim() ? 'cart.v1.' + account : null;
}

export function parseLines<T extends Entry>(raw: string | null): T[] {
  if (raw === null) return [];
  const lines = JSON.parse(raw);
  if (
    !Array.isArray(lines) ||
    !lines.every(
      (line) =>
        Number.isSafeInteger(line?.product?.id) &&
        line.product.id > 0 &&
        Number.isSafeInteger(line?.store?.id) &&
        line.store.id > 0 &&
        line.store.id === line.product.store_id &&
        Number.isSafeInteger(line.quantity) &&
        line.quantity > 0,
    )
  )
    throw Error('Invalid cart');
  return lines;
}
