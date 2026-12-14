import '../pages/seller/PosLayout.css';
import './SellerNavigation.css';

export function ListSkeleton({ label = 'Loading content', rows = 4 }) {
    return <div role="status" aria-label={label} className="w-full space-y-4 p-4 motion-safe:animate-pulse">
        {Array.from({ length: rows }, (_, index) => (
            <div key={index} aria-hidden="true" className="flex items-center gap-4">
                <div className="size-14 shrink-0 rounded-xl bg-ui-inset" />
                <div className="flex-1 space-y-2">
                    <div className="h-3 w-2/3 max-w-80 rounded-full bg-ui-inset" />
                    <div className="h-2.5 w-2/5 max-w-48 rounded-full bg-ui-inset" />
                </div>
            </div>
        ))}
    </div>;
}

export function ReportSkeleton() {
    return <div role="status" aria-label="Loading analytics" className="@container space-y-6 motion-safe:animate-pulse">
        <div aria-hidden="true" className="@container">
            <div data-wide="false" className="analytics-cards grid grid-cols-2 gap-2 @[34rem]:grid-cols-3 @[61rem]:grid-cols-6 md:gap-3">
                {[0, 1, 2, 3, 4, 5].map(i => <div className="min-w-0 space-y-3 rounded-2xl bg-ui-panel p-3 md:p-4" key={i}>
                    <div className="h-3 w-2/3 rounded-full bg-ui-inset" />
                    <div className="h-[1.875rem] w-3/4 rounded-lg bg-ui-inset md:h-9" />
                    <div className="h-3 w-full rounded-full bg-ui-inset" />
                </div>)}
            </div>
        </div>
        <div aria-hidden="true" className="grid gap-6 @[54rem]:grid-cols-3 @[54rem]:[&>*:first-child]:col-span-2 [&>*]:min-h-80">
            <div className="min-w-0 rounded-2xl bg-ui-panel p-4 sm:p-5">
                <div className="h-5 w-32 rounded-full bg-ui-inset" />
                <div className="mt-8 flex h-52 flex-col justify-between py-3">
                    {[0, 1, 2, 3, 4].map(i => <div key={i} className="h-1 rounded-full bg-ui-inset" />)}
                </div>
            </div>
            <div className="min-w-0 rounded-2xl bg-ui-panel p-4 sm:p-5">
                <div className="h-5 w-32 rounded-full bg-ui-inset" />
                <div className="mx-auto mt-10 size-44 rounded-full border-[26px] border-ui-inset" />
            </div>
        </div>
    </div>;
}

function Block({ className = 'h-3 w-2/3' }) {
    return <div aria-hidden="true" className={'rounded-xl bg-ui-inset ' + className} />;
}

export function ProductSkeleton({ className = 'grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6' }) {
    return <div role="status" aria-label="Loading products" className={className + ' motion-safe:animate-pulse'}>
        {Array.from({ length: 8 }, (_, i) => <div key={i} aria-hidden="true" className="min-w-0 space-y-2">
            <Block className="aspect-square w-full" />
            <Block className="h-4 w-4/5" />
            <Block className="h-4 w-3/5" />
            <Block className="h-3 w-1/2" />
            <div className="flex items-center justify-between"><Block className="h-4 w-2/5" /><Block className="h-9 w-1/3 rounded-full" /></div>
        </div>)}
    </div>;
}

export function PosSkeleton() {
    return <div className="seller-tool seller-tool-pos flex w-full flex-col overflow-hidden" role="status" aria-label="Loading point of sale">
        <div className="pos-header">
            <div className="flex min-w-0 items-center gap-3">
                <div aria-hidden="true" className="bg-ui-inset size-11 shrink-0 rounded-full" />
                <Block className="hidden size-7 sm:block" />
                <Block className="h-6 w-32 sm:h-8 sm:w-44" />
            </div>
            <Block className="pos-store-name mx-auto h-5 w-4/5" />
            <div className="flex shrink-0 items-center justify-self-end gap-4">
                <Block className="hidden h-4 w-20 md:block" />
                <div aria-hidden="true" className="bg-ui-inset hidden h-11 w-[8.75rem] rounded-full md:block" />
                <div aria-hidden="true" className="bg-ui-inset pos-clear h-11 rounded-full" />
            </div>
        </div>
        <div aria-hidden="true" className="bg-ui-inset h-[3.25rem] shrink-0 rounded-full md:hidden" />
        <div className="pos-workspace">
            <div className="pos-catalog flex">
                <div className="pos-catalog-tools">
                    <div aria-hidden="true" className="bg-ui-inset h-11 rounded-full" />
                    <div className="flex gap-2" aria-hidden="true">
                        <div className="h-11 w-28 rounded-full bg-ui-inset" />
                        <div className="h-11 w-24 rounded-full bg-ui-inset" />
                    </div>
                </div>
                <div className="pos-products custom-scrollbar" inert>
                    <div className="pos-product-grid motion-safe:animate-pulse">
                        {Array.from({ length: 8 }, (_, i) => <div key={i} className="pos-product">
                            <Block className="pos-product-image" />
                            <div className="pos-product-details">
                                <div className="space-y-2"><Block className="h-4 w-4/5" /><Block className="h-4 w-1/2" /></div>
                                <div className="pos-product-meta"><Block className="h-4 w-2/5" /><div aria-hidden="true" className="bg-ui-inset h-8 w-16 rounded-full" /></div>
                            </div>
                        </div>)}
                    </div>
                </div>
            </div>
            <div className="pos-cart hidden gap-5 p-4 md:flex" aria-hidden="true">
                <Block className="h-6 w-36" /><div aria-hidden="true" className="bg-ui-inset mx-auto my-auto size-14 rounded-full" />
                <Block className="h-11" /><Block className="h-11" /><Block className="h-24" />
            </div>
        </div>
    </div>;
}

