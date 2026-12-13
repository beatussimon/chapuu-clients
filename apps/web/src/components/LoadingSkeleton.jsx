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
    return <div role="status" aria-label="Loading locations" className="space-y-5 motion-safe:animate-pulse">
        <div aria-hidden="true" className="@container">
            <div className="grid grid-cols-2 gap-2 @[34rem]:grid-cols-3 @[61rem]:grid-cols-6 md:gap-3">
                {[0, 1, 2, 3, 4, 5].map(i => <div className="min-w-0 space-y-3 rounded-2xl bg-ui-panel p-4" key={i}>
                    <div className="h-3 w-2/3 rounded-full bg-ui-inset" />
                    <div className="h-6 w-3/4 rounded-lg bg-ui-inset" />
                    <div className="h-3 w-full rounded-full bg-ui-inset" />
                </div>)}
            </div>
        </div>
        <div aria-hidden="true" className="grid gap-4 lg:grid-cols-[1.8fr_1fr]">
            <div className="h-80 rounded-3xl border border-ui-border bg-ui-panel p-5">
                <div className="h-5 w-32 rounded-full bg-ui-inset" />
                <div className="mt-8 h-52 rounded-xl bg-ui-inset" />
            </div>
            <div className="h-80 rounded-3xl border border-ui-border bg-ui-panel p-5">
                <div className="h-5 w-32 rounded-full bg-ui-inset" />
                <div className="mx-auto mt-10 size-44 rounded-full border-[26px] border-ui-inset" />
            </div>
        </div>
    </div>;
}

export function ProductSkeleton() {
    return <div role="status" aria-label="Loading products" className="grid grid-cols-2 gap-4 p-4 motion-safe:animate-pulse md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => <div key={index} aria-hidden="true" className="space-y-2">
            <div className="aspect-square rounded-xl bg-ui-inset" />
            <div className="h-3 w-3/4 rounded-full bg-ui-inset" />
            <div className="h-3 w-1/3 rounded-full bg-ui-inset" />
        </div>)}
    </div>;
}
