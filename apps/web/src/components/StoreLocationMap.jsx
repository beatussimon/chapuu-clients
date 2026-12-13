import { useEffect, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import loadLeaflet from '../utils/loadLeaflet';

export default function StoreLocationMap({ lat, lng, name }) {
    const host = useRef(null);
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const node = host.current;
        let active = true;
        let map;
        let loaded = false;
        let resize;
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            loadLeaflet().then(() => {
                if (!active) return;
                const L = window.L;
                // This is a preview. Wheel and touch gestures should scroll the product sheet.
                map = L.map(node, {
                    zoomControl: false, dragging: false, scrollWheelZoom: false, touchZoom: false,
                    doubleClickZoom: false, boxZoom: false, keyboard: false, tapHold: false,
                }).setView([lat, lng], 15);
                map.attributionControl.setPrefix(false);
                L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
                }).on('tileload', () => { loaded = true; })
                    .on('load', () => { if (active) setFailed(!loaded); })
                    .addTo(map);
                resize = new ResizeObserver(() => map.invalidateSize({ animate: false }));
                resize.observe(node);
            }).catch(() => { if (active) setFailed(true); });
        }, { rootMargin: '200px' });
        observer.observe(node);
        return () => {
            active = false;
            observer.disconnect();
            resize?.disconnect();
            map?.remove();
        };
    }, [lat, lng]);

    return <div className="relative isolate h-44 overflow-hidden rounded-xl bg-ui-inset sm:h-52">
        <div ref={host} role="region" aria-label={'Map of ' + name} className="size-full" />
        {failed ? <p className="absolute inset-0 z-[1001] grid place-items-center bg-ui-inset text-sm text-ui-muted">
            Map preview unavailable
        </p> : <MapPin className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full fill-emerald-700 text-white drop-shadow-md"
            size={34} aria-hidden="true" />}
    </div>;
}
