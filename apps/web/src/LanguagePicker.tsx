import { useEffect } from 'react';
import { Languages } from 'lucide-react';
import { languages, preference } from '@chapuu/shared/i18n';
import { useLanguage } from './useLanguage';

export function DocumentLanguage() {
  const { locale, text } = useLanguage();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = text(
      'Chapuu | Food and groceries',
      'Chapuu | Chakula na mahitaji ya nyumbani',
      'Chapuu | 美食和日用品',
    );
  }, [locale, text]);
  return null;
}

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const { choice, change, t, locale } = useLanguage();
  return (
    <label
      title={t('language')}
      className={
        'relative flex items-center gap-2 text-sm font-semibold text-ui-text ' +
        (compact
          ? 'justify-center min-h-11 min-w-11 cursor-pointer'
          : 'min-h-11 px-2 py-1')
      }
    >
      <Languages size={18} aria-hidden="true" />
      {compact ? (
        <span aria-hidden="true">
          {locale === 'zh-Hans' ? '中文' : locale.toUpperCase()}
        </span>
      ) : (
        t('language')
      )}
      <select
        aria-label={t('language')}
        value={choice}
        onChange={(e) => change(preference(e.target.value))}
        className={
          compact
            ? 'absolute inset-0 h-full w-full cursor-pointer opacity-0'
            : 'min-w-0 flex-1 rounded-full bg-ui-inset px-3 py-3 text-ui-text'
        }
      >
        <option value="auto">{t('auto')}</option>
        {Object.entries(languages).map(([id, name]) => (
          <option key={id} value={id} lang={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
