import { Banknote } from 'lucide-react';
import { useAppStore } from '../store/useStore';
import { region, useCurrency } from '../utils/useCurrency';

export default function CurrencySetting() {
    const setCurrency = useAppStore(s => s.setCurrencyPreference);
    const { preference, requested, detected, defaultCurrency, ready, date } = useCurrency();
    return <div className="min-w-0 px-2 py-1">
        <label className="grid grid-cols-[auto_auto_minmax(0,1fr)] min-h-11 items-center gap-2 text-sm font-medium text-ui-text">
            <Banknote size={18} className="shrink-0 text-ui-muted" />
            <span className="whitespace-nowrap">Currency</span>
            <select aria-label="Display currency" value={preference} onChange={e => setCurrency(e.target.value)}
                className="ml-auto min-h-11 min-w-0 w-full max-w-48 truncate rounded-full bg-ui-inset px-3 text-sm">
                <option value="auto">Auto · {detected}</option>
                {region.map(([, name, code]) => <option key={code} value={code}>{code} · {name}</option>)}
            </select>
        </label>
        {requested !== 'TZS' && <p role="status" className="mt-1 text-xs leading-relaxed text-ui-muted">
            {!ready ? 'Loading rates…' : defaultCurrency.code !== requested ? 'Rate unavailable. Showing TZS.'
                : 'Estimated prices as of ' + date + '. Payments and seller tools use TZS.'}
        </p>}
    </div>;
}
