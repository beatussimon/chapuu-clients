export function ratingSummary(counts) {
    if (!counts) return null;
    const rows = [5, 4, 3, 2, 1].map(stars => ({ stars, count: counts[stars] ?? 0 }));
    const total = rows.reduce((sum, row) => sum + row.count, 0);
    if (!total) return null;
    const average = rows.reduce((sum, row) => sum + row.stars * row.count, 0) / total;
    // Scale the most common rating to the full track.
    const peak = Math.max(...rows.map(row => row.count));
    return { average, total, rows: rows.map(row => ({ ...row, width: row.count / peak * 100 })) };
}
