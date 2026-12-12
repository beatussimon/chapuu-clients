import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function PaginationControls({ page, totalPages, onPageChange, isLoading }) {
    if (totalPages <= 1) return null;

    const start = Math.max(1, Math.min(page - 2, totalPages - 4));
    const control = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed';
    const inactive = 'text-ui-text hover:bg-ui-inset';

    return (
        <div role="navigation" aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-1 py-3">
            <button type="button" aria-label="Previous page" disabled={page <= 1 || isLoading}
                onClick={() => onPageChange(page - 1)} className={control + ' ' + inactive}>
                <ChevronLeft size={18} />
            </button>
            <span aria-live="polite" className="text-sm tabular-nums text-ui-muted sm:order-first">
                Page {page} of {totalPages}
            </span>
            <div className="hidden sm:flex gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i).map(number => (
                    <button type="button" key={number} disabled={isLoading}
                        aria-label={'Page ' + number} aria-current={page === number ? 'page' : undefined}
                        onClick={() => onPageChange(number)}
                        className={control + ' ' + (page === number ? 'bg-ui-primary text-ui-on-primary' : inactive)}>
                        {number}
                    </button>
                ))}
            </div>
            <button type="button" aria-label="Next page" disabled={page >= totalPages || isLoading}
                onClick={() => onPageChange(page + 1)} className={control + ' ' + inactive}>
                <ChevronRight size={18} />
            </button>
        </div>
    );
}
