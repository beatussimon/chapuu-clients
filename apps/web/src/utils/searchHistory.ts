const key = 'chapuu_recent_searches';

export function readSearches(): string[] {
    try {
        const saved = JSON.parse(localStorage.getItem(key) || '[]');
        return Array.isArray(saved) ? saved.filter(term => typeof term === 'string' && term.trim()).slice(0, 8) : [];
    } catch {
        return [];
    }
}

export function rememberSearch(term: string) {
    const value = term.trim();
    const history = readSearches();
    if (!value) return history;
    const updated = [value, ...history.filter(t => t.toLowerCase() !== value.toLowerCase())].slice(0, 8);
    try {
        localStorage.setItem(key, JSON.stringify(updated));
    } catch {
        // The page can still use its in-memory list.
    }
    return updated;
}

export function clearSearches() {
    try {
        localStorage.removeItem(key);
    } catch {
        // Storage may be unavailable.
    }
}