export function MenuSkeleton() {
    return <div role="status" aria-label="Loading menu" className="menu-builder mx-auto w-full max-w-6xl motion-safe:animate-pulse">
        <div aria-hidden="true" className="menu-builder-header flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="space-y-2"><Block className="h-[1.8125rem] w-36" /><Block className="h-4 w-20" /></div>
            <Block className="h-11 w-36 rounded-full max-[23rem]:w-full" />
        </div>
        <Block className="my-4 h-11 w-full rounded-2xl" />
        {[0,1,2,3].map(i => <div key={i} aria-hidden="true" className="menu-builder-product">
            <Block className="menu-builder-thumbnail" />
            <div className="menu-builder-product-name space-y-2 py-1"><Block /><Block className="h-3 w-1/2 max-[44rem]:mb-2" /></div>
            <Block className="h-4 w-20 [grid-area:details]" />
            <Block className="h-5 w-14 rounded-full [grid-area:status]" />
            <Block className="h-11 w-24 [grid-area:actions] max-[44rem]:h-[6.875rem] max-[44rem]:w-10" />
        </div>)}
    </div>;
}

export function RowsSkeleton({ label, cards = false, rows = 3 }) {
    return <div role="status" aria-label={label} className="grid w-full min-w-0 gap-3 motion-safe:animate-pulse">
        {Array.from({length: rows}, (_, i) => <div key={i} aria-hidden="true"
            className={cards ? 'space-y-4 rounded-2xl bg-ui-panel p-4' : 'border-b border-ui-border py-3'}>
            <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2"><Block className="h-4 w-3/4 max-w-56" /><Block className="h-3 w-1/2 max-w-36" /></div>
                <Block className="h-9 w-20 rounded-full" />
            </div>
            {cards && <><Block className="h-4 w-1/2" /><Block className="h-11 w-full rounded-full" /></>}
        </div>)}
    </div>;
}

export function TicketSkeleton() {
    return <div role="status" aria-label="Loading orders" className="seller-order motion-safe:animate-pulse">
        <Block className="h-5 w-40 max-w-full !bg-ui-panel" />
        <Block className="h-3 w-1/3 !bg-ui-panel" />
        <Block className="h-11 rounded-full !bg-ui-panel" />
        <Block className="mt-2 h-4 w-2/3 !bg-ui-panel" />
        <Block className="h-3 w-1/2 !bg-ui-panel" />
        <Block className="mt-4 h-11 rounded-full !bg-ui-panel" />
    </div>;
}

export function QRSkeleton() {
    return <div role="status" aria-label="Loading QR codes" className="mx-auto max-w-6xl space-y-6 motion-safe:animate-pulse sm:space-y-8">
        <div className="flex items-center justify-between"><Block className="h-7 w-36" /><Block className="h-11 w-24 rounded-full" /></div>
        <div className="seller-qr-grid grid gap-3 md:grid-cols-3">
            {[0,1,2].map(i => <div key={i} className="seller-tool-qr-ticket rounded-2xl bg-ui-panel">
                <Block className="seller-tool-qr-paper aspect-square w-full max-w-[184px] !bg-ui-inset" />
                <Block className="h-5 w-24" /><Block className="h-11 w-32 max-w-full rounded-full" />
            </div>)}
        </div>
        <Block className="h-7 w-40" />
    </div>;
}

