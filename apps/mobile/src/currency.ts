import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { money, useResource } from './catalogResource';
const region = [
  ['TZ', 'Tanzania', 'TZS', 'TSh'],
  ['KE', 'Kenya', 'KES', 'KSh'],
  ['UG', 'Uganda', 'UGX', 'USh'],
  ['RW', 'Rwanda', 'RWF', 'RWF'],
  ['BI', 'Burundi', 'BIF', 'BIF'],
  ['CD', 'Democratic Republic of the Congo', 'CDF', 'CDF'],
  ['SS', 'South Sudan', 'SSP', 'SSP'],
  ['SO', 'Somalia', 'SOS', 'SOS'],
  ['ET', 'Ethiopia', 'ETB', 'ETB'],
] as const;
type Rates = { per_tzs?: Record<string, unknown>; date?: string };
export function useCurrency(country: string | undefined, choice: string) {
  const [open, setOpen] = useState(false);
  const local =
    region.find(([iso]) => iso === country?.toUpperCase()) || region[0];
  const selected =
    choice === 'auto'
      ? local
      : region.find((r) => r[2] === choice) || region[0];
  const enabled = open || selected[2] !== 'TZS';
  const { data, error, retry, refreshing } = useResource<Rates>(
    enabled ? 'currencies/regional/' : '',
  );
  const [expired, expire] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    expire(false);
    const deadline = Date.now() + (data && !error ? 3600000 : 60000);
    const check = () => {
      if (Date.now() < deadline || AppState.currentState === 'background')
        return;
      expire(true);
      retry();
    };
    const id = setTimeout(check, deadline - Date.now() + 10);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => {
      clearTimeout(id);
      sub.remove();
    };
  }, [data, enabled, error, refreshing]);
  function rate(code: string) {
    if (code === 'TZS') return 1;
    const n = Number(data?.per_tzs?.[code]);
    return !expired && !error && Number.isFinite(n) && n > 0 ? n : 0;
  }
  const multiplier = rate(selected[2]);
  const active = multiplier ? selected : region[0];
  const digits = ['KES', 'ETB', 'CDF', 'SSP'].includes(active[2]) ? 2 : 0;
  const format = (v: number | string) =>
    active[2] === 'TZS'
      ? money(v)
      : active[3] +
        ' ' +
        (Number(v) * multiplier).toLocaleString('en-US', {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        });
  return {
    format,
    open: setOpen,
    choice,
    code: active[2],
    local: local[2],
    options: region.filter((r) => rate(r[2])),
    date: data?.date,
    unavailable: !multiplier && !refreshing,
    error,
    retry,
    refreshing,
  };
}
