import type { ComponentPropsWithoutRef } from 'react';
import { ChevronDown } from 'lucide-react';

export default function CustomerSelect({ className, ...props }: ComponentPropsWithoutRef<'select'>) {
    return <div className="relative min-w-0 max-w-full">
        <select {...props} className={'w-full min-w-0 appearance-none truncate !pl-4 !pr-10 cursor-pointer forced-colors:appearance-auto ' + className} />
        <ChevronDown size={16} aria-hidden="true"
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ui-text forced-colors:hidden" />
    </div>;
}
