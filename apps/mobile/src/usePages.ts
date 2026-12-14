import { useEffect, useState } from 'react';
import { request } from './session';
import { pageSize, mergePage, type Results, type Page } from './discoveryData';

type Listing = { key: string; data: Results; page: number; more: boolean };
export function usePages(path: string, collection: boolean) {
  const [listing, save] = useState<Listing>();
  const [failure, fail] = useState('');
  const [pending, wait] = useState(false);
  const [action, update] = useState({ key: '', page: 1, seq: 0 });
  const current = listing?.key === path ? listing : undefined;
  const number = action.key === path ? action.page : 1;
  useEffect(() => {
    if (action.key !== path && action.page !== 1) {
      update({ key: path, page: 1, seq: 0 });
      return;
    }
    if (!path) {
      save(undefined);
      fail('');
      wait(false);
      return;
    }
    const controller = new AbortController();
    fail('');
    wait(true);
    const timer = setTimeout(
      async () => {
        try {
          const url =
            path +
            (collection
              ? '&page=' + number
              : '&offset=' + (number - 1) * pageSize);
          const res = await request(url, { signal: controller.signal });
          if (!res.ok) throw Error();
          const page: Page = await res.json();
          if (controller.signal.aborted) return;
          save((prev) => ({
            key: path,
            page: number,
            more: !!page.next,
            data: mergePage(
              number > 1 && prev?.key === path ? prev.data : {},
              page,
            ),
          }));
        } catch {
          if (!controller.signal.aborted) fail(path);
        } finally {
          if (!controller.signal.aborted) wait(false);
        }
      },
      path.includes('&q=') && number === 1 ? 280 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [path, collection, action, number]);
  function load(page: number) {
    update((prev) => ({ key: path, page, seq: prev.seq + 1 }));
  }
  return {
    results: current?.data,
    error: !!path && failure === path,
    pending: !!path && (pending || (!current && failure !== path)),
    retry: () => load(number),
    refresh: () => load(1),
    more: current?.more,
    next: () => {
      if (current?.more && !pending && !failure) load(current.page + 1);
    },
  };
}
