import { CheckCircle2, DollarSign, Percent, ShoppingBag, Target, TrendingUp } from 'lucide-react';
import {
    Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useCurrency } from '../utils/useCurrency';
import { compactAxis } from '../utils/compactAxis';
import { reportZone } from '../utils/locationDates';

const colors = ['cyan', 'purple', 'orange', 'green', 'red', 'amber', 'pink', 'blue'];
const tooltip = {
    backgroundColor: 'var(--ui-panel)', border: '1px solid var(--ui-border)',
    borderRadius: 12, color: 'var(--ui-text)', fontSize: 13,
};
const chartPanel = 'min-w-0 seller-tool-panel rounded-2xl p-4 md:p-6';
const intervals = {
    hour: ['Hourly', { hour: '2-digit', minute: '2-digit' }],
    day: ['Daily', { month: 'short', day: 'numeric' }],
    month: ['Monthly', { month: 'short', year: 'numeric' }],
};

function RevenueChart({ points, interval, formatPrice, currency }) {
    const [frequency, options] = intervals[interval];
    const dates = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: reportZone });
    const label = value => dates.format(new Date(value));
    return <section className={chartPanel + ' @[54rem]:col-span-2'}>
        <h3 className="flex items-center gap-2 text-lg font-bold text-ui-text">
            <TrendingUp size={20} className="shrink-0 text-ui-muted" aria-hidden="true" /> Revenue over time ({currency.code})
        </h3>
        <p className="mb-6 mt-1 text-sm text-ui-muted">{frequency} gross and net revenue for the selected period</p>
        {!points.some(p => Number(p.revenue) || Number(p.net_revenue)) ?
            <p className="grid h-56 place-items-center text-sm text-ui-muted">No revenue in this period.</p> :
            <ResponsiveContainer width="100%" height={280} minWidth={0} initialDimension={{ width: 400, height: 280 }}>
                <AreaChart data={points}>
                    <defs>
                        {['cyan', 'green'].map(color => <linearGradient key={color} id={'revenue-' + color} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={'var(--seller-chart-' + color + ')'} stopOpacity={0.3} />
                            <stop offset="95%" stopColor={'var(--seller-chart-' + color + ')'} stopOpacity={0} />
                        </linearGradient>)}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--ui-border)" vertical={false} />
                    <XAxis minTickGap={22} dataKey="day" stroke="var(--ui-muted)" fontSize={13} tickLine={false}
                        axisLine={false} tickFormatter={label} />
                    <YAxis stroke="var(--ui-muted)" fontSize={13} tickLine={false} axisLine={false}
                        tickFormatter={v => compactAxis(v, currency)} />
                    <Tooltip contentStyle={tooltip} itemStyle={{ color: 'var(--ui-text)' }}
                        labelFormatter={label} formatter={(value, name) => [formatPrice(value), name]} />
                    <Legend verticalAlign="top" height={42} content={({ payload }) =>
                        <div className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-xs font-medium text-ui-muted sm:text-sm">
                            {payload?.map(entry => <div key={entry.dataKey} className="flex items-center gap-1.5">
                                <span className="h-1.5 w-3 rounded-full" style={{ backgroundColor: entry.color }} />
                                {entry.value}
                            </div>)}
                        </div>} />
                    <Area isAnimationActive={false} type="monotone" dataKey="revenue" name="Gross Revenue"
                        stroke="var(--seller-chart-cyan)" strokeWidth={2} fill="url(#revenue-cyan)" />
                    <Area isAnimationActive={false} type="monotone" dataKey="net_revenue" name="Net Revenue"
                        stroke="var(--seller-chart-green)" strokeWidth={2} fill="url(#revenue-green)" />
                </AreaChart>
            </ResponsiveContainer>}
    </section>;
}

