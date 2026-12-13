import { compactAxis } from '../../utils/compactAxis';
import '../SellerTools.css';
import { useState, useEffect } from 'react';
import apiClient from '../../api/client';
import { motion as Motion } from 'framer-motion';
import {
    BarChart3, TrendingUp, DollarSign, ShoppingBag, Clock, AlertTriangle,
    Download, RefreshCw, Target, Lightbulb, ArrowUpRight, ArrowDownRight,
    Percent, CheckCircle2
} from 'lucide-react';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import { useCurrency } from '../../utils/useCurrency';
import toast from 'react-hot-toast';

const COLORS = ['cyan', 'purple', 'orange', 'green', 'red', 'amber', 'pink', 'blue']
    .map(color => `var(--seller-chart-${color})`);
const chartTooltipStyle = {
    backgroundColor: 'var(--ui-panel)',
    border: '1px solid var(--ui-border)',
    borderRadius: '12px',
    color: 'var(--ui-text)',
};

const PRESETS = [
    { label: 'Today', days: 0 },
    { label: 'Last 7 days', days: 7 },
    { label: 'Last 30 days', days: 30 },
    { label: 'Last 90 days', days: 90 },
    { label: 'Last 365 days', days: 365 },
    { label: 'This year', year: true },
];

function localDate(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function presetRange(preset) {
    const today = new Date();
    const start = new Date(today);
    if (preset.year) start.setMonth(0, 1);
    else start.setDate(today.getDate() - Math.max(0, preset.days - 1));
    return { from: localDate(start), to: localDate(today) };
}

export default function SellerAnalytics() {
    const [storeDetails, setStoreDetails] = useState(null);
    const [data, setData] = useState(null);
    const [activePreset, setActivePreset] = useState(2);
    const [custom, setCustom] = useState(() => presetRange(PRESETS[2]));
    const [revision, setRevision] = useState(0);
    const [resultKey, setResultKey] = useState('');
    const { formatPrice, defaultCurrency } = useCurrency('base');
    const { from, to } = activePreset < 0 ? custom : presetRange(PRESETS[activePreset]);
    const invalid = !from || !to || from > to;
    const requestKey = [from, to, revision].join('/');
    const loading = resultKey !== requestKey;

    useEffect(() => {
        apiClient.get('/stores/my_store/')
            .then(res => setStoreDetails(res.data))
            .catch(() => setStoreDetails(false));
    }, []);

    useEffect(() => {
        if (invalid || !storeDetails?.id) return;
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const response = await apiClient.get('/analytics/seller/?from=' + from + '&to=' + to, { signal: controller.signal, params: { store: storeDetails.id } });
                if (!controller.signal.aborted) setData(response.data);
            } catch {
                if (!controller.signal.aborted) {
                    setData(null);
                    toast.error('Failed to load analytics');
                }
            } finally {
                if (!controller.signal.aborted) setResultKey(requestKey);
            }
        }, activePreset < 0 ? 300 : 0);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [activePreset, from, to, invalid, requestKey, storeDetails?.id]);

    const handleExportCSV = () => {
        if (!data || !data.date_range) return;
        const rows = [['Date', 'Revenue', 'Orders']];
        const revenueData = Array.isArray(data.revenue_by_day) ? data.revenue_by_day : [];
        revenueData.forEach(d => rows.push([d.day, d.revenue, d.count]));
        const csv = rows.map(r => r.join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analytics_${data.date_range.from}_to_${data.date_range.to}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Report exported!');
    };

    const kpi = data?.kpi || {};

    return (
        <div className="seller-tool seller-tool-analytics w-full max-w-[1400px] mx-auto space-y-6">

            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl md:text-3xl font-bold text-ui-text">Business analytics</h1>
                <div className="flex flex-wrap items-center gap-2 w-full min-w-0 lg:w-auto">
                    <select aria-label="Reporting period" value={activePreset}
                        onChange={e => {
                            const next = Number(e.target.value);
                            if (next === -1) setCustom({ from, to });
                            setActivePreset(next);
                        }}
                        className="min-w-0 flex-1 basis-28 lg:flex-none min-h-11 rounded-full bg-ui-panel px-2 text-sm font-semibold text-ui-text">
                        {PRESETS.map((preset, index) => <option key={preset.label} value={index}>{preset.label}</option>)}
                        <option value={-1}>Custom range</option>
                    </select>
                    {activePreset < 0 && (
                        <div className="order-last sm:order-none flex items-center gap-2 w-full sm:w-auto bg-ui-panel rounded-full px-2">
                            <input aria-label="Start date" type="date" value={from}
                                onChange={e => setCustom({ ...custom, from: e.target.value })}
                                className="min-w-0 w-0 flex-1 sm:w-36 min-h-11 bg-transparent text-sm text-ui-text" />
                            <span className="text-ui-muted">–</span>
                            <input aria-label="End date" type="date" value={to}
                                onChange={e => setCustom({ ...custom, to: e.target.value })}
                                className="min-w-0 w-0 flex-1 sm:w-36 min-h-11 bg-transparent text-sm text-ui-text" />
                        </div>
                    )}
                    <button onClick={() => setRevision(value => value + 1)} disabled={invalid || loading}
                        className="grid place-items-center size-11 rounded-full hover:bg-ui-inset text-ui-muted"
                        aria-label="Refresh analytics" title="Refresh">
                        <RefreshCw size={18} />
                    </button>
                    <button onClick={handleExportCSV} disabled={!data || invalid || loading} aria-label="Export CSV"
                        className="seller-tool-primary flex items-center gap-2 min-h-11 px-3 rounded-full disabled:opacity-50 text-sm font-medium">
                        <Download size={16} /><span>Export<span className="hidden sm:inline"> CSV</span></span>
                    </button>
                </div>
            </header>

            {storeDetails === false ? (
                <p role="alert" className="text-ui-error-text text-sm">Could not load this location. <a className="underline" href="/seller">Return to workspace</a></p>
            ) : invalid ? (
                <p role="alert" className="text-ui-error-text text-sm">{!from || !to ? 'Choose both dates.' : 'End date must be on or after the start date.'}</p>
            ) : loading ? (
                <div className="grid seller-tool-kpis grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 md:gap-3">
                    {[1, 2, 3, 4, 5, 6].map(i => (
                        <div key={i} className="min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6 animate-pulse h-32" />
                    ))}
                    <div className="col-span-full seller-tool-panel rounded-2xl animate-pulse h-80" />
                </div>
            ) : data ? (
                <>
                    {/* KPI Cards */}
                    <div className="grid seller-tool-kpis grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2 md:gap-3">
                        {/* Total Revenue */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0 }}
                            data-metric="cyan" className="seller-tool-panel min-w-0 rounded-2xl p-3 md:p-4"
                        >
                            <p className="text-ui-muted text-sm font-medium mb-1">Total Revenue</p>
                            <h3 className="seller-tool-kpi-value font-bold">{formatPrice(kpi.total_revenue)}</h3>
                            <div className="flex items-center gap-1 mt-2 text-sm text-ui-muted font-medium">
                                <DollarSign size={14} /> From {kpi.completed_orders} completed orders
                            </div>
                        </Motion.div>

                        {/* Net Revenue */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
                            data-metric="green" className="seller-tool-panel min-w-0 rounded-2xl p-3 md:p-4"
                        >
                            <p className="text-ui-muted text-sm font-medium mb-1">Net Revenue</p>
                            <h3 className="seller-tool-kpi-value font-bold">{formatPrice(kpi.net_revenue)}</h3>
                            <div className="flex items-center gap-1 mt-2 text-sm text-ui-muted font-medium">
                                <TrendingUp size={14} /> After commission fees
                            </div>
                        </Motion.div>

                        {/* Platform Commission */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                            data-metric="orange" className="seller-tool-panel min-w-0 rounded-2xl p-3 md:p-4"
                        >
                            <p className="text-ui-muted text-sm font-medium mb-1">Platform Commission</p>
                            <h3 className="seller-tool-kpi-value font-bold">{formatPrice(kpi.total_commission)}</h3>
                            <div className="flex items-center gap-1 mt-2 text-sm text-ui-muted font-medium">
                                <Percent size={14} /> {storeDetails?.store_type === 'RESTAURANT' ? '7%' : '2%'} fee on sales
                            </div>
                        </Motion.div>

                        {/* Total Orders */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}
                            data-metric="purple" className="seller-tool-panel min-w-0 rounded-2xl p-3 md:p-4"
                        >
                            <p className="text-ui-muted text-sm font-medium mb-1">Total Orders</p>
                            <h3 className="seller-tool-kpi-value font-bold">{kpi.total_orders}</h3>
                            <div className="flex items-center gap-1 mt-2 text-sm text-ui-muted font-medium">
                                <ShoppingBag size={14} /> {kpi.cancelled_orders} cancelled
                            </div>
                        </Motion.div>

                        {/* Avg Order Value */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                            data-metric="blue" className="seller-tool-panel min-w-0 rounded-2xl p-3 md:p-4"
                        >
                            <p className="text-ui-muted text-sm font-medium mb-1">Avg Order Value</p>
                            <h3 className="seller-tool-kpi-value font-bold">{formatPrice(kpi.avg_order_value)}</h3>
                            <div className="flex items-center gap-1 mt-2 text-sm text-ui-muted font-medium">
                                <Target size={14} /> Per completed order
                            </div>
                        </Motion.div>

                        {/* Completion Rate */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}
                            data-metric="amber" className="seller-tool-panel min-w-0 rounded-2xl p-3 md:p-4"
                        >
                            <p className="text-ui-muted text-sm font-medium mb-1">Completion Rate</p>
                            <h3 className="seller-tool-kpi-value font-bold">{kpi.completion_rate}%</h3>
                            <div className="flex items-center gap-1 mt-2 text-sm text-ui-muted font-medium">
                                <CheckCircle2 size={14} /> {kpi.completed_orders} / {kpi.total_orders}
                            </div>
                        </Motion.div>
                    </div>

                    {/* Charts Row 1 */}
                    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

                        {/* Revenue over time ({defaultCurrency.code}) */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
                            className="xl:col-span-2 min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6"
                        >
                            <h3 className="text-lg font-bold text-ui-text mb-1 flex items-center gap-2">
                                <TrendingUp size={20} className="text-ui-muted" /> Revenue over time ({defaultCurrency.code})
                            </h3>
                            <p className="text-sm text-ui-muted mb-6">Daily gross and net revenue for the selected period</p>
                            <ResponsiveContainer width="100%" height={280} initialDimension={{ width: 400, height: 280 }}>
                                <AreaChart data={Array.isArray(data?.revenue_by_day) ? data.revenue_by_day : []}>
                                    <defs>
                                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--seller-chart-cyan)" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="var(--seller-chart-cyan)" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="netGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="var(--seller-chart-green)" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="var(--seller-chart-green)" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-border)" vertical={false} />
                                    <XAxis minTickGap={22} dataKey="day" stroke="var(--ui-muted)" fontSize="0.8125rem" tickLine={false} axisLine={false}
                                        tickFormatter={v => new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                                    />
                                    <YAxis stroke="var(--ui-muted)" fontSize="0.8125rem" tickLine={false} axisLine={false}
                                        tickFormatter={v => compactAxis(v, defaultCurrency)}
                                    />
                                    <Tooltip
                                        contentStyle={chartTooltipStyle}
                                        itemStyle={{ color: 'var(--ui-text)' }}
                                        labelFormatter={v => new Date(v).toLocaleDateString()}
                                        formatter={(value, name) => [formatPrice(value), name]}
                                    />
                                    <Legend verticalAlign="top" height={36} content={({ payload }) => (
                                        <div className="flex justify-end gap-6 text-sm font-medium text-ui-muted mb-2 flex-wrap">
                                            {(payload ?? []).map((entry, idx) => (
                                                <div key={idx} className="flex items-center gap-1.5">
                                                    <div className="w-3 h-1.5 rounded-full" style={{ backgroundColor: entry.color }} />
                                                    <span>{entry.value}</span>
                                                </div>
                                            ))}
                                        </div>
                                    )} />
                                    <Area isAnimationActive={false} type="monotone" dataKey="revenue" name="Gross Revenue" stroke="var(--seller-chart-cyan)" strokeWidth={2} fill="url(#revGrad)" />
                                    <Area isAnimationActive={false} type="monotone" dataKey="net_revenue" name="Net Revenue" stroke="var(--seller-chart-green)" strokeWidth={2} fill="url(#netGrad)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </Motion.div>

                        {/* Fulfillment Breakdown */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
                            className="min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6"
                        >
                            <h3 className="text-lg font-bold text-ui-text mb-1 flex items-center gap-2">
                                <Percent size={20} className="text-ui-muted" /> Fulfillment Mix
                            </h3>
                            <p className="text-sm text-ui-muted mb-4">Order types breakdown</p>
                            <ResponsiveContainer width="100%" height={220} initialDimension={{ width: 400, height: 220 }}>
                                <PieChart>
                                    <Pie isAnimationActive={false}
                                        data={Array.isArray(data?.fulfillment_breakdown) ? data.fulfillment_breakdown : []}
                                        cx="50%" cy="50%"
                                        innerRadius={55} outerRadius={85}
                                        paddingAngle={4}
                                        dataKey="count"
                                        nameKey="fulfillment_mode"
                                    >
                                        {(Array.isArray(data?.fulfillment_breakdown) ? data.fulfillment_breakdown : []).map((_, i) => (
                                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={chartTooltipStyle}
                                        itemStyle={{ color: 'var(--ui-text)' }}
                                        formatter={(value, name) => [value, String(name).replaceAll('_', ' ')]}
                                    />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="flex flex-wrap justify-center gap-3 mt-2">
                                {(Array.isArray(data?.fulfillment_breakdown) ? data.fulfillment_breakdown : []).map((f, i) => (
                                    <div key={f.fulfillment_mode} className="flex items-center gap-2 text-sm">
                                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                        <span className="text-ui-text">{f.fulfillment_mode.replace('_', ' ')} ({f.count})</span>
                                    </div>
                                ))}
                            </div>
                        </Motion.div>
                    </div>

                    {/* Charts Row 2 */}
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

                        {/* Orders by Hour */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
                            className="min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6"
                        >
                            <h3 className="text-lg font-bold text-ui-text mb-1 flex items-center gap-2">
                                <Clock size={20} className="text-ui-muted" /> Orders by Hour
                            </h3>
                            <p className="text-sm text-ui-muted mb-6">Identify your peak business hours</p>
                            <ResponsiveContainer width="100%" height={250} initialDimension={{ width: 400, height: 250 }}>
                                <BarChart data={Array.isArray(data?.orders_by_hour) ? data.orders_by_hour : []}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-border)" vertical={false} />
                                    <XAxis minTickGap={22} dataKey="hour" stroke="var(--ui-muted)" fontSize="0.8125rem" tickLine={false} axisLine={false}
                                        tickFormatter={h => `${h}:00`}
                                    />
                                    <YAxis stroke="var(--ui-muted)" fontSize="0.8125rem" tickLine={false} axisLine={false} />
                                    <Tooltip
                                        contentStyle={chartTooltipStyle}
                                        itemStyle={{ color: 'var(--ui-text)' }}
                                        labelFormatter={h => `${h}:00 - ${h}:59`}
                                    />
                                    <Bar isAnimationActive={false} dataKey="count" fill="var(--seller-chart-amber)" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </Motion.div>

                        {/* Top Products */}
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}
                            className="min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6"
                        >
                            <h3 className="text-lg font-bold text-ui-text mb-1 flex items-center gap-2">
                                <BarChart3 size={20} className="text-ui-muted" /> Top Products
                            </h3>
                            <p className="text-sm text-ui-muted mb-4">Best sellers by revenue</p>
                            <div className="space-y-3 max-h-[280px] overflow-y-auto pr-2">
                                {(Array.isArray(data?.top_products) ? data.top_products : []).map((p, idx) => {
                                    const maxRev = (Array.isArray(data?.top_products) ? data.top_products : [])[0]?.total_revenue || 1;
                                    const pct = (p.total_revenue / maxRev) * 100;
                                    return (
                                        <div key={p.product_name} className="group">
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-6 h-6 rounded-lg bg-ui-inset flex items-center justify-center text-sm font-bold text-ui-muted">
                                                        {idx + 1}
                                                    </span>
                                                    <span className="min-w-0 text-sm font-medium text-ui-text break-words">{p.product_name}</span>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-sm font-bold text-ui-text">{formatPrice(p.total_revenue)}</span>
                                                    <span className="text-sm text-ui-muted ml-2">{p.total_sold} sold</span>
                                                </div>
                                            </div>
                                            <div className="w-full bg-ui-panel rounded-full h-1.5 overflow-hidden">
                                                <Motion.div
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${pct}%` }}
                                                    transition={{ delay: 0.8 + idx * 0.05, duration: 0.5 }}
                                                    className="h-full rounded-full"
                                                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                                {(Array.isArray(data?.top_products) ? data.top_products : []).length === 0 && (
                                    <p className="text-ui-muted text-sm text-center py-8">No product data for this period</p>
                                )}
                            </div>
                        </Motion.div>
                    </div>

                    {/* Insights Section */}
                    {Array.isArray(data?.insights) && data.insights.length > 0 && (
                        <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.8 }}
                            className="min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6"
                        >
                            <h3 className="text-lg font-bold text-ui-text mb-4 flex items-center gap-2">
                                <Lightbulb size={20} className="text-ui-muted" /> Business Insights
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {data.insights.map((insight, idx) => (
                                    <div key={idx} className="bg-ui-inset rounded-xl p-4 flex items-start gap-3">
                                        <div className="w-8 h-8 rounded-lg bg-ui-inset flex items-center justify-center shrink-0 mt-0.5">
                                            <Lightbulb size={16} className="text-ui-muted" />
                                        </div>
                                        <p className="text-sm text-ui-text leading-relaxed">{insight}</p>
                                    </div>
                                ))}
                            </div>
                        </Motion.div>
                    )}

                    {/* Order State Breakdown */}
                    <Motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}
                        className="min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6"
                    >
                        <h3 className="text-lg font-bold text-ui-text mb-4 flex items-center gap-2">
                            <ShoppingBag size={20} className="text-ui-muted" /> Order Status Breakdown
                        </h3>
                        <div className="flex flex-wrap gap-3">
                            {(Array.isArray(data?.state_breakdown) ? data.state_breakdown : []).map((s) => {
                                const stateColors = {
                                    COMPLETED: 'text-ui-success-text',
                                    CANCELLED: 'text-ui-error-text',
                                    PREPARING: 'text-ui-warning-text',
                                    READY: 'text-ui-success-text',
                                    QUEUED: 'text-ui-muted',
                                    PAID: 'text-ui-info-text',
                                    AWAITING_PAYMENT: 'text-ui-warning-text',
                                    CREATED: 'text-ui-info-text',
                                };
                                return (
                                    <div key={s.state} className={`rounded-full bg-ui-inset px-4 py-3 text-sm font-medium ${stateColors[s.state] || 'text-ui-muted'}`}>
                                        {s.state.replace('_', ' ')} <span className="font-bold ml-1">{s.count}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </Motion.div>
                </>
            ) : (
                <div className="text-center py-20 text-ui-muted">
                    <BarChart3 size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No analytics data available</p>
                </div>
            )}
        </div>
    );
}
