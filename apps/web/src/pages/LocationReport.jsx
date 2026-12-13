import { useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { StoreName } from '../components/SellerBadge';
import { dateRange, periods, reportZone } from '../utils/locationDates';
import { compactAxis } from '../utils/compactAxis';
import { useCurrency } from '../utils/useCurrency';

const panel = 'min-w-0 rounded-3xl border border-ui-border bg-ui-panel p-4 sm:p-5';
const rangeLabel = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: reportZone });
const field = 'min-h-11 w-full min-w-0 rounded-xl border border-ui-border bg-ui-inset px-2 text-sm';

export function PeriodFilter({ period, from, to, onChange }) {
    const [draft, setDraft] = useState(null);
    const today = dateRange('today').to;
    return <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
            <button type="button" className="flex min-h-11 items-center gap-2 text-sm text-ui-muted hover:text-ui-text"
                aria-label="Edit date range" aria-expanded={!!draft}
                onClick={() => setDraft(draft ? null : { from, to })}>
                <CalendarDays size={16} />
                {rangeLabel.formatRange(new Date(from), new Date(to))} (EAT)
            </button>
            <select aria-label="Reporting period" value={draft ? 'custom' : period}
                className="min-h-11 w-full rounded-full bg-ui-inset text-sm font-semibold sm:w-auto"
                onChange={({ target }) => {
                    if (target.value === 'custom') setDraft({ from, to });
                    else { setDraft(null); onChange(target.value); }
                }}>
                {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
        </div>
        {draft && <form className="grid grid-cols-2 items-end gap-3 sm:flex sm:justify-end"
            onSubmit={event => {
                event.preventDefault();
                onChange('custom', draft);
                setDraft(null);
            }}>
            {['from', 'to'].map(key => <label className="grid min-w-0 gap-1 text-xs text-ui-muted" key={key}>
                {key === 'from' ? 'From' : 'To'}
                <input className={field + ' text-ui-text'} type="date" required
                    min={key === 'to' ? draft.from : '1000-01-01'} max={today}
                    value={draft[key]}
                    onChange={e => setDraft({ ...draft, [key]: e.target.value })} />
            </label>)}
            <button type="button" className="min-h-11 rounded-full px-4 text-sm font-bold" onClick={() => setDraft(null)}>Cancel</button>
            <button className="min-h-11 rounded-full bg-ui-text px-5 text-sm font-bold text-ui-canvas">Apply</button>
        </form>}
    </div>;
}

function MetricSwitch({ metric, onChange, label }) {
    return <div role="group" aria-label={label} className="flex rounded-full bg-ui-inset p-1">
        {['orders', 'sales'].map(key => <button key={key} aria-pressed={metric === key}
            onClick={() => onChange(key)}
            className="min-h-9 rounded-full px-3 text-xs font-bold text-ui-muted aria-pressed:bg-ui-text aria-pressed:text-ui-canvas">
            {key === 'sales' ? 'Sales' : 'Orders'}
        </button>)}
    </div>;
}

const ticks = {
    hour: { hour: '2-digit', minute: '2-digit' },
    day: { day: 'numeric', month: 'short' },
    month: { month: 'short', year: '2-digit' },
};
const tooltipStyle = { background: 'var(--ui-panel)', borderColor: 'var(--ui-border)', borderRadius: 12, fontSize: 13 };

function Trend({ trend, interval, totals, metric, setMetric }) {
    const { formatPrice, defaultCurrency } = useCurrency('base');
    const dates = new Intl.DateTimeFormat('en-GB', { ...ticks[interval], timeZone: reportZone });
    const label = at => dates.format(new Date(at));
    const sales = metric === 'sales';
    return <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">{{ hour: 'Hourly', day: 'Daily', month: 'Monthly' }[interval]} trend</h2>
            <MetricSwitch metric={metric} onChange={setMetric} label="Trend metric" />
        </div>
        <div className="mt-4 h-48 text-xs">
            {!totals[metric] ? <p className="grid h-full place-items-center text-center text-sm text-ui-muted">
                No {sales ? 'completed sales' : 'orders'} in this period.
            </p> : <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart data={trend} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
                    <defs>
                        <linearGradient id="location-fill" x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stopColor="#10b981" stopOpacity={0.32} />
                            <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--ui-border)" strokeDasharray="3 4" />
                    <XAxis dataKey="at" interval="preserveStartEnd" axisLine={false} tickLine={false} tickMargin={9} minTickGap={18}
                        stroke="var(--ui-muted)" tickFormatter={label} />
                    <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={sales ? 56 : 36}
                        stroke="var(--ui-muted)" tickFormatter={n => compactAxis(n, defaultCurrency)} />
                    <Tooltip contentStyle={tooltipStyle} labelFormatter={label} itemStyle={{ color: 'var(--ui-text)' }}
                        formatter={n => [sales ? formatPrice(n) : n, sales ? 'Completed sales' : 'Orders']} />
                    <Area type="monotone" dataKey={metric} stroke="#10b981" strokeWidth={2.5} fill="url(#location-fill)"
                        dot={trend.length < 8} isAnimationActive={false} />
                </AreaChart>
            </ResponsiveContainer>}
        </div>
    </section>;
}

