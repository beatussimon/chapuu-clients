import { RowsSkeleton } from '../../components/LoadingSkeleton';
import { useEffect, useState } from 'react';
import { Printer, ReceiptText } from 'lucide-react';
import apiClient from '../../api/client';
import PaginationControls from '../../components/PaginationControls';

const pageSize = 20;
const initialFilters = { search: '', date_from: '', date_to: '', state: '' };
const statuses = {
    CREATED: 'Created',
    AWAITING_PAYMENT: 'Awaiting payment',
    PAID: 'Paid',
    QUEUED: 'Queued',
    PREPARING: 'Preparing',
    READY: 'Ready',
    OUT_FOR_DELIVERY: 'Out for delivery',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
    EXPIRED: 'Expired',
    REFUNDED: 'Refunded',
};

export default function PosSalesHistory({ storeId, formatPrice, onPrint }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [filters, setFilters] = useState(initialFilters);
    const [page, setPage] = useState(1);
    const [sales, setSales] = useState([]);
    const [count, setCount] = useState(0);
    const [isLoading, setIsLoading] = useState(Boolean(storeId));
    const [error, setError] = useState(false);

    const invalidDateRange = Boolean(filters.date_from && filters.date_to && filters.date_from > filters.date_to);

    useEffect(() => {
        if (!storeId || invalidDateRange) return;
        const controller = new AbortController();
        const applied = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
        const timezone = applied.date_from || applied.date_to
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : undefined;
        apiClient.get('/orders/', {
            params: { ...applied, timezone, pos_sales: true, store: storeId, page, page_size: pageSize },
            signal: controller.signal,
        }).then(({ data }) => {
            if (controller.signal.aborted) return;
            setSales(Array.isArray(data?.results) ? data.results : []);
            setCount(Number(data?.count) || 0);
        }).catch(() => {
            if (!controller.signal.aborted) setError(true);
        }).finally(() => {
            if (!controller.signal.aborted) setIsLoading(false);
        });
        return () => controller.abort();
    }, [storeId, filters, page, invalidDateRange]);

    useEffect(() => {
        const search = searchQuery.trim();
        if (search === filters.search) return;
        const timeout = window.setTimeout(() => {
            setPage(1);
            setError(false);
            setIsLoading(!invalidDateRange);
            setFilters(previous => ({ ...previous, search }));
        }, 300);
        return () => window.clearTimeout(timeout);
    }, [searchQuery, filters.search, invalidDateRange]);

    function changeFilter(field, value) {
        const next = { ...filters, [field]: value };
        setPage(1);
        setError(false);
        setIsLoading(!(next.date_from && next.date_to && next.date_from > next.date_to));
        setFilters(next);
    }

    function retry() {
        setIsLoading(true);
        setError(false);
        setFilters({ ...filters });
    }

    function changePage(nextPage) {
        setIsLoading(true);
        setPage(nextPage);
    }

    const showResults = !isLoading && !error && !invalidDateRange;

    return (
        <section className="pos-history custom-scrollbar" aria-labelledby="pos-history-heading">
            <div className="pos-history-heading">
                <h2 id="pos-history-heading">Sales history</h2>
                {showResults && storeId && <p className="text-ui-muted text-sm">{count.toLocaleString()} {count === 1 ? 'sale' : 'sales'}</p>}
            </div>
            <div className="pos-history-filters" role="group" aria-label="Filter sales">
                <label className="pos-history-search">
                    Search
                    <input className="pos-field" type="search" placeholder="Order, customer, or item"
                        value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
                </label>
                <label>
                    From
                    <input className="pos-field" type="date" max={filters.date_to || undefined} aria-invalid={invalidDateRange || undefined}
                        value={filters.date_from} onChange={event => changeFilter('date_from', event.target.value)} />
                </label>
                <label>
                    To
                    <input className="pos-field" type="date" min={filters.date_from || undefined} aria-invalid={invalidDateRange || undefined}
                        value={filters.date_to} onChange={event => changeFilter('date_to', event.target.value)} />
                </label>
                <label>
                    Status
                    <select className="pos-field" value={filters.state}
                        onChange={event => changeFilter('state', event.target.value)}>
                        <option value="">All statuses</option>
                        {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                </label>
            </div>
            {invalidDateRange && <p className="mt-4 text-sm text-ui-error-text" role="alert">Enter an end date on or after the start date.</p>}
            {isLoading && <RowsSkeleton label="Loading sales" />}
            {(error || !storeId) && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-ui-error-text" role="alert">Couldn’t load sales history.</p>
                    {storeId && <button type="button" className="pos-button" onClick={retry}>Try again</button>}
                </div>
            )}
            {showResults && sales.length === 0 && storeId && (
                <div className="pos-empty mt-6">
                    <ReceiptText size={24} aria-hidden="true" />
                    <p>No sales found</p>
                </div>
            )}
            {showResults && sales.length > 0 && (
                <ul className="pos-history-list" aria-label="Sales">
                    {sales.map(sale => {
                        const customer = sale.customer_display_name && sale.customer_display_name !== 'Walk-in'
                            ? sale.customer_display_name
                            : 'Walk-in customer';
                        return (
                            <li key={sale.id} className="pos-history-sale">
                                <div>
                                    <p className="font-semibold">Order {sale.code ?? sale.id}</p>
                                    <p className="text-sm text-ui-muted">{customer}</p>
                                </div>
                                <time className="text-sm text-ui-muted" dateTime={sale.created_at}>
                                    {new Date(sale.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                                </time>
                                <span className="pos-sale-status" data-state={sale.state}>{statuses[sale.state] || sale.state}</span>
                                <strong className="pos-sale-total">{sale.settlement ? (Number(sale.settlement.returned)>0?'Returned '+formatPrice(sale.settlement.returned):'Collected '+formatPrice(sale.settlement.collected)) : formatPrice(sale.total_amount)}</strong>
                                <button type="button" className="pos-button pos-icon-button"
                                    aria-label={`Reprint receipt for order ${sale.code ?? sale.id}`} title="Reprint receipt"
                                    onClick={() => onPrint({ ...sale, customer_display_name: customer })}>
                                    <Printer size={18} />
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
            {!error && !invalidDateRange && <PaginationControls page={page} totalPages={Math.ceil(count / pageSize)} isLoading={isLoading} onPageChange={changePage} />}
        </section>
    );
}