function FulfillmentMix({ modes }) {
    const items = modes.map(({ fulfillment_mode, count }, i) => ({
        label: (fulfillment_mode || 'Other').replaceAll('_', ' '), count,
        fill: 'var(--seller-chart-' + colors[i % colors.length] + ')',
    }));
    return <section className={chartPanel}>
        <h3 className="flex items-center gap-2 text-lg font-bold text-ui-text">
            <Percent size={20} className="shrink-0 text-ui-muted" aria-hidden="true" /> Fulfillment Mix
        </h3>
        <p className="mb-4 mt-1 text-sm text-ui-muted">Completed orders by type</p>
        {items.length ? <>
            <ResponsiveContainer width="100%" height={220} minWidth={0} initialDimension={{ width: 300, height: 220 }}>
                <PieChart>
                    <Pie isAnimationActive={false} data={items} innerRadius={55} outerRadius={85} stroke="none"
                        paddingAngle={items.length > 1 ? 4 : 0} dataKey="count" nameKey="label">
                        {items.map(item => <Cell key={item.label} fill={item.fill} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltip} itemStyle={{ color: 'var(--ui-text)' }} />
                </PieChart>
            </ResponsiveContainer>
            <ul className="mt-2 flex flex-wrap justify-center gap-3 text-sm">
                {items.map(item => <li key={item.label} className="flex items-center gap-2">
                    <span className="size-3 rounded-full" style={{ backgroundColor: item.fill }} />
                    {item.label} ({item.count})
                </li>)}
            </ul>
        </> : <p className="grid h-56 place-items-center text-sm text-ui-muted">No completed orders in this period.</p>}
    </section>;
}

export default function AnalyticsOverview({ kpi, revenue = [], modes = [], interval = 'day', commissionNote }) {
    const { formatPrice, defaultCurrency } = useCurrency('base');
    const completed = kpi.completed_orders;
    const cards = [
        ['Total Revenue', formatPrice(kpi.total_revenue), 'cyan', DollarSign, `${completed} completed order${completed === 1 ? '' : 's'}`],
        ['Net Revenue', formatPrice(kpi.net_revenue), 'green', TrendingUp, 'After commission'],
        ['Platform Commission', formatPrice(kpi.total_commission), 'orange', Percent, commissionNote || 'Recorded fees'],
        ['Total Orders', kpi.total_orders, 'purple', ShoppingBag, kpi.cancelled_orders + ' cancelled'],
        ['Avg Order Value', formatPrice(kpi.avg_order_value), 'blue', Target, 'Per completed order'],
        ['Completion Rate', kpi.completion_rate + '%', 'amber', CheckCircle2, completed + ' / ' + kpi.total_orders],
    ];
    // Size all values consistently, including the currency prefix and separators.
    const longest = Math.max(11, ...cards.map(([, value]) => String(value).length));
    return <section className="@container min-w-0 space-y-6" aria-label="Sales overview">
        <dl className="analytics-cards grid gap-2 md:gap-3" data-wide={longest > 13}
            style={{ '--value-length': longest }}>
            {cards.map(([title, value, color, icon, note]) => {
                const Icon = icon;
                return <div key={title} data-metric={color} className="seller-tool-panel flex min-w-0 flex-col rounded-2xl p-3 md:p-4">
                    <dt className="mb-1 text-sm font-medium text-ui-muted">{title}</dt>
                    <dd className="seller-tool-kpi-value mb-2 whitespace-nowrap font-bold">{value}</dd>
                    <dd className="mt-auto flex items-center gap-1 text-sm font-medium text-ui-muted">
                        <Icon size={14} className="shrink-0" aria-hidden="true" /> {note}
                    </dd>
                </div>;
            })}
        </dl>
        <div className="grid grid-cols-1 gap-6 @[54rem]:grid-cols-3">
            <RevenueChart points={revenue} interval={interval} formatPrice={formatPrice} currency={defaultCurrency} />
            <FulfillmentMix modes={modes} />
        </div>
    </section>;
}
