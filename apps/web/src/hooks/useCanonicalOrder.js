import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Upgrade saved links only after a scoped API read has identified this order.
export function useCanonicalOrder(id, order) {
    const navigate = useNavigate();
    const { pathname, search, hash, state } = useLocation();
    useEffect(() => {
        if (!order?.public_id || String(order.id) !== id || !/^\d+$/.test(id)) return;
        const path = pathname.replace(/\/\d+(?=\/receipt\/?$|\/?$)/, '/' + order.public_id);
        if (path !== pathname) navigate(path + search + hash, { replace: true, state, preventScrollReset: true });
    }, [id, order, pathname, search, hash, state, navigate]);
}
