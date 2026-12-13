import { createContext, useContext, useEffect, useRef, useState } from 'react';
import apiClient, { BACKEND_URL } from '../api/client';

const SeasonContext = createContext({ config: null });

export function useSeason() {
    return useContext(SeasonContext);
}

export function SeasonProvider({ children }) {
    const [config, setConfig] = useState(null);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [revision, setRevision] = useState(0);
    const writing = useRef(false);
    const read = useRef(null);

    useEffect(() => {
        async function refresh() {
            if (writing.current || document.hidden) return;
            read.current?.abort();
            const controller = new AbortController();
            read.current = controller;
            try {
                const response = await fetch(BACKEND_URL + '/api/appearance/', {
                    signal: controller.signal, credentials: 'omit',
                });
                if (!response.ok) throw new Error();
                const data = await response.json();
                if (!data.options?.[data.season]) throw new Error();
                if (!controller.signal.aborted) {
                    setConfig(data);
                    setFailed(false);
                }
            } catch {
                if (!controller.signal.aborted) setFailed(true);
            }
        }
        refresh();
        const timer = setInterval(refresh, 5 * 60 * 1000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            read.current?.abort();
            clearInterval(timer);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, [revision]);

    async function apply(season) {
        if (writing.current) return;
        writing.current = true;
        read.current?.abort();
        setSaving(true);
        try {
            const { data } = await apiClient.put('/appearance/', { season });
            setConfig(data);
            setFailed(false);
        } finally {
            writing.current = false;
            setSaving(false);
        }
    }

    return <SeasonContext.Provider value={{ config, failed, saving, apply, retry: () => setRevision(n => n + 1) }}>
        {children}
    </SeasonContext.Provider>;
}
