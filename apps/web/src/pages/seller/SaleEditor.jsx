import { useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../api/client';
import { useSaleClock } from '../../components/SalePrice';
import { activePercent, salePrice } from '../../utils/pricing/price';
import { useCurrency } from '../../utils/useCurrency';

const minute = 60000;
function localTime(value) {
    if (!value) return '';
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * minute).toISOString().slice(0, 16);
}

export function offerDraft(offer) {
    return {
        discount_percent: offer?.discount_percent ?? 0,
        discount_starts_at: localTime(offer?.discount_starts_at),
        discount_ends_at: localTime(offer?.discount_ends_at),
    };
}

export function serializeOffer(draft) {
    const percent = Number(draft.discount_percent || 0);
    const start = percent && draft.discount_starts_at ? new Date(draft.discount_starts_at).toISOString() : null;
    const end = percent && draft.discount_ends_at ? new Date(draft.discount_ends_at).toISOString() : null;
    if (start && end && end <= start) {
        toast.error('Choose an end time after the start time.');
        return null;
    }
    return { discount_percent: percent, discount_starts_at: start, discount_ends_at: end };
}

function Schedule({ draft, onChange }) {
    const start = draft.discount_starts_at;
    const end = draft.discount_ends_at;
    const duration = hours => {
        const from = start ? new Date(start) : new Date();
        from.setSeconds(0, 0);
        onChange({ ...draft, discount_starts_at: localTime(from),
            discount_ends_at: localTime(from.getTime() + hours * 60 * minute) });
    };
    return <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0">Starts · optional
                <input type="datetime-local" className="menu-builder-input min-w-0" value={start}
                    onChange={e => onChange({ ...draft, discount_starts_at: e.target.value })} />
            </label>
            <label className="min-w-0">Ends · optional
                <input type="datetime-local" className="menu-builder-input min-w-0" value={end}
                    onChange={e => onChange({ ...draft, discount_ends_at: e.target.value })} />
            </label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
            {[[1, '1 hour'], [24, '24 hours'], [168, '7 days']].map(([hours, label]) =>
                <button key={hours} type="button" className="rounded-full bg-ui-inset px-3 font-semibold" onClick={() => duration(hours)}>{label}</button>)}
            {(start || end) && <button type="button" className="px-2 underline"
                onClick={() => onChange({ ...draft, discount_starts_at: '', discount_ends_at: '' })}>Clear dates</button>}
        </div>
        <p className="text-ui-muted">Times use {Intl.DateTimeFormat().resolvedOptions().timeZone}. Leave the start blank to begin immediately or the end blank to run until turned off.</p>
    </div>;
}

function Percent({ draft, onChange }) {
    return <label className="min-w-0">Percent off
        <input required className="menu-builder-input" type="number" min="0" max="99" step="1"
            value={draft.discount_percent} onChange={e => onChange({ ...draft, discount_percent: e.target.value })} />
    </label>;
}

export function ProductDiscount({ draft, onChange }) {
    const { formatPrice } = useCurrency();
    const percent = Number(draft.discount_percent);
    return <fieldset className="my-4 min-w-0 space-y-3 rounded-2xl bg-ui-panel p-4 text-sm text-ui-text">
        <legend className="px-2 font-semibold">Item discount</legend>
        <p className="text-ui-muted">Applies online and at the POS after quantity pricing, before extras. Set to 0 to turn off.</p>
        <div className="grid items-end gap-3 sm:grid-cols-2">
            <Percent draft={draft} onChange={onChange} />
            {percent > 0 && percent < 100 && Number(draft.price) > 0 && <p className="py-2 font-semibold text-ui-success-text">
                Sale price · {formatPrice(salePrice(draft, 1, percent))} each
            </p>}
        </div>
        {percent > 0 && <Schedule draft={draft} onChange={onChange} />}
    </fieldset>;
}

