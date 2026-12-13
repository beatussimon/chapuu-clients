import { useState } from 'react';
import { motion as Motion, useReducedMotion } from 'framer-motion';
import { CalendarDays, ChartNoAxesColumn, ChartPie, TrendingUp } from 'lucide-react';
import './SellerTools.css';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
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
    const reduced = useReducedMotion();
    return <div className="flex flex-wrap items-end gap-3">
        <button type="button" className="mr-auto flex min-h-11 items-center gap-2 text-sm text-ui-muted hover:text-ui-text"
            aria-label="Edit date range" aria-expanded={!!draft}
            onClick={() => setDraft(draft ? null : { from, to })}>
            <CalendarDays size={16} />
            {rangeLabel.formatRange(new Date(from), new Date(to))} (EAT)
        </button>
        <Motion.select layout={reduced ? false : 'position'} layoutDependency={!!draft}
            transition={{ layout: { duration: 0.24, ease: 'easeOut' } }}
            aria-label="Reporting period" value={draft ? 'custom' : period}
            className="min-h-11 w-full rounded-full bg-ui-inset text-sm font-semibold sm:w-auto"
            onChange={({ target }) => {
                if (target.value === 'custom') setDraft({ from, to });
                else { setDraft(null); onChange(target.value); }
            }}>
            {Object.entries(periods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </Motion.select>
        {draft && <form className="grid w-full grid-cols-2 items-end gap-3 sm:flex sm:justify-end lg:w-auto lg:motion-safe:transition-opacity lg:motion-safe:delay-100 lg:motion-safe:starting:opacity-0"
            onSubmit={event => {
                event.preventDefault();
                onChange('custom', draft);
                setDraft(null);
            }}>
            {['from', 'to'].map(key => <label className="relative grid min-w-0 gap-1 text-xs text-ui-muted" key={key}>
                <span className="lg:absolute lg:-top-2 lg:left-3 lg:rounded lg:bg-ui-canvas lg:px-1">
                    {key === 'from' ? 'From' : 'To'}
                </span>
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
    month: { month: 'short', year: 'numeric' },
};
const tooltipStyle = { background: 'var(--ui-panel)', borderColor: 'var(--ui-border)', borderRadius: 12, fontSize: 13 };

function Trend({ trend, interval, totals, metric, setMetric }) {
    const { formatPrice, defaultCurrency } = useCurrency('base');
    const dates = new Intl.DateTimeFormat('en-GB', { ...ticks[interval], timeZone: reportZone });
    const label = at => dates.format(new Date(at));
    const sales = metric === 'sales';
    const name = sales ? 'Completed sales' : 'Orders';
    const color = sales ? 'var(--seller-chart-green)' : 'var(--seller-chart-cyan)';
    const format = n => sales ? formatPrice(n) : n.toLocaleString('en', { maximumFractionDigits: 2 });
    const peak = trend.reduce((best, point) => point[metric] > best[metric] ? point : best, trend[0]);
    const average = trend.length ? totals[metric] / trend.length : 0;
    const period = { hour: 'Hourly', day: 'Daily', month: 'Monthly' }[interval];

    return <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold">
                <TrendingUp size={20} className="text-ui-muted" /> {period} trend
            </h2>
            <MetricSwitch metric={metric} onChange={setMetric} label="Trend metric" />
        </div>
        {!totals[metric] ? <p className="grid min-h-52 place-items-center text-center text-sm text-ui-muted">
            No {sales ? 'completed sales' : 'orders'} in this period.
        </p> : <>
            <div className="mb-4 mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ui-muted">
                <span className="flex items-center gap-2">
                    <span className="h-1.5 w-4 rounded-full" style={{ backgroundColor: color }} />
                    {name}{sales && ' (' + defaultCurrency.code + ')'}
                </span>
                <span className="flex items-center gap-2">
                    <span className="w-4 border-t-2 border-dashed border-[var(--seller-chart-amber)]" />
                    Average <strong className="text-ui-text">{format(average)}</strong>
                </span>
            </div>
            <div className="h-56 text-xs sm:h-64">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                    <AreaChart data={trend} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
                        <defs>
                            <linearGradient id="location-fill" x1="0" x2="0" y1="0" y2="1">
                                <stop offset="0%" stopColor={color} stopOpacity={0.4} />
                                <stop offset="100%" stopColor={color} stopOpacity={0.01} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid vertical={false} stroke="var(--ui-border)" strokeDasharray="3 4" />
                        <XAxis dataKey="at" interval="preserveStartEnd" axisLine={false} tickLine={false} tickMargin={9}
                            minTickGap={18} stroke="var(--ui-muted)" tickFormatter={label} />
                        <YAxis axisLine={false} tickLine={false} allowDecimals={false} width={sales ? 56 : 32}
                            stroke="var(--ui-muted)" tickFormatter={n => compactAxis(n, defaultCurrency)} />
                        <Tooltip contentStyle={tooltipStyle} labelFormatter={label} itemStyle={{ color }}
                            cursor={{ stroke: 'var(--ui-muted)', strokeDasharray: '4 3' }}
                            formatter={n => [format(n), name]} />
                        <Area type="monotone" dataKey={metric} stroke={color} strokeWidth={2.5} fill="url(#location-fill)"
                            activeDot={{ r: 5, fill: color, stroke: 'var(--ui-panel)' }}
                            dot={trend.length < 15 ? { r: 3, fill: color, stroke: 'var(--ui-panel)' } : false}
                            isAnimationActive={false} />
                        {trend.length > 1 && <ReferenceLine y={average} stroke="var(--seller-chart-amber)" strokeDasharray="5 5" />}
                        <ReferenceDot x={peak.at} y={peak[metric]} r={5} strokeWidth={2} fill={color}
                            stroke="var(--ui-panel)" ifOverflow="visible" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ui-border pt-3 text-sm">
                <span className="text-ui-muted">Peak {interval} <strong className="ml-1 text-ui-text">{label(peak.at)}</strong></span>
                <strong style={{ color }}>{format(peak[metric])}{!sales && (peak.orders === 1 ? ' order' : ' orders')}</strong>
            </div>
        </>}
    </section>;
}

const colors = {
    COMPLETED: 'var(--seller-chart-green)', CANCELLED: 'var(--seller-chart-red)', EXPIRED: 'var(--ui-muted)',
    REFUNDED: 'var(--seller-chart-purple)', CREATED: 'var(--seller-chart-cyan)', AWAITING_PAYMENT: 'var(--seller-chart-amber)',
    PAID: 'var(--seller-chart-blue)', QUEUED: 'var(--seller-chart-pink)', PREPARING: 'var(--seller-chart-orange)',
    READY: '#84ad30', OUT_FOR_DELIVERY: '#18a99a',
};
const percent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

function StatusMix({ statuses, total }) {
    const [highlight, setHighlight] = useState(null);
    const active = statuses.find(item => item.state === highlight);
    return <section className={panel}>
        <h2 className="flex min-h-11 items-center gap-2 text-lg font-bold">
            <ChartPie size={19} className="text-ui-muted" /> Order status
        </h2>
        {total ? <>
            <div className="relative mx-auto my-3 size-52">
                <PieChart width={208} height={208}>
                    <Pie data={statuses} dataKey="count" nameKey="label" innerRadius={67} outerRadius={96}
                        stroke="none" paddingAngle={statuses.length > 1 ? 2 : 0} isAnimationActive={false}
                        onMouseEnter={(_, i) => setHighlight(statuses[i].state)} onMouseLeave={() => setHighlight(null)}>
                        {statuses.map(({ state }) => <Cell key={state} fill={colors[state]}
                            opacity={!active || state === highlight ? 1 : 0.3} />)}
                    </Pie>
                </PieChart>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <strong className="text-2xl tabular-nums">{active ? percent.format(active.count / total) : total.toLocaleString()}</strong>
                    <span className="max-w-24 text-xs text-ui-muted">{active?.label ?? (total === 1 ? 'Order' : 'Total orders')}</span>
                </div>
            </div>
            <ul className="max-h-48 overflow-y-auto divide-y divide-ui-border border-t border-ui-border text-sm">
                {statuses.map(({ state, label, count }) => <li key={state}
                    onMouseEnter={() => setHighlight(state)} onMouseLeave={() => setHighlight(null)}
                    className="flex items-center gap-2 py-2.5 tabular-nums">
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colors[state] }} />
                    <span className="mr-auto">{label}</span>
                    <strong>{count.toLocaleString()}</strong>
                    <span className="w-16 text-right text-ui-muted">{percent.format(count / total)}</span>
                </li>)}
            </ul>
        </> : <p className="grid min-h-52 place-items-center text-sm text-ui-muted">No orders to break down.</p>}
    </section>;
}

function Comparison({ stores, metric, setMetric }) {
    const { formatPrice } = useCurrency('base');
    const ranked = [...stores].sort((a, b) => b[metric] - a[metric]);
    const peak = ranked[0][metric];
    const total = stores.reduce((sum, store) => sum + Number(store[metric]), 0);
    const color = metric === 'sales' ? 'var(--seller-chart-green)' : 'var(--seller-chart-cyan)';
    return <section className={panel}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold">
                <ChartNoAxesColumn size={20} className="text-ui-muted" /> Compare locations
            </h2>
            <MetricSwitch metric={metric} onChange={setMetric} label="Comparison metric" />
        </div>
        <ol className="space-y-4 text-sm">
            {ranked.map(store => <li key={store.id}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <span className="min-w-0 break-words"><StoreName business={store.is_business}>{store.name}</StoreName></span>
                    <span className="flex items-baseline gap-3 tabular-nums">
                        {total > 0 && <span className="text-xs text-ui-muted">{percent.format(store[metric] / total)} of total</span>}
                        <strong>{metric === 'sales' ? formatPrice(store.sales) : store.orders.toLocaleString()}</strong>
                    </span>
                </div>
                <div className="h-2 rounded-full bg-ui-inset">
                    <div className="h-full rounded-full" style={{ backgroundColor: color, width: (peak ? 100 * store[metric] / peak : 0) + '%' }} />
                </div>
            </li>)}
        </ol>
    </section>;
}

export function LocationReport({ data, children }) {
    const [trendMetric, setTrendMetric] = useState('orders');
    const [comparisonMetric, setComparisonMetric] = useState('orders');
    if (!data?.stores.length) return null;
    return <div className="seller-tool-analytics space-y-5">
        {children}
        <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
            <Trend metric={trendMetric} setMetric={setTrendMetric}
                trend={data.trend} interval={data.interval} totals={data.totals} />
            <StatusMix statuses={data.statuses} total={data.totals.orders} />
        </div>
        {data.stores.length > 1 && <Comparison stores={data.stores} metric={comparisonMetric} setMetric={setComparisonMetric} />}
        <p className="text-xs text-ui-muted">Orders are grouped by date placed. Sales include completed orders only. Staff counts are current.</p>
    </div>;
}