export function ReportPageSkeleton({ locations = false }) {
    return <div className={locations ? '@container space-y-5' : 'space-y-6'}>
        {locations ? <>
            <div className="flex h-11 items-center gap-2">
                <Block className="size-11 shrink-0 rounded-full lg:hidden" />
                <Block className="h-6 w-32" />
                <Block className="ml-auto h-11 w-20 rounded-full" />
                <Block className="size-11 shrink-0 rounded-full" />
            </div>
            <div className="grid items-center gap-3 @[42rem]:grid-cols-[1fr_16rem_10rem]">
                <div className="flex h-11 items-center"><Block className="h-4 w-48 max-w-full" /></div>
                <div className="grid grid-cols-2 gap-2 @[42rem]:contents">
                    <Block className="h-11 rounded-full" /><Block className="h-11 rounded-full" />
                </div>
            </div>
            <Block className="h-5 w-44 rounded-full" />
        </> : <div className="flex flex-wrap items-center justify-between gap-3">
            <Block className="h-7 w-48" />
            <Block className="h-11 w-full rounded-full lg:w-80" />
        </div>}
        <ReportSkeleton />
    </div>;
}

// Reserve the same columns before the lazy dashboard chunk and its data arrive.
function SellerDashboardSkeleton({ locations, businessInHeader }) {
    const widths = ['w-32', 'w-20', 'w-16', 'w-12', 'w-14', 'w-16', 'w-16'];
    if (!businessInHeader) widths.push('w-24');
    return <div className="seller-shell no-print">
        <div aria-hidden="true" className="seller-sidebar hidden self-start motion-safe:animate-pulse lg:block">
            <div className="mb-2 flex h-[3.25rem] items-center justify-between pb-2 pl-3">
                <Block className="h-3.5 w-28 rounded-full" />
                <div className="grid size-11 place-items-center"><Block className="size-[19px] rounded-md" /></div>
            </div>
            <div className="grid gap-1">
                {widths.map((width, i) => <div key={i} className="flex h-11 items-center gap-3 px-3">
                    <Block className="size-[19px] shrink-0 rounded-md" />
                    <Block className={`h-3.5 rounded-full ${width}`} />
                </div>)}
            </div>
        </div>
        <div className="min-w-0">
            {locations ? <ReportPageSkeleton locations /> : <>
                <div aria-hidden="true" className="mb-4 flex h-11 items-center gap-2 motion-safe:animate-pulse sm:gap-3 lg:mb-6">
                    <Block className="size-11 shrink-0 rounded-full lg:hidden" />
                    <Block className="h-5 min-w-0 flex-1 max-w-56 sm:h-7" />
                    <Block className="ml-auto h-11 w-12 shrink-0 rounded-full min-[28rem]:w-20 min-[34rem]:w-32" />
                    <Block className="h-11 w-16 shrink-0 rounded-full sm:w-20" />
                </div>
                <div role="status" aria-label="Loading seller dashboard" className="space-y-4 motion-safe:animate-pulse">
                    <Block className="h-16 rounded-full !bg-ui-panel" />
                    <Block className="h-[4.75rem] rounded-2xl !bg-ui-panel" />
                    <div className="flex h-11 items-center justify-between gap-4">
                        <Block className="h-5 w-28" />
                        <Block className="h-4 w-1/3 max-w-sm" />
                    </div>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3">
                        {[0, 1, 2, 3].map(i => <div key={i} aria-hidden="true" className="space-y-4 rounded-2xl bg-ui-panel p-4">
                            <Block className="h-4 w-1/2" /><Block /><Block className="h-10 rounded-full" />
                        </div>)}
                    </div>
                </div>
            </>}
        </div>
    </div>;
}

export function PageSkeleton({ path, businessInHeader }) {
    if (path === '/seller' || path === '/seller/' || path === '/seller/locations') {
        return <SellerDashboardSkeleton locations={path === '/seller/locations'} businessInHeader={businessInHeader} />;
    }
    if (path === '/seller/pos') return <PosSkeleton />;
    if (path === '/seller/menu') return <MenuSkeleton />;
    if (path === '/seller/qrcodes') return <QRSkeleton />;
    if (path === '/seller/analytics') return <ReportPageSkeleton />;
    if (path === '/orders' || path.startsWith('/order/')) return <div className="mx-auto max-w-3xl"><RowsSkeleton cards label="Loading orders" /></div>;
    if (path === '/' || path === '/menu' || path === '/favorites' || path.startsWith('/@') || path.startsWith('/collections/')) return <ProductSkeleton />;
    if (path.startsWith('/seller/')) return <div className="space-y-5">
        <div className="flex items-center justify-between gap-3"><Block className="h-8 w-40" /><Block className="h-11 w-28 rounded-full" /></div>
        <RowsSkeleton label="Loading workspace" />
    </div>;
    return <ListSkeleton />;
}
