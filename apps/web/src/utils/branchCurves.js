const palette = ['cyan', 'purple', 'green', 'orange', 'blue', 'pink', 'red'];

export function branchColor(index) {
    return palette[index] ? 'var(--seller-chart-' + palette[index] + ')'
        : 'hsl(' + Math.round(index * 137.508 % 360) + ' 65% 54%)';
}

export function branchName(name, brand) {
    const prefix = brand + ' - ';
    return brand && name.startsWith(prefix) ? name.slice(prefix.length).replace(/ branch$/i, '') : name;
}

export function branchCurves(report, metric, hidden) {
    const { stores, brand, main_id, trend } = report;
    // Keep the combined curve for a single location and for older API responses.
    if (stores.length < 2 || !stores.every(store => store.trend)) return null;

    const series = stores.map((store, index) => {
        const label = store.id === main_id && store.name === brand ? 'Main location' : branchName(store.name, brand);
        return { store, label, key: 'store_' + store.id, color: branchColor(index) };
    });
    const selected = series.filter(({ store }) => !hidden.includes(store.id));
    const visible = selected.length ? selected : series;
    let peak = null;
    const points = trend.map(({ at }) => {
        const point = { at };
        for (const line of visible) {
            const value = Number(line.store.trend[at]?.[metric] ?? 0);
            point[line.key] = value;
            if (!peak || value > peak.value) peak = { line, at, value };
        }
        return point;
    });
    return { series, visible, points, peak };
}
