import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Smartphone } from 'lucide-react';
import { languages, type Locale, type Preference } from '@chapuu/shared/i18n';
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

// Inline flags also render on Windows, where flag emoji may appear as letters.
function Flag({ locale }: { locale: Locale }) {
  const star = 'M0 -1 .225 -.31 .95 -.31 .36 .12 .59 .81 0 .38 -.59 .81 -.36 .12 -.95 -.31 -.225 -.31Z';
  return (
    <svg aria-hidden="true" viewBox="0 0 30 20" className="w-5 shrink-0 rounded-[2px]">
      {locale === 'sw' ? <>
        <path fill="#1eb53a" d="M0 0h30v20H0z" />
        <path fill="#00a3dd" d="M0 20 30 0v20z" />
        <path stroke="#fcd116" strokeWidth="8" d="M0 20 30 0" />
        <path stroke="#101010" strokeWidth="6" d="M0 20 30 0" />
      </> : locale === 'en' ? <>
        <path fill="white" d="M0 0h30v20H0z" />
        <path stroke="#b22234" strokeWidth="1.54" d="M0 .77h30M0 3.85h30M0 6.92h30M0 10h30M0 13.08h30M0 16.15h30M0 19.23h30" />
        <path fill="#3c3b6e" d="M0 0h12v10.77H0z" />
        <path stroke="white" strokeWidth=".72" strokeDasharray=".8 1.2" d="M.6 1.2h11M1.6 2.25h9M.6 3.3h11M1.6 4.35h9M.6 5.4h11M1.6 6.45h9M.6 7.5h11M1.6 8.55h9M.6 9.6h11" />
      </> : <>
        <path fill="#de2910" d="M0 0h30v20H0z" />
        <g fill="#ffde00">
          <path transform="translate(5 5) scale(3)" d={star} />
          {['10 2', '12 4', '12 7', '10 9'].map(pos => <path key={pos} transform={`translate(${pos})`} d={star} />)}
        </g>
      </>}
    </svg>
  );
}

type PickerProps = { compact?: boolean; alignEnd?: boolean; drawer?: boolean };

export function LanguagePicker({ compact, alignEnd, drawer }: PickerProps) {
  const { choice, change, t, locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const options: Preference[] = ['sw', 'en', 'zh-Hans', 'auto'];

  useEffect(() => {
    if (!open || !compact) return;
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open, compact]);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div ref={root} className={compact ? 'relative w-fit' : drawer ? '-mx-2' : ''}
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}>
      <button type="button" ref={trigger} aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className={'flex min-h-12 w-full cursor-pointer items-center text-left text-ui-text hover:bg-ui-inset ' +
          (compact ? 'gap-1.5 px-2 text-sm font-semibold' : drawer
            ? 'gap-3 px-2 text-[0.9375rem] font-medium' : 'gap-3 px-3 text-sm font-semibold')}>
        <Globe size={drawer ? 20 : 18} aria-hidden="true" className="shrink-0 text-ui-muted" />
        <span className={compact ? 'sr-only' : ''}>{t('language')}</span>
        <span lang={locale} className={compact ? '' : 'ml-auto min-w-0 text-right text-sm font-normal text-ui-muted'}>
          {compact ? (locale === 'zh-Hans' ? '中文' : locale.toUpperCase()) : languages[locale]}
        </span>
        <ChevronDown size={15} aria-hidden="true" className={'shrink-0 motion-safe:transition-transform ' + (open ? 'rotate-180' : '')} />
      </button>
      {open && (
        <div id={id} role="group" aria-label={t('language')}
          className={compact
            ? 'absolute top-full z-50 mt-1 max-h-[45dvh] w-64 max-w-[80vw] overflow-y-auto rounded-2xl border border-ui-border bg-ui-panel p-1.5 shadow-xl ' + (alignEnd ? 'right-0' : 'left-0')
            : 'pb-1'}>
          {options.map(value => (
            <button key={value} type="button" lang={value === 'auto' ? locale : value}
              aria-pressed={choice === value}
              onClick={() => { change(value); close(); }}
              className={'flex min-h-11 w-full cursor-pointer items-center gap-3 py-2 text-left text-sm text-ui-muted hover:bg-ui-inset hover:text-ui-text aria-pressed:font-semibold aria-pressed:text-ui-text ' +
                (compact ? 'px-3' : drawer ? 'pl-10 pr-2' : 'pl-[2.625rem] pr-3')}>
              {value === 'auto' ? <Smartphone aria-hidden="true" size={18} className="mx-px shrink-0" /> : <Flag locale={value} />}
              {value === 'auto' ? t('auto') : languages[value]}
              {choice === value && <Check size={17} aria-hidden="true" className="ml-auto shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
