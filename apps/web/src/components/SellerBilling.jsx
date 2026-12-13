import { RowsSkeleton } from './LoadingSkeleton';
import { StoreName } from './SellerBadge';
import { ReceiptField, useReceipt } from './ReceiptField';
import ProviderMark from './ProviderMark';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import { useAppStore } from '../store/useStore';
import { formatPriceStatic as money } from '../utils/useCurrency';
import PaginationControls from './PaginationControls';

const day = value => value && new Date(value + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const cutoff = bill => day(bill.suspension_date) + ', ' + String(bill.suspend_hour).padStart(2, '0') + ':00 EAT';
const action = 'inline-flex min-h-11 items-center justify-center rounded-full bg-ui-primary px-5 text-sm font-semibold text-ui-on-primary disabled:opacity-60';
const field = 'block w-full min-w-0 rounded-xl bg-ui-inset p-3 text-sm text-ui-text';

function useBilling(url, revision = 0) {
    const [result, setResult] = useState({});
    useEffect(() => {
        const controller = new AbortController();
        let latest = 0;
        const load = async () => {
            if (document.hidden) return;
            const current = ++latest;
            try {
                const { data } = await apiClient.get(url, { signal: controller.signal });
                if (!controller.signal.aborted && current === latest) setResult({ url, data });
            } catch {
                if (!controller.signal.aborted && current === latest) setResult({ url, error: true });
            }
        };
        load();
        const timer = setInterval(load, 45000);
        window.addEventListener('chapuu:billing', load);
        if (url === '/billing/payment-methods/') window.addEventListener('chapuu:payment-numbers', load);
        document.addEventListener('visibilitychange', load);
        return () => {
            controller.abort();
            clearInterval(timer);
            window.removeEventListener('chapuu:billing', load);
            window.removeEventListener('chapuu:payment-numbers', load);
            document.removeEventListener('visibilitychange', load);
        };
    }, [url, revision]);
    return result.url === url ? result : {};
}

export function BillingReminder({ onOpen }) {
    const { data: bill, error } = useBilling('/billing/invoices/summary/');
    if (!bill && !error) return null;
    const owing = Number(bill?.outstanding) > 0;
    return <button type="button" onClick={onOpen} className="mb-4 flex w-full items-center gap-3 rounded-2xl bg-ui-panel px-4 py-3 text-left text-sm text-ui-text hover:bg-ui-inset">
        <CalendarDays size={19} className={owing ? 'text-ui-warning-text' : 'text-ui-muted'}/>
        <span className="flex-1">
            <strong>{error ? 'View commissions' : owing ? <>{money(bill.outstanding)} <span className="whitespace-nowrap">due {day(bill.earliest_due_date)}</span></> : Number(bill.pending) ? money(bill.pending) + ' under review' : 'Next commission · ' + day(bill.next_due_date)}</strong>
            {bill && <span className="block text-ui-muted">{bill.suspension_date ? 'Submit before ' + cutoff(bill) + ' to keep selling.' : Number(bill.pending) ? 'Your store stays open during review.' : money(bill.accrued_commission) + ' accrued'}</span>}
        </span>
        <ArrowRight size={17}/>
    </button>;
}

const recipientKey = m => JSON.stringify([m.id, m.provider, m.account_name, m.account_number]);

export function PaymentProof({ invoice, onDone, cancel }) {
    const receipt = useReceipt();
    const [busy, setBusy] = useState(false);
    const { data: methods, error: methodsFailed } = useBilling('/billing/payment-methods/');
    const [selection, select] = useState('');
    const recipient = methods?.find(m => m.is_active && m.template_available && recipientKey(m) === selection);
    const available = methods?.filter(m => m.is_active && m.template_available);
    async function submit(event) {
        event.preventDefault();
        if (busy || !recipient || receipt.busy) return;
        if (!receipt.file) return receipt.setError('Attach a clear receipt before submitting.');
        const body = new FormData(event.currentTarget);
        body.set('receipt_screenshot', receipt.file);
        body.set('payment_method', recipient.id);
        for (const field of ['provider', 'account_name', 'account_number']) body.set(field, recipient[field]);
        body.set('amount', invoice.total_commission);
        body.set('invoice', invoice.id);
        setBusy(true);
        try {
            await apiClient.post('/billing/payments/', body, { headers: { 'Content-Type': 'multipart/form-data' } });
            toast.success('Payment sent for review');
            onDone();
        } catch (e) {
            const data = e.response?.data;
            toast.error(data?.error || data?.receipt_screenshot?.[0] || data?.transaction_id?.[0] || 'Could not submit payment. Check the details and try again.');
        } finally { setBusy(false); }
    }
    return <form onSubmit={submit} className="mt-4 grid min-w-0 grid-cols-1 gap-4 text-sm xl:grid-cols-2 xl:gap-x-10">
        <div className="min-w-0">
        {methodsFailed ? <p role="alert">Unable to refresh payment numbers. Check with support before paying.</p> : !methods ? <p>Loading payment numbers…</p> :
        available.length ? <fieldset className="min-w-0 space-y-2">
            <legend className="mb-2 font-medium">Which number did you pay?</legend>
            {available.map(m => <div key={m.id} className="flex items-center gap-2 rounded-2xl py-2">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
            <input type="radio" required name="payment_method" value={m.id} checked={recipient === m} onChange={() => select(recipientKey(m))} className="size-5 shrink-0 accent-[var(--ui-primary)]"/>
            <ProviderMark name={m.provider} logo={m.logo_url}/>
            <div className="min-w-0 flex-1 wrap-anywhere font-normal">
                <p className="font-semibold">{m.provider}</p>
                <strong className="select-all text-lg tabular-nums">{m.account_number}</strong>
                <p><span className="sr-only">Account name </span>{m.account_name}</p>
                {m.instructions && <p className="text-ui-muted whitespace-pre-wrap">{m.instructions}</p>}
            </div>
            </label>
            <button type="button" aria-label={'Copy '+m.provider+' number for '+m.account_name} className="grid size-11 shrink-0 place-items-center rounded-full bg-ui-inset"
                onClick={async()=>{try{await navigator.clipboard.writeText(m.account_number);toast.success('Number copied');}catch{toast.error('Select the number to copy it.');}}}>
                <Copy size={17}/>
            </button>
        </div>)}
        {selection && !recipient && <p role="alert" className="text-ui-warning-text">Payment details changed. Check your receipt and select the matching number again.</p>}
        </fieldset> : <p className="text-ui-muted">Contact Chapuu support for payment instructions.</p>}
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
        <label>Payment reference<input required name="transaction_id" maxLength={255} className={field}/></label>
        <ReceiptField receipt={receipt} disabled={busy} />
        <div className="flex flex-wrap justify-center gap-3 sm:justify-start"><button className={action} disabled={busy || !recipient || receipt.busy}>{busy ? 'Sending…' : 'Submit payment'}</button>
        <button type="button" disabled={busy} className="min-h-11 px-2" onClick={cancel}>Cancel</button></div>
        </div>
    </form>;
}

export default function SellerBilling({ renewal = false }) {
    const [page, setPage] = useState(1);
    const [pay, setPay] = useState(null);
    const [revision, refresh] = useState(0);
    const { data: bill, error } = useBilling('/billing/invoices/summary/', revision);
    const { data, error: failed } = useBilling('/billing/invoices/?page=' + page, revision);
    const role = useAppStore(s => s.userRole);
    const retry = () => refresh(n => n + 1);
    return <section className={renewal ? 'mx-auto max-w-3xl px-4 py-6 pb-32 text-ui-text' : 'mb-6 text-ui-text'}>
        {renewal && <Link to="/" className="mb-4 inline-flex items-center gap-2 text-sm text-ui-muted">← Back to shopping</Link>}
        <div className="flex items-center justify-between gap-3">
            <h1 className="text-lg font-semibold">{renewal ? 'Seller access' : 'Commissions'}</h1>
            <button onClick={retry} className="min-h-11 text-sm font-semibold">Refresh</button>
        </div>
        {renewal && (role === 'SELLER' ? <Link className={action} to="/seller">Return to dashboard</Link> :
            <p className="mt-2 text-sm text-ui-muted">Your store is hidden. You can still shop and track personal orders. Seller access returns automatically once overdue payments are approved.</p>)}
        {(error || failed) && <p role="alert">Could not load billing. Select Refresh to retry.</p>}
        {!bill && !error && <div role="status" aria-label="Loading commissions" className="my-4 grid grid-cols-2 gap-x-2 gap-y-4 motion-safe:animate-pulse sm:grid-cols-4 sm:gap-5">
            {[0,1,2,3].map(i => <div key={i} className="space-y-2">
                <div className="h-4 w-24 rounded-full bg-ui-inset" />
                <div className="h-5 w-3/4 rounded-full bg-ui-inset" />
            </div>)}
        </div>}
        {bill && <div className="my-4 grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-4 sm:gap-5">
            {[[bill.outstanding, 'To pay'], [bill.pending, 'Under review'], [bill.accrued_commission, 'Next · ' + day(bill.next_due_date)], [bill.paid, 'Paid']].map(([value, label]) =>
                <div key={label}><p className="text-sm text-ui-muted">{label}</p><strong className="block text-sm tabular-nums wrap-anywhere min-[24rem]:text-base sm:text-lg">{money(value).replace(/\s/g, "\u00a0")}</strong></div>)}
        </div>}
        {!data && !failed && <RowsSkeleton label="Loading invoices" cards rows={1} />}
        {data?.results.map(row => <article key={row.id} className="mb-3 rounded-2xl bg-ui-panel p-4 text-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div><h3 className="font-bold"><StoreName business={row.store_is_business}>{row.store_name}</StoreName> · #{row.id}</h3>
                    <p className="text-ui-muted">Due {day(row.due_date)} {row.due_date.slice(0,4)} · {row.order_count} orders<span className="block sm:inline"><span className="hidden sm:inline"> · </span>{money(row.total_order_amount)} in sales</span></p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 max-sm:w-full"><strong>{money(row.total_commission)}</strong>
                    {row.status === 'PAID' ? <span className="text-ui-success-text">Paid</span> : row.status === 'PENDING_REVIEW' ? <span className="text-ui-info-text">Under review</span> : pay === row.id ? null :
                        <button className={action} onClick={() => setPay(row.id)}>{row.rejection_reason ? 'Resubmit' : 'Pay now'}</button>}
                </div>
            </div>
            {row.destination && <p className="mt-2 wrap-anywhere text-ui-muted">{row.rejection_reason ? 'Last submission' : 'Paid to'} · {row.destination.provider} · {row.destination.account_number} · {row.destination.account_name}</p>}
            {row.rejection_reason && <p className="mt-2 text-ui-error-text">Payment rejected · {row.rejection_reason}</p>}
            {!bill?.billing_paused && row.suspension_date && ['UNPAID','OVERDUE'].includes(row.status) && <p className="mt-2 text-ui-warning-text">Submit before {cutoff(row)} to keep your store listed.</p>}
            {pay === row.id && ['UNPAID','OVERDUE'].includes(row.status) && <PaymentProof invoice={row} cancel={() => setPay(null)} onDone={() => { setPay(null); retry(); }}/>}
        </article>)}
        {data?.count === 0 && <p className="py-5 text-sm text-ui-muted">No statements yet. Commission appears here when the period closes.</p>}
        {data && <PaginationControls page={page} totalPages={Math.ceil(data.count / 10)} onPageChange={p => { setPage(p); setPay(null); }}/>}
    </section>;
}
