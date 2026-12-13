import { useCanonicalOrder } from '../../hooks/useCanonicalOrder';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Printer, ArrowLeft } from 'lucide-react';
import apiClient from '../../api/client';
import PrintOrderSlip, { ThermalReceipt } from '../../components/PackagingSlip';
import { useCurrency } from '../../utils/useCurrency';

export default function PrintReceipt() {
    const autoPrint = useLocation().pathname.startsWith('/seller/');
    const { orderId } = useParams();
    const navigate = useNavigate();
    const { ready: currencyReady } = useCurrency('base');
    const [result, setResult] = useState(null);
    const [printOrder, setPrintOrder] = useState(null);
    const clearPrintOrder = useCallback(() => setPrintOrder(null), []);

    useEffect(() => {
        const controller = new AbortController();
        apiClient.get(autoPrint ? `/orders/${orderId}/merchant_receipt/` : `/orders/${orderId}/`, { signal: controller.signal })
            .then(({ data }) => {
                if (controller.signal.aborted) return;
                setResult({ orderId, order: data });
                if (autoPrint) setPrintOrder(data);
            })
            .catch(error => {
                if (controller.signal.aborted) return;
                console.error('Failed to load order for printing', error);
                setResult({ orderId, order: null });
            });
        return () => controller.abort();
    }, [orderId, autoPrint]);

    const handleBack = () => {
        if (window.history.length > 1) navigate(-1);
        else navigate(autoPrint?'/seller/pos':'/orders?tab=reservations');
    };

    const order = result?.orderId === orderId ? result.order : null;
    useCanonicalOrder(orderId, order);
    const loading = result?.orderId !== orderId || (order && !currencyReady);
    return (
        <section className="flex min-h-screen flex-col items-center gap-5 bg-ui-canvas px-3 py-6">
            <div className="flex items-center gap-3 no-print">
                <button type="button" onClick={handleBack} className="flex items-center gap-2 rounded-full bg-ui-inset px-4 py-2 text-ui-text">
                    <ArrowLeft size={18} aria-hidden="true" /> Back
                </button>
                {!loading && order && (
                    <button type="button" onClick={() => setPrintOrder({ ...order })} className="flex items-center gap-2 rounded-full bg-ui-primary px-4 py-2 text-ui-on-primary">
                        <Printer size={18} aria-hidden="true" /> Print receipt
                    </button>
                )}
            </div>
            {loading && <p role="status">Loading receipt…</p>}
            {!loading && !order && <p role="alert">Couldn’t load this receipt.</p>}
            {!loading && order && <ThermalReceipt order={order} receipt />}
            {!loading && order && printOrder && <PrintOrderSlip order={printOrder} receipt onDone={clearPrintOrder} />}
        </section>
    );
}