const colors = {
    COMPLETED: '#10b981', CANCELLED: '#fb7185', EXPIRED: '#94a3b8', REFUNDED: '#c084fc',
    CREATED: '#38bdf8', AWAITING_PAYMENT: '#fbbf24', PAID: '#6366f1', QUEUED: '#e879f9',
    PREPARING: '#fb923c', READY: '#84cc16', OUT_FOR_DELIVERY: '#2dd4bf',
};
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

function StatusMix({ statuses, total }) {
    let angle = 0;
    const stops = statuses.map(({ state, count }) => {
        const start = angle;
        angle += 360 * count / total;
        return (colors[state] || '#94a3b8') + ' ' + start + 'deg ' + angle + 'deg';
    });
    return <section className={panel}>
        <h2 className="flex min-h-11 items-center font-bold">Order status</h2>
        <div className="mt-4 flex min-h-40 flex-wrap items-center justify-center gap-5 sm:min-h-48">
            <div aria-hidden="true" className="size-32 rounded-full bg-ui-inset p-3 xl:size-36"
                style={{ backgroundImage: total ? 'conic-gradient(' + stops.join(',') + ')' : undefined }}>
                <div className="flex h-full flex-col items-center justify-center rounded-full bg-ui-panel">
                    <strong className="text-2xl tabular-nums">{total.toLocaleString()}</strong>
                    <span className="text-xs text-ui-muted">{total === 1 ? 'Order' : 'Orders'}</span>
                </div>
            </div>
            {total ? <ul className="min-w-44 flex-1 space-y-3 text-sm">
                {statuses.map(({ state, label, count }) => <li key={state} className="flex items-center gap-2 tabular-nums">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[state] }} />
                    <span className="mr-auto">{label}</span>
                    <strong>{count}</strong>
                    <span className="w-14 text-right text-ui-muted">{percent.format(count / total)}</span>
                </li>)}
            </ul> : <p className="text-sm text-ui-muted">No orders to break down.</p>}
        </div>
    </section>;
}

function Comparison({ stores, metric, setMetric }) {
    const { formatPrice } = useCurrency('base');
    const ranked = [...stores].sort((a, b) => b[metric] - a[metric]);
    const peak = ranked[0][metric];
    return <section className={panel}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Compare locations</h2>
            <MetricSwitch metric={metric} onChange={setMetric} label="Comparison metric" />
        </div>
        <ol className="space-y-4 text-sm">
            {ranked.map(store => <li key={store.id}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 break-words"><StoreName business={store.is_business}>{store.name}</StoreName></span>
                    <strong className="tabular-nums">{metric === 'sales' ? formatPrice(store.sales) : store.orders.toLocaleString()}</strong>
                </div>
                <div className="h-2 rounded-full bg-ui-inset">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: (peak ? 100 * store[metric] / peak : 0) + '%' }} />
                </div>
            </li>)}
        </ol>
    </section>;
}

export function LocationReport({ data, children }) {
    const [trendMetric, setTrendMetric] = useState('orders');
    const [comparisonMetric, setComparisonMetric] = useState('orders');
    if (!data?.stores.length) return null;
    return <>
        {children}
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <Trend metric={trendMetric} setMetric={setTrendMetric}
                trend={data.trend} interval={data.interval} totals={data.totals} />
            <StatusMix statuses={data.statuses} total={data.totals.orders} />
        </div>
        {data.stores.length > 1 && <Comparison stores={data.stores} metric={comparisonMetric} setMetric={setComparisonMetric} />}
        <p className="text-xs text-ui-muted">Orders are grouped by date placed. Sales include completed orders only. Staff counts are current.</p>
    </>;
}
