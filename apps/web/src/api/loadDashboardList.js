import apiClient from './client';

export default async function loadDashboardList(path, params, signal) {
    const records = new Map();
    for (let page = 1; ; page += 1) {
        const { data } = await apiClient.get(path, { params: { ...params, page }, signal });
        if (Array.isArray(data)) return data;
        if (!Array.isArray(data?.results)) throw new Error(`Invalid list response from ${path}`);

        for (const record of data.results) {
            records.set(record.id, record);
        }
        if (!data.next) return [...records.values()];
    }
}
