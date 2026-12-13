import type { ComponentPropsWithoutRef } from 'react';

export default function CustomerSelect({ className, ...props }: ComponentPropsWithoutRef<'select'>) {
    return <div className="min-w-0 max-w-full">
        <select {...props} className={'w-full min-w-0 truncate cursor-pointer ' + className} />
    </div>;
}
