import { useState, useEffect } from 'react';
import { request, apiFetch } from './session';
import { API_URL } from './config';
export const money = (v: number | string) =>
  'TSh ' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 });

export function uri(path?: string) {
  if (!path) return undefined;
  try {
    const url = new URL(path, API_URL);
    return url.origin === new URL(API_URL).origin ? url.href : undefined;
  } catch {
    return undefined;
  }
}

export function useResource<T>(path: string, secure = false) {
  const [entry, save] = useState<{ path: string; data: T }>();
  const [failure, fail] = useState(''),
    [refreshing, spin] = useState(false),
    [seq, refresh] = useState(0);
  useEffect(() => {
    if (!path) {
      save(undefined);
      fail('');
      spin(false);
      return;
    }
    const c = new AbortController();
    spin(true);
    fail('');
    const timer = setTimeout(
      async () => {
        try {
          const result = await (secure ? apiFetch : request)(path, {
            signal: c.signal,
          });
          if (!result.ok) throw Error();
          const data = await result.json();
          if (!c.signal.aborted) save({ path, data });
        } catch {
          if (!c.signal.aborted) fail(path);
        } finally {
          if (!c.signal.aborted) spin(false);
        }
      },
      path.startsWith('search/') ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [path, seq, secure]);
  return {
    data: entry?.path === path ? entry.data : undefined,
    refreshing,
    error: !!path && failure === path,
    retry: () => refresh((n) => n + 1),
  };
}
