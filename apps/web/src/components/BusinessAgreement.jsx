import { useEffect, useRef, useState } from 'react';
import { Download, FileSignature, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import './BusinessAgreement.css';

const pathFor = user => user ? '/users/' + user.id + '/upgrade-business/' : '/business/upgrade/';
const primary = 'ba-button bg-ui-primary text-ui-on-primary';
const secondary = 'ba-button bg-ui-inset text-ui-text';
const danger = 'ba-button bg-ui-error-bg text-ui-error-text';

export function ActionDialog({ title, close, busy, children }) {
    const dialog = useRef(null);
    useEffect(() => {
        const node = dialog.current;
        node.showModal();
        return () => node.close();
    }, []);
    return <dialog ref={dialog} aria-label={title} className="ba-dialog"
        onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
        <header className="flex items-center justify-between gap-3 border-b border-ui-border px-5 py-3">
            <h2 className="text-lg font-bold">{title}</h2>
            <button type="button" aria-label="Close" disabled={busy} className="grid size-11 shrink-0 place-items-center rounded-full bg-ui-inset" onClick={close}>
                <X size={18} />
            </button>
        </header>
        {children}
    </dialog>;
}

function Signature({ onChange }) {
    const canvas = useRef(null);
    const pointer = useRef(null);
    const point = event => {
        const box = canvas.current.getBoundingClientRect();
        return [(event.clientX - box.left) * 900 / box.width, (event.clientY - box.top) * 300 / box.height];
    };
    function start(event) {
        if (pointer.current !== null) return;
        pointer.current = event.pointerId;
        canvas.current.setPointerCapture(event.pointerId);
        const pen = canvas.current.getContext('2d');
        pen.lineWidth = 5;
        pen.lineCap = 'round';
        pen.strokeStyle = '#142333';
        pen.beginPath();
        pen.moveTo(...point(event));
    }
    function draw(event) {
        if (pointer.current !== event.pointerId) return;
        const pen = canvas.current.getContext('2d');
        pen.lineTo(...point(event));
        pen.stroke();
    }
    function finish(event) {
        if (pointer.current !== event.pointerId) return;
        pointer.current = null;
        onChange(canvas.current.toDataURL('image/png'));
    }
    return <div>
        <div className="flex items-center justify-between">
            <strong>Draw your signature</strong>
            <button type="button" className="min-h-11 px-2 underline" onClick={() => {
                canvas.current.getContext('2d').clearRect(0, 0, 900, 300);
                onChange('');
            }}>Clear</button>
        </div>
        <canvas ref={canvas} className="block w-full touch-none rounded-xl border border-ui-border bg-white"
            width="900" height="300" aria-label="Signature pad" onPointerDown={start} onPointerMove={draw}
            onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
    </div>;
}

async function download(doc) {
    try {
        const { data } = await apiClient.get('/business/documents/' + doc.id + '/', { responseType: 'blob' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(data);
        a.download = doc.label + '.' + doc.media_type.split('/')[1];
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch { toast.error('Could not download this document.'); }
}

function Terms({ agreement, addendum }) {
    return <section className="space-y-3">
        <h3 className="font-bold">Seller agreement</h3>
        <p className="whitespace-pre-wrap leading-relaxed text-ui-muted">{agreement}</p>
        {addendum && <>
            <h3 className="font-bold">Business addendum</h3>
            <p className="whitespace-pre-wrap leading-relaxed">{addendum}</p>
        </>}
    </section>;
}

function Prepare({ agreement, busy, submit }) {
    const [ids, setIds] = useState([0]);
    const serial = useRef(1);
    return <form className="space-y-5" onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        form.set('action', 'invite');
        form.set('agreement', agreement);
        submit(form, 'Sent to seller for signature.');
    }}>
        <p className="text-ui-muted">Choose the documents required for this seller and attach each file. Business access starts only after the seller signs and an admin approves.</p>
        <fieldset disabled={busy} className="min-w-0 space-y-3">
            <legend className="font-bold">Required documents</legend>
            <p className="text-xs text-ui-muted">PDF, JPG, PNG or WebP. Up to 5 MB each, six files maximum.</p>
            {ids.map((id, index) => <div key={id} className="space-y-2">
                <div className="flex gap-2">
                    <input className="ba-field" name="labels" required maxLength={100} placeholder="Document name" aria-label={'Document name ' + (index + 1)} />
                    {ids.length > 1 && <button className={secondary} type="button" aria-label={'Remove document ' + (index + 1)}
                        onClick={() => setIds(ids.filter(item => item !== id))}><X size={16} /></button>}
                </div>
                <input type="file" required className="w-full min-w-0 py-1 text-sm file:mr-2 file:rounded-full file:bg-ui-inset file:px-3 file:py-2"
                    aria-label={'Upload document ' + (index + 1)} name="documents" accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={event => {
                        const field = event.currentTarget;
                        field.setCustomValidity(field.files[0]?.size > 5242880 ? 'Choose a file up to 5 MB.' : '');
                        field.reportValidity();
                    }} />
            </div>)}
            {ids.length < 6 && <button className={secondary} type="button" onClick={() => setIds([...ids, serial.current++])}>
                <Plus size={16} /> Add document
            </button>}
        </fieldset>
        <details><summary className="cursor-pointer font-semibold">Preview seller agreement</summary>
            <div className="mt-3"><Terms agreement={agreement} /></div>
        </details>
        <label className="block font-semibold">Business addendum
            <textarea name="addendum" className="ba-field mt-2 font-normal" rows={6} maxLength={20000}
                required placeholder="Paste the approved Business terms for this seller" />
        </label>
        <button disabled={busy} type="submit" className={primary}>Send for signature</button>
    </form>;
}

export default function BusinessAgreement({ user, close, refresh }) {
    const [info, setInfo] = useState(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [action, setAction] = useState('');
    const [agree, setAgree] = useState(false);
    const [signature, setSignature] = useState('');
    const path = pathFor(user);
    const body = useRef(null);
    useEffect(() => {
        const controller = new AbortController();
        apiClient.get(path, { signal: controller.signal }).then(({ data }) => setInfo(data))
            .catch(() => { if (!controller.signal.aborted) setError('Could not load this request. Reopen to retry.'); });
        return () => controller.abort();
    }, [path]);
    useEffect(() => { if (body.current) body.current.scrollTop = 0; }, [action, error]);
    async function submit(payload, message) {
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await apiClient.post(path, payload, payload instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {});
            toast.success(message);
            refresh();
            close();
        } catch (e) {
            setError(e.response?.data?.detail || (e.response?.status === 413 ? 'The upload is too large. Choose smaller files.' : 'Could not save. Please try again.'));
        } finally { setBusy(false); }
    }
    const record = info?.request;
    const stores = info?.stores || [];
    const main = stores.find(store => store.id === info?.main_id);
    const branches = stores.filter(store => store.id !== main?.id);
    const blocked = branches.some(store => store.busy) || (branches.length > 0 && !main?.is_active);
    const labels = { approve: 'Approve Business', cancel: 'Cancel request', reverse: 'Return to Seller' };
    return <ActionDialog title={user ? 'Business access for @' + user.username : 'Business agreement'} close={close} busy={busy}>
        <div className="ba-body" ref={body}>
            {error && <p role="alert" className="rounded-xl bg-ui-error-bg p-3 text-ui-error-text">{error}</p>}
            {!info && !error && <p role="status">Loading agreement…</p>}
            {info && !action && <>
                {user && !record && !info.business && <Prepare agreement={info.agreement} submit={submit} busy={busy} />}
                {!user && !record && <p>No Business request is waiting for you.</p>}
                {record && <>
                    <p className="font-semibold">{{ SIGN: user ? 'Awaiting seller signature' : 'Awaiting your signature', REVIEW: 'Signed and awaiting approval', APPROVED: 'Approved' }[record.status]}</p>
                    <div>
                        <h3 className="font-bold">Documents</h3>
                        {record.documents.map(doc => <button key={doc.id} className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-ui-border text-left" onClick={() => download(doc)}>
                            {doc.label}<Download size={16} className="shrink-0" />
                        </button>)}
                    </div>
                    <Terms agreement={record.agreement} addendum={record.addendum} />
                    {record.signature && <div>
                        <p className="mb-2 font-semibold">Agreed and signed on {new Date(record.agreed_at).toLocaleString()}</p>
                        <img alt="Seller signature" className="w-56 max-w-full rounded-xl bg-white" src={record.signature} />
                    </div>}
                    {!user && record.status === 'SIGN' && <>
                        <label className="flex items-start gap-3">
                            <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={agree} onChange={e => setAgree(e.target.checked)} />
                            I agree to the seller agreement and Business addendum shown above.
                        </label>
                        <Signature onChange={setSignature} />
                        <button className={primary} disabled={busy || !agree || !signature} onClick={() =>
                            submit({ request_id: record.id, agree, signature }, 'Signed and sent for admin review.')}>Sign and submit</button>
                    </>}
                </>}
                {user && info.business && !record && <p>This account already has Business access. No signed upgrade is on file.</p>}
                {user && <div className="flex flex-wrap gap-2">
                    {record?.status === 'REVIEW' && <button className={primary} onClick={() => setAction('approve')}>Approve Business</button>}
                    {record && !info.business && <button className={secondary} onClick={() => setAction('cancel')}>Cancel request</button>}
                    {info.business && <button className={danger} onClick={() => setAction('reverse')}>Return to Seller</button>}
                </div>}
            </>}
            {action && <>
                <h3 className="text-lg font-bold">{labels[action]}?</h3>
                {action === 'approve' && <>
                    <p>Confirm you reviewed the documents and signature. This seller will be able to add branches and appoint branch admins.</p>
                    {branches.filter(s => s.business_paused).map(s => <p key={s.id}>Restore {s.name} · {s.location}</p>)}
                </>}
                {action === 'cancel' && <p>The seller stays on their current plan. A new request will need fresh documents and a signature.</p>}
                {action === 'reverse' && <>
                    {main && <p><strong>{main.is_active ? 'Stays active' : 'Main location'}</strong><br />{main.name} · {main.location}</p>}
                    <p>Branch admin permissions will end. Staff assignments, orders and stock records are kept.</p>
                    {branches.length > 0 && <div className="space-y-2">
                        <strong>Additional branches</strong>
                        <p>Active branches will pause until another Business upgrade is approved.</p>
                        {branches.map(s => <div key={s.id} className="rounded-xl bg-ui-inset p-3">
                            <strong>{s.name}</strong> · {s.location}
                            <p className={s.busy ? 'text-ui-error-text' : 'text-ui-muted'}>{s.busy ? 'Active orders must finish first' : s.is_active ? 'Will pause' : 'Already inactive'}</p>
                        </div>)}
                        {!main?.is_active && <p role="alert">An active main store is required.</p>}
                    </div>}
                </>}
                <div className="flex flex-wrap justify-end gap-2">
                    <button disabled={busy} className={secondary} onClick={() => { setAction(''); setError(''); }}>Go back</button>
                    <button className={action === 'approve' ? primary : danger} disabled={busy || (action === 'reverse' && blocked)}
                        onClick={() => submit({ action, confirmed: true, request_id: record?.id ?? null, main_id: main?.id,
                            branch_ids: branches.map(s => s.id) }, 'Business access updated.')}>
                        {labels[action]}
                    </button>
                </div>
            </>}
        </div>
    </ActionDialog>;
}

export function SellerAgreementButton() {
    const [open, setOpen] = useState(false);
    const [status, setStatus] = useState(null);
    const refresh = () => apiClient.get(pathFor()).then(({ data }) => setStatus(data.request?.status)).catch(() => {});
    useEffect(() => {
        refresh();
        window.addEventListener('focus', refresh);
        window.addEventListener('chapuu:agreement', refresh);
        return () => {
            window.removeEventListener('focus', refresh);
            window.removeEventListener('chapuu:agreement', refresh);
        };
    }, []);
    return <>
        <button type="button" className={status === 'SIGN' ? primary : secondary} onClick={() => setOpen(true)}>
            <FileSignature size={16} />
            {status === 'SIGN' ? 'Review and sign' : status === 'REVIEW' ? 'Awaiting approval' : 'Business agreement'}
        </button>
        {open && <BusinessAgreement close={() => setOpen(false)} refresh={refresh} />}
    </>;
}
