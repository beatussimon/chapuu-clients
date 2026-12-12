import ProviderMark from './ProviderMark';
import { useEffect, useRef, useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import apiClient from '../api/client';

const endpoint = '/billing/payment-methods/';
const primary = 'inline-flex items-center justify-center gap-2 min-h-11 rounded-full bg-ui-primary px-5 font-semibold text-ui-on-primary';
const secondary = 'inline-flex items-center justify-center gap-2 min-h-11 rounded-full bg-ui-inset px-4 font-semibold';
const field = 'block mt-1.5 w-full rounded-xl bg-ui-inset p-3 text-base font-normal';

export default function CommissionAccounts({ templates }) {
    const [accounts,setAccounts] = useState(null);
    const [draft,setDraft] = useState(null);
    const [saving,setSaving] = useState(false);
    const [failed,setFailed] = useState(false);
    const [error,setError] = useState('');
    const [feedback,setFeedback] = useState('');
    const editor = useRef(null);
    const add = useRef(null);

    useEffect(() => {
        let current;
        const load = async () => {
            current?.abort();
            current = new AbortController();
            const {signal} = current;
            try {
                const {data} = await apiClient.get(endpoint,{signal});
                if (!signal.aborted) { setAccounts(data); setFailed(false); }
            } catch {
                if (!signal.aborted) setFailed(true);
            }
        };
        load();
        window.addEventListener('chapuu:payment-numbers',load);
        window.addEventListener('focus',load);
        return () => {
            current?.abort();
            window.removeEventListener('chapuu:payment-numbers',load);
            window.removeEventListener('focus',load);
        };
    },[]);

    function edit(account) {
        setFeedback('');
        setDraft(account);
        setError('');
        requestAnimationFrame(()=>editor.current?.scrollIntoView({block:'nearest'}));
    }
    function close() {
        setDraft(null);
        setError('');
        requestAnimationFrame(()=>add.current?.focus());
    }
    async function save(id,body) {
        if (saving) return;
        setFeedback('');
        setSaving(true);
        setError('');
        try {
            const {data}=id ? await apiClient.patch(endpoint+id+'/',body) : await apiClient.post(endpoint,body);
            setAccounts(rows=>[...(rows || []).filter(m=>m.id!==data.id),data].sort((a,b)=>a.provider.localeCompare(b.provider)));
            if (draft) close();
            setFeedback(data.provider+(data.is_active ? ' number visible to sellers' : ' number hidden from sellers'));
        } catch(e) {
            const response=e.response?.data;
            setError(response && typeof response==='object' ? String(Object.values(response).flat()[0]) : 'Could not save this number. Try again.');
        } finally { setSaving(false); }
    }
    function submit(event) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        save(draft.id,{...Object.fromEntries(data),is_active:data.has('is_active')});
    }
    const providers=templates.filter(t=>t.is_active && t.requires_account_details);
    const visible=accounts?.filter(a=>a.is_active && a.template_available).length;
    return <section className="text-sm space-y-5" aria-label="Commission collection accounts">
        <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-lg text-ui-muted">Sellers use these accounts to pay Chapuu commissions. Store checkout and reservation payments stay separate.</p>
            {!draft && <button ref={add} className={primary} onClick={()=>edit({is_active:true})} disabled={saving}>
                <Plus size={18}/> Add payment number
            </button>}
        </div>
        {draft && <form onSubmit={submit} className="admin-panel grid grid-cols-1 gap-4 rounded-2xl p-4 sm:grid-cols-2 sm:p-6">
            <h2 className="text-lg font-semibold sm:col-span-2">{draft.id?'Edit payment number':'New payment number'}</h2>
            <fieldset ref={editor} className="min-w-0 sm:col-span-2">
                <legend className="mb-2 font-medium">Payment provider</legend>
                <div className="flex flex-wrap gap-2">
                    {providers.map(t=><label key={t.id} className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-ui-inset py-1 pl-1 pr-4 has-checked:bg-ui-primary has-checked:text-ui-on-primary">
                        <input className="sr-only" type="radio" name="global_payment_method" value={t.id} required defaultChecked={draft.global_payment_method===t.id}/>
                        <ProviderMark name={t.name} logo={t.logo_url || t.logo}/>{t.name}
                    </label>)}
                </div>
                {!providers.length && <p className="text-ui-muted">Enable a template that requires account details in Payments first.</p>}
            </fieldset>
            <label className="font-medium">Payment number
                <input className={field} name="account_number" required maxLength={100} autoComplete="off" placeholder="Phone, till or account number" defaultValue={draft.account_number}/>
            </label>
            <label className="font-medium">Account name
                <input className={field} name="account_name" required maxLength={255} defaultValue={draft.account_name} placeholder="Name registered to this number"/>
            </label>
            <label className="font-medium">Instructions (optional)
                <input className={field} name="instructions" defaultValue={draft.instructions} placeholder="Payment steps or reference to use"/>
            </label>
            <label className="flex items-center gap-2 min-h-11 sm:col-span-2">
                <input className="size-5" name="is_active" type="checkbox" defaultChecked={draft.is_active}/>Show to sellers
            </label>
            <div className="flex justify-end gap-2 sm:col-span-2">
                <button className={secondary} type="button" onClick={close} disabled={saving}>Cancel</button>
                <button className={primary} type="submit" disabled={saving || !providers.length}>{saving?'Saving…':'Save number'}</button>
            </div>
        </form>}
        {feedback && <p role="status" className="text-ui-success-text">{feedback}</p>}
        {error && <p role="alert" className="text-ui-error-text">{error}</p>}
        {failed ? <p role="alert">Could not refresh the accounts. Use Sync to retry.</p> :
            !accounts ? <p role="status">Loading accounts…</p> :
            <div className="admin-panel rounded-2xl p-4 sm:p-6">
                <h2 className="text-lg font-semibold">Commission payments</h2>
                <p className="mt-1 text-ui-muted">{visible ? visible+' active · '+(accounts.length-visible)+' hidden' : 'Sellers have no active number to pay yet.'}</p>
                {accounts.map(m=><article key={m.id} className="mt-5 flex flex-wrap items-center gap-3">
                    <ProviderMark name={m.provider} logo={m.logo_url}/>
                    <div className="flex-1 min-w-[min(100%,14rem)]">
                        <div className="flex items-center flex-wrap gap-2">
                            <strong className="text-base">{m.provider}</strong>
                            <span className={m.is_active && m.template_available?'text-ui-success-text':'text-ui-muted'}>{!m.template_available?'Choose an active template':m.is_active?'Active':'Hidden'}</span>
                        </div>
                        <p className="select-all tabular-nums font-semibold">{m.account_number}</p>
                        <p><span className="text-ui-muted">Account name</span> · {m.account_name}</p>
                        {m.instructions && <p className="text-ui-muted whitespace-pre-wrap">{m.instructions}</p>}
                    </div>
                    <div className="flex gap-2">
                        <button className={secondary} disabled={saving || !!draft} onClick={()=>edit(m)}><Pencil size={16}/> Edit</button>
                        <button className={secondary} disabled={saving || !!draft || !m.template_available} onClick={()=>{
                            if(m.is_active && visible===1 && !confirm('Hide the last active number? Sellers will need to contact support to pay.')) return;
                            save(m.id,{is_active:!m.is_active});
                        }}><Power size={16}/>{m.is_active?'Hide':'Activate'}</button>
                    </div>
                </article>)}
            </div>}
    </section>;
}
