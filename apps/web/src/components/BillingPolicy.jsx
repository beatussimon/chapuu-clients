import { useEffect, useState } from 'react';
import apiClient from '../api/client';
import toast from 'react-hot-toast';
import { CalendarDays, ChevronDown } from 'lucide-react';

const path = '/billing/platform-billing/policy/';
const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const hour = value => String(value).padStart(2,'0') + ':00';
const fields = [
    ['due_weekday', 'Payment day', days],
    ['interval_weeks', 'Billing cycle', ['Weekly','Every 2 weeks','Every 3 weeks','Every 4 weeks'], 1],
    ['grace_days', 'Full grace days', Array.from({length:31}, (_, i) => String(i))],
    ['suspend_hour', 'Pause time (EAT)', Array.from({length:24}, (_, i) => hour(i))],
];

export default function BillingPolicy() {
    const [policy, setPolicy] = useState(null);
    const [saved, setSaved] = useState(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        apiClient.get(path, { signal: controller.signal }).then(({data}) => {
            setPolicy(data);
            setSaved(data);
        }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
        return () => controller.abort();
    }, []);
    if (failed) return <p role="alert">Could not load the commission schedule. Reopen Commissions to retry.</p>;
    if (!policy) return <p role="status">Loading schedule…</p>;
    const deadline = p => days[(p.due_weekday + 1 + p.grace_days) % 7] + ' at ' + hour(p.suspend_hour) + ' EAT';
    async function save(e) {
        e.preventDefault();
        setBusy(true);
        try {
            const { data } = await apiClient.put(path, policy);
            setSaved(data);
            setPolicy(data);
            toast.success('Schedule saved for future statements');
        } catch { toast.error('Schedule could not be saved'); }
        finally { setBusy(false); }
    }
    return <details className="group rounded-2xl bg-ui-panel px-4 py-3 text-sm text-ui-text">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3">
            <CalendarDays size={20} className="shrink-0 text-ui-muted"/>
            <span className="flex-1"><strong>Commission schedule</strong>
                <span className="mt-1 block text-ui-muted">{fields[1][2][saved.interval_weeks - 1]} · Due {days[saved.due_weekday]} · Pause {deadline(saved)}</span>
            </span>
            <ChevronDown size={18} className="group-open:rotate-180"/>
        </summary>
        <form onSubmit={save} className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {fields.map(([key,label,options,offset = 0]) => <label key={key} className="font-medium">{label}
                    <select disabled={busy} value={policy[key]} onChange={e => setPolicy({...policy,[key]:Number(e.target.value)})}
                        className="mt-1 min-h-11 w-full rounded-xl bg-ui-inset px-3">
                        {options.map((opt,i) => <option key={opt} value={i+offset}>{opt}</option>)}
                    </select>
                </label>)}
            </div>
            <p className="text-ui-muted">Unpaid accounts pause on {deadline(policy)}. Timely proof keeps a store open during review. Existing statements keep their deadlines.</p>
            <button disabled={busy || fields.every(([key]) => saved[key] === policy[key])} className="min-h-11 rounded-full bg-ui-primary px-5 font-semibold text-ui-on-primary disabled:opacity-50">Save schedule</button>
        </form>
    </details>;
}
