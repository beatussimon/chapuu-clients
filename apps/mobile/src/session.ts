import * as SecureStore from 'expo-secure-store';
import { API_URL } from './config';

export type Customer = {
  loyalty_points?: number;
  favorite_products?: number[];
  favorite_stores?: number[];
  id: number;
  username: string;
  first_name: string;
  last_name?: string;
  review_display_name?: string;
  phone_number?: string;
  email?: string;
  profile_picture?: string;
  role: 'CUSTOMER';
  public_id: string;
};
type Tokens = { access: string; refresh: string };
const KEY = 'chapuu.session.v1';
let revision = 0;
let refreshInFlight: Promise<Tokens | null> | null = null;
let writing = Promise.resolve();
function store(session: Tokens | null) {
  writing = writing
    .catch(() => {})
    .then(() =>
      session
        ? SecureStore.setItemAsync(KEY, JSON.stringify(session), {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          })
        : SecureStore.deleteItemAsync(KEY),
    );
  return writing;
}
async function read(): Promise<Tokens | null> {
  await writing;
  const item = await SecureStore.getItemAsync(KEY);
  if (!item) return null;
  const tokens = JSON.parse(item);
  return typeof tokens.access === 'string' && typeof tokens.refresh === 'string'
    ? tokens
    : null;
}
export async function request(path: string, options: RequestInit = {}) {
  const url = new URL(path, API_URL);
  if (!url.href.startsWith(API_URL)) throw Error('Invalid path');
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, 15000);
  if (options.signal?.aborted) abort();
  options.signal?.addEventListener('abort', abort);
  try {
    return await fetch(url.href, {
      ...options,
      credentials: 'omit',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
export function post(path: string, fields: Record<string, string | boolean>) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
}
export async function signOut() {
  revision++;
  refreshInFlight = null;
  await store(null);
}
const withToken = (options: RequestInit, access: string) => {
  const headers = new Headers(options.headers);
  headers.set('Authorization', 'Bearer ' + access);
  return { ...options, headers };
};
export async function authenticate(username: string, password: string) {
  await signOut();
  const original = revision;
  const result = await post('token/', { username, password });
  if (!result.ok) return null;
  const tokens: Tokens = await result.json();
  if (!tokens.access || !tokens.refresh) return null;
  const me = await request('auth/users/me/', withToken({}, tokens.access));
  if (!me.ok || original !== revision) return null;
  const user = await me.json();
  if (user.role !== 'CUSTOMER') return { work: true as const };
  if (original !== revision) return null;
  await store({ access: tokens.access, refresh: tokens.refresh });
  return { work: false as const, user: user as Customer };
}
async function renew(
  previous: Tokens,
  original: number,
): Promise<Tokens | null> {
  const latest = await read();
  if (!latest || revision !== original) return null;
  if (latest.access !== previous.access) return latest;
  const result = await post('token/refresh/', { refresh: latest.refresh });
  if (revision !== original) return null;
  if (!result.ok) {
    if (result.status === 401 || result.status === 400) await signOut();
    return null;
  }
  const value = await result.json();
  if (!value.access || revision !== original) return null;
  const updated = {
    access: value.access,
    refresh: value.refresh || latest.refresh,
  };
  await store(updated);
  return updated;
}
export async function apiFetch(path: string, options: RequestInit = {}) {
  const original = revision;
  const session = await read();
  if (!session || original !== revision) throw Error('Sign in required');
  let response = await request(path, withToken(options, session.access));
  if (response.status === 401 && original === revision) {
    if (!refreshInFlight)
      refreshInFlight = renew(session, original).finally(() => {
        if (original === revision) refreshInFlight = null;
      });
    const updated = await refreshInFlight;
    if (updated && original === revision)
      response = await request(path, withToken(options, updated.access));
  }
  if (original !== revision) throw Error('Session changed');
  return response;
}
export async function restoreSession(): Promise<Customer | null> {
  if (!(await read())) return null;
  const response = await apiFetch('auth/users/me/');
  if (!response.ok) return null;
  const me = await response.json();
  if (me.role === 'CUSTOMER') return me;
  await signOut();
  return null;
}
