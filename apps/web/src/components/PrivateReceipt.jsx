import { useEffect, useState } from 'react';
import apiClient from '../api/client';

export default function PrivateReceipt({ path, alt, className }) {
    const [result, setResult] = useState(null);
    useEffect(() => {
        const controller = new AbortController();
        let url;
        apiClient.get(path, { signal: controller.signal, responseType: 'blob' })
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                url = URL.createObjectURL(data);
                setResult({path, url});
            })
            .catch(() => {
                if (!controller.signal.aborted) setResult({path, error: true});
            });
        return () => {
            controller.abort();
            if (url) URL.revokeObjectURL(url);
        };
    }, [path]);
    if (result?.path !== path) return <span>Loading receipt…</span>;
    if (result.error) return <span>Receipt unavailable</span>;
    return <img src={result.url} alt={alt} className={className} />;
}
