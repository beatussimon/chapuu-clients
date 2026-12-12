export default function BrandMark({ light = false, className = 'size-7' }: { light?: boolean; className?: string }) {
    return <img src="/logo.png" alt="Chapuu" width="32" height="32"
        className={'shrink-0 object-contain brightness-0 ' + (light ? 'invert ' : 'dark:invert ') + className} />;
}
