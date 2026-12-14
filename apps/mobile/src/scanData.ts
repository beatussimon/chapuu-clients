import {
  storeReference,
  productReference,
  validReference,
} from '../../web/src/utils/publicLinks.js';
export type Destination =
  | { order: string }
  | { store: string; table?: string; action: 'review' | 'reserve' | 'menu' }
  | { product: string | number };

export function destination(
  raw: string,
  localOrigin: string,
): Destination | null {
  if (!raw || raw.length > 1024) return null;
  try {
    const url = new URL(raw);
    if (
      ![
        'https://chapuu.com',
        'https://www.chapuu.com',
        new URL(localOrigin).origin,
      ].includes(url.origin) ||
      url.username ||
      url.password ||
      url.hash
    )
      return null;
    const path = url.pathname.replace(/\/$/, '');
    const parts = path.split('/');
    if (
      parts.length === 4 &&
      validReference(parts[3]) &&
      ((parts[1] === 'verify' && parts[2] === 'order') ||
        (parts[1] === 'order' &&
          ['track', 'details', 'confirmation'].includes(parts[2])))
    )
      return { order: parts[3] };
    if (parts.length === 3 && parts[1] === 'products') {
      const product = productReference(parts[2]);
      return product ? { product } : null;
    }
    const handle =
      parts.length === 2 && parts[1].startsWith('@')
        ? storeReference(parts[1])
        : null;
    if (handle) return { store: handle, action: 'menu' };
    if (!['/scan', '/menu', '/reserve'].includes(path)) return null;
    const values = (key: string) => [
      ...url.searchParams.getAll(key),
      ...url.searchParams.getAll(key + '_id'),
    ];
    const stores = values('store'),
      tables = values('table');
    const action =
      path === '/reserve'
        ? 'reserve'
        : url.searchParams.get('action') || 'menu';
    if (
      stores.length !== 1 ||
      tables.length > 1 ||
      url.searchParams.getAll('action').length > 1 ||
      !validReference(stores[0]) ||
      (tables.length && (!validReference(tables[0]) || action !== 'menu')) ||
      !['review', 'reserve', 'menu'].includes(action)
    )
      return null;
    return {
      store: stores[0],
      table: tables[0],
      action: action as 'review' | 'reserve' | 'menu',
    };
  } catch {
    return null;
  }
}
