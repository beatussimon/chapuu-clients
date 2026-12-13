import { useState } from 'react';
import toast from 'react-hot-toast';
import apiClient from '../../api/client';

export function StoreDiscount({ store, onSave }) {
    const [percent, setPercent] = useState(store.discount_percent || 0);
    const [minimum, setMinimum] = useState(store.discount_minimum || 0);
    const [saving, setSaving] = useState(false);
    if (store.discount_percent == null) return null;
    async function save(event) {
        event.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
            const { data } = await apiClient.patch('/stores/' + store.id + '/', {
                discount_percent: Number(percent), discount_minimum: Number(minimum),
            });
            onSave(data);
            toast.success(Number(percent) ? 'Online discount updated' : 'Online discount disabled');
        } catch (error) {
            const details = error.response?.data;
            toast.error(details?.discount_percent?.[0] || details?.discount_minimum?.[0] ||
                details?.detail || 'Could not save the online discount');
        } finally {
            setSaving(false);
        }
    }
    return <details className="my-4 rounded-xl border border-ui-border p-4 text-sm text-ui-text">
        <summary className="cursor-pointer font-semibold">
            Online discount · {store.discount_percent ? store.discount_percent + '% off' : 'Off'}
        </summary>
        <form onSubmit={save}>
            <p className="mt-2 text-ui-muted">Applies after quantity prices and extras, before delivery. Walk-in orders keep their own discounts. Set the percentage to 0 to turn this off.</p>
            <fieldset disabled={saving} className="mt-3 flex flex-wrap items-end gap-3">
                <label className="flex-1">Percent off
                    <input required className="menu-builder-input" type="number" min="0" max="99"
                        value={percent} onChange={e => setPercent(e.target.value)} />
                </label>
                <label className="flex-1">Minimum (TSh)
                    <input required className="menu-builder-input" type="number" min="0" max="99999999"
                        value={minimum} onChange={e => setMinimum(e.target.value)} />
                </label>
                <button className="menu-builder-button seller-tool-primary" type="submit">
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
