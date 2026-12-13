import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { categoryScrollState } from '../utils/categoryScroll';

export function CategoryScroller({ variant, children }: {
    variant: 'circles' | 'pills';
    children: ReactNode;
}) {
    const circles = variant === 'circles';
    const rail = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const railId = useId();
    const [edges, setEdges] = useState({ previous: false, next: false });
    useEffect(() => {
        const node = rail.current;
        if (!node || !content.current) return;
        const measure = () => {
            const { previous, next } = categoryScrollState(node);
            setEdges(current => current.previous === previous && current.next === next ? current : { previous, next });
        };
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        observer.observe(content.current);
        node.addEventListener('scroll', measure, { passive: true });
        measure();
        return () => { observer.disconnect(); node.removeEventListener('scroll', measure); };
    }, []);
    const scroll = (direction: number) => {
        const node = rail.current;
        if (!node) return;
        node.scrollBy({
            left: direction * categoryScrollState(node).step,
            behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
    };

    return (
        <div className="relative">
            <div id={railId} ref={rail} data-previous={edges.previous} data-next={edges.next}
                className={`category-rail-scroll overflow-x-auto ${circles ? 'snap-x' : 'scroll-px-12'}`}>
                <div ref={content} className={`flex w-max min-w-full ${circles ? 'gap-2 py-1 sm:gap-4' : 'items-center gap-1.5'}`}>
                    {children}
                </div>
            </div>
            {([-1, 1] as const).map(direction => {
                const previous = direction === -1;
                if (previous ? !edges.previous : !edges.next) return null;
                const Icon = previous ? ChevronLeft : ChevronRight;
                return (
                    <button
                        key={direction}
                        type="button"
                        aria-label={previous ? 'Previous categories' : 'More categories'}
                        aria-controls={railId}
                        className={'absolute grid size-11 cursor-pointer place-items-center rounded-full text-ui-text ' +
                            (circles ? 'top-[1.125rem] sm:top-[1.875rem] ' : 'top-1/2 -translate-y-1/2 ') +
                            (previous ? 'left-0' : 'right-0')}
                        onClick={() => scroll(direction)}
                    >
                        <span className="grid size-9 place-items-center rounded-full bg-ui-panel shadow-md transition-colors hover:bg-ui-inset sm:size-10">
                            <Icon size={20} aria-hidden="true" />
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