export function StoreDiscount({ store, onSave }) {
    const [draft, setDraft] = useState(() => offerDraft(store));
    const [minimum, setMinimum] = useState(store.discount_minimum || 0);
    const [saving, setSaving] = useState(false);
    const now = useSaleClock([store]);
    if (store.discount_percent == null) return null;
    const status = !Number(store.discount_percent) ? 'Off' : activePercent(store, now) ? store.discount_percent + '% off'
        : Date.parse(store.discount_starts_at) > now ? 'Scheduled' : 'Ended';
    async function save(event) {
        event.preventDefault();
        const offer = serializeOffer(draft);
        if (!offer || saving) return;
        setSaving(true);
        try {
            const { data } = await apiClient.patch('/stores/' + store.id + '/', {
                ...offer, discount_minimum: Number(minimum),
            });
            onSave(data);
            setDraft(offerDraft(data));
            toast.success(offer.discount_percent ? 'Online discount updated' : 'Online discount disabled');
        } catch (error) {
            const details = error.response?.data;
            toast.error(details?.discount_percent?.[0] || details?.discount_minimum?.[0] ||
                details?.discount_ends_at?.[0] || details?.detail || 'Could not save the online discount');
        } finally {
            setSaving(false);
        }
    }
    return <details className="my-4 rounded-2xl bg-ui-panel px-4 text-sm text-ui-text">
        <summary className="cursor-pointer py-3 font-semibold">Online order discount · {status}</summary>
        <form onSubmit={save}>
            <p className="text-ui-muted">Applies to the online subtotal after item discounts and extras, before delivery. Set to 0 to turn off.</p>
            <fieldset disabled={saving} className="grid min-w-0 gap-3 py-4">
                <div className="grid grid-cols-2 gap-3">
                    <Percent draft={draft} onChange={setDraft} />
                    <label className="min-w-0">Minimum (TSh)
                        <input required className="menu-builder-input" type="number" min="0" max="99999999"
                            value={minimum} onChange={e => setMinimum(e.target.value)} />
                    </label>
                </div>
                {Number(draft.discount_percent) > 0 && <Schedule draft={draft} onChange={setDraft} />}
                <button className="menu-builder-button seller-tool-primary sm:justify-self-start" type="submit">
                    {saving ? 'Saving…' : 'Save discount'}
                </button>
            </fieldset>
        </form>
    </details>;
}

export function VolumePrices({ tiers, onChange }) {
    function edit(index, field, value) {
        onChange(tiers.map((tier, i) => i === index ? { ...tier, [field]: value } : tier));
    }
    return <fieldset className="my-4 rounded-xl border border-ui-border p-4 text-sm text-ui-text">
        <legend className="px-2 font-semibold">Quantity pricing</legend>
        <p className="mb-3 text-ui-muted">Enter increasing quantities and lower prices. For example, 50 and 100 give three rates for 1–49, 50–99 and 100+. Each rate applies to every unit before extras.</p>
        {tiers.map((tier, i) => <div key={i} className="mb-3 flex items-end gap-2">
            <label className="min-w-0 flex-1">From quantity
                <input className="menu-builder-input" type="number" required min="2" max="999999"
                    value={tier.min_quantity} onChange={e => edit(i, 'min_quantity', e.target.value)} />
            </label>
            <label className="min-w-0 flex-1">Each (TSh)
                <input className="menu-builder-input" type="number" required min="0.01" step="0.01" max="99999999.99"
                    value={tier.unit_price} onChange={e => edit(i, 'unit_price', e.target.value)} />
            </label>
            <button type="button" className="py-3 underline" onClick={() => onChange(tiers.filter((_, j) => j !== i))}>Remove</button>
        </div>)}
        {tiers.length < 12 && <button type="button" className="font-semibold underline"
            onClick={() => onChange([...tiers, { min_quantity: '', unit_price: '' }])}>+ Add quantity price</button>}
    </fieldset>;
}
