export const periods = {
    today: 'Today', yesterday: 'Yesterday', week: 'This week', month: 'This month',
    previous: 'Last month', year: 'This year', last30: 'Last 30 days', custom: 'Custom dates',
};

export const reportZone = 'Africa/Dar_es_Salaam';
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: reportZone });
const iso = date => date.toISOString().slice(0, 10);

export function dateRange(period, now = new Date()) {
    // Use UTC for calendar arithmetic after finding today's date in Tanzania.
    const today = calendar.format(now);
    const start = new Date(today);
    let to = today;
    switch (period) {
        case 'yesterday':
            start.setUTCDate(start.getUTCDate() - 1);
            to = iso(start);
            break;
        case 'week': start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7); break;
        case 'month': start.setUTCDate(1); break;
        case 'previous':
            start.setUTCDate(0);
            to = iso(start);
            start.setUTCDate(1);
            break;
        case 'year': start.setUTCMonth(0, 1); break;
        case 'last30': start.setUTCDate(start.getUTCDate() - 29); break;
    }
    return { from: iso(start), to };
}
