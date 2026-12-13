import { useState } from 'react';
import { Check } from 'lucide-react';
import CustomerSelect from '../../components/CustomerSelect';
import { useSeason } from '../../components/SeasonContext';
import { SeasonalMark, SeasonalAccent, SeasonalWordmark } from '../../components/SeasonalMark';

export default function Appearance() {
    const { config, failed, retry, saving, apply } = useSeason();
    const [draft, setDraft] = useState(null);
    const [message, setMessage] = useState('');
    if (failed) return <p role="alert">Could not refresh appearance settings.
        <button type="button" onClick={retry} className="ml-2 underline">Retry</button>
    </p>;
    if (!config) return <p role="status">Loading appearance…</p>;
    const selected = draft ?? config.season;
    const preview = selected === 'auto' ? config.automatic : selected;
    async function save() {
        setMessage('');
        try {
            await apply(selected);
            setDraft(null);
            setMessage('Theme applied.');
        } catch {
            setMessage('Could not apply the theme. Please try again.');
        }
    }

    return <section aria-labelledby="season-heading" className="max-w-2xl space-y-5">
        <div>
            <h2 id="season-heading" className="text-xl font-bold">Seasonal theme</h2>
            <p className="mt-1 text-sm text-ui-muted">Choose a decoration for Chapuu. Light and dark mode stay the same.</p>
        </div>
        <div className="overflow-hidden rounded-2xl border border-ui-border">
            <div className="flex items-center justify-between gap-2 px-5 pt-4 text-sm text-ui-muted">
                <span>Preview</span><span>{config.options[preview]}</span>
            </div>
            <div className="flex items-center justify-center gap-3 py-12">
                <SeasonalMark season={preview} className="size-14" alt="" />
                <SeasonalWordmark season={preview} className="text-3xl font-black tracking-wider" />
            </div>
            <div className="border-t border-ui-border bg-ui-inset px-5 py-4 font-semibold">
                Quick Bites<SeasonalAccent season={preview} />
            </div>
        </div>
        <div className="space-y-2">
            <label className="block text-sm font-semibold" htmlFor="season-picker">Theme</label>
            <CustomerSelect id="season-picker" className="min-h-12 rounded-xl bg-ui-inset text-ui-text"
                disabled={saving} value={selected} onChange={event => {
                    setDraft(event.target.value);
                    setMessage('');
                }}>
                {Object.entries(config.options).map(([key, label]) =>
                    <option value={key} key={key}>{label}</option>)}
            </CustomerSelect>
            <p className="text-sm leading-relaxed text-ui-muted">
                {selected === 'auto' ? 'Christmas in December, New Year from January 1 to 7, and Valentine’s Day on February 14. Other dates have no decorations. Uses Tanzania time.'
                    : selected === 'none' ? 'All seasonal decorations and motion stay off until you change this setting.'
                    : 'This theme stays on until you change it. Choose Automatic to follow the calendar.'}
            </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-ui-muted">{message || 'Live theme · ' + config.options[config.active]}</p>
            <button type="button" disabled={saving || selected === config.season} onClick={save}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ui-primary px-5 text-sm font-semibold text-ui-on-primary disabled:opacity-50">
                <Check size={16} />{saving ? 'Applying…' : 'Apply theme'}
            </button>
        </div>
    </section>;
}
