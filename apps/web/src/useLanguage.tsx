import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  preference,
  resolveLocale,
  translate,
  type Preference,
  type MessageKey,
} from '@chapuu/shared/i18n';

const key = 'chapuu.language';
function read() {
  try {
    return preference(localStorage.getItem(key));
  } catch {
    return 'auto' as const;
  }
}
let current: Preference = read();

export function useLanguage() {
  const [choice, set] = useState<Preference>(current);
  const [tags, setTags] = useState(navigator.languages);
  useEffect(() => {
    const sync = () => set(current);
    const update = () => setTags(navigator.languages);
    const storage = (event: StorageEvent) => {
      if (event.key === key || event.key === null) {
        current = read();
        sync();
      }
    };
    sync();
    window.addEventListener('storage', storage);
    window.addEventListener('chapuu:language', sync);
    window.addEventListener('languagechange', update);
    return () => {
      window.removeEventListener('storage', storage);
      window.removeEventListener('chapuu:language', sync);
      window.removeEventListener('languagechange', update);
    };
  }, []);
  const locale = resolveLocale(choice, tags);
  const change = useCallback((next: Preference) => {
    current = next;
    try {
      localStorage.setItem(key, next);
    } catch {
      /* session choice still works */
    }
    window.dispatchEvent(new Event('chapuu:language'));
  }, []);
  return useMemo(
    () => ({
      locale,
      choice,
      change,
      t: (id: MessageKey) => translate(locale, id),
      text: (en: string, sw: string, zh: string) =>
        locale === 'sw' ? sw : locale === 'zh-Hans' ? zh : en,
    }),
    [locale, choice, change],
  );
}
