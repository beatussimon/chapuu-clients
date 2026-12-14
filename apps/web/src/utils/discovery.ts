export function distanceLabel(km?: number | null) {
    if (km == null || !Number.isFinite(km) || km < 0) return '';
    if (km < 0.05) return '<50 m';
    return km < 1 ? '≈' + Math.round(km * 1000) + ' m' : '≈' + Number(km.toFixed(1)) + ' km';
}

export function searchLink(search: string) {
    const params = new URLSearchParams(search);
    if (!params.has('q')) return '/search';
    const next = new URLSearchParams();
    for (const key of ['q', 'type', 'diet', 'store_type', 'max_price', 'max_prep', 'sort', 'is_open', 'min_rating']) {
        const value = params.get(key);
        if (value) next.set(key, value);
    }
    return '/search?' + next;
}
