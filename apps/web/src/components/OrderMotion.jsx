import { StoreName } from './SellerBadge';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { phase, featuredOrder } from '../utils/orderPhase';
import { SeasonalOrderArt } from './SeasonalMark';
import './OrderMotion.css';

function MotionFrame({ children, className }) {
    const frame = useRef(null);
    useEffect(() => {
        const node = frame.current;
        let visible = true;
        const update = () => node.toggleAttribute('data-paused', document.hidden || !visible);
        const observer = typeof IntersectionObserver === 'undefined' ? null :
            new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
        observer?.observe(node);
        update();
        document.addEventListener('visibilitychange', update);
        return () => {
            observer?.disconnect();
            document.removeEventListener('visibilitychange', update);
        };
    }, []);
    return <span aria-hidden="true" className={'om ' + className} ref={frame}>{children}</span>;
}

function Ticket() {
    return <g>
        <path fill="currentColor" d="M-24-32q0-4 4-4h40q4 0 4 4v66l-6-4-6 4-6-4-6 4-6-4-6 4-6-4-6 4Z" />
        <path fill="var(--om-cut)" d="M-16-28l14 6-14 6 3-6Z" />
        <path stroke="var(--om-cut)" strokeWidth="2.5" d="M2-24h13M2-19h9M-15-8h17m7 0h6M-15 0h12m12 0h6M-15 8H0m9 0h6" />
        <path stroke="var(--om-green)" strokeWidth="4" d="M-14 20H-6m10 0h11" />
    </g>;
}

function Plane() {
    return <g>
        <path fill="currentColor" d="M-25-22 36 0-25 22-11 0Z"/>
        <path fill="var(--om-cut)" opacity=".27" d="M-11 0H36L-25 22Z"/>
        <path fill="var(--om-cut)" opacity=".55" d="M-11 0H36L-17 9Z"/>
    </g>;
}

function Check() {
    return <g>
        <circle className="om-seal" r="30" fill="var(--om-green)"/>
        <path className="om-check" d="m-10 0 7 7 14-15" stroke="var(--om-cut)" strokeWidth="5"/>
    </g>;
}

function Flight() {
    return <>
        <g className="om-slip"><Ticket/>
            <path fill="var(--om-cut)" opacity=".2" className="om-fold" d="M-24-34V34L23 0Z"/>
        </g>
        <g className="om-flight">
            <path d="M0 0C65-60 130-50 121-5S17 53-46 36-144-34-91-47-42-3 0 0"
                pathLength="100" stroke="var(--om-green)" strokeWidth="1.5" className="om-trail"/>
            <g className="om-plane"><Plane/></g>
        </g>
    </>;
}

function Meal({ serve }) {
    if (serve) return <g>
        <path d="M-50 24H50L40 31H-40Z" fill="currentColor"/>
        <g className="om-lid">
            <path d="M-40 18a40 38 0 0 1 80 0Z" fill="currentColor"/>
            <path d="M-28 8q2-9 13-15" stroke="var(--om-cut)" strokeWidth="4"/>
            <circle cy="-25" r="5" fill="var(--om-green)"/>
        </g>
    </g>;
    return <g>
        <g className="om-steam" stroke="currentColor" strokeWidth="2.5">
            <path d="M-22-20c5-7-6-8-1-15M-8-27c6-7-6-9-1-16M6-22c6-8-6-9-1-15"/>
        </g>
        <g className="om-pan">
            <path d="M-45 5H25Q20 30-8 30T-45 5Z" fill="currentColor"/>
            <path stroke="currentColor" strokeWidth="7" d="M20 9 55-4"/>
            <path stroke="var(--om-cut)" strokeWidth="2.6" d="M-31 13q5 8 18 9"/>
            <g className="om-toss" fill="var(--om-green)">
                <path d="M-28 0q-9-6-6-14Q-20-12-21 0Z"/>
                <circle cx="-9" cy="-5" r="5.5"/>
                <rect x="2" y="-10" rx="2" width="13" height="8" transform="rotate(-24 8 -6)"/>
            </g>
        </g>
        <path d="M-21 38H2" stroke="var(--om-green)" strokeWidth="3.5"/>
    </g>;
}

function Scooter() {
    return <>
        <g className="om-road" stroke="currentColor" opacity=".45" strokeWidth="2">
            <path d="M-88 34h20m8 0h5m8 0h20m8 0h5m8 0h20m8 0h5m8 0h20m8 0h5m8 0h20"/>
        </g>
        <g stroke="currentColor" strokeWidth="5.5">
            <circle cx="-27" cy="19" r="10"/><circle cx="31" cy="19" r="10"/>
        </g>
        <g className="om-ride">
            <path fill="var(--om-green)" d="M-45 15Q-42-5-22-5H-7L0 9H11L19-13L27-7L18 18H-12Q-22 2-39 17Z"/>
            <path stroke="currentColor" strokeWidth="5" d="M30 16 19-16H10M-32-5H-8"/>
            <path fill="currentColor" d="M20-13Q16-21 28-21V-12Z"/>
            <rect x="-43" y="-32" width="24" height="23" rx="4" fill="currentColor"/>
            <path d="M-36-26l11 5-11 6 2-6Z" fill="var(--om-cut)"/>
            <path stroke="currentColor" strokeWidth="8" d="M-9-12 0-28 8-16H17M-9-12H1L5 5"/>
            <circle cx="4" cy="-37" r="8" fill="var(--om-green)"/>
            <path stroke="var(--om-cut)" strokeWidth="2" d="M6-38h7"/>
        </g>
    </>;
}

function Scene({ kind }) {
    if (kind === 'send') return <Flight/>;
    if (kind === 'sent') return <g transform="rotate(-29)"><Plane/></g>;
    if (kind === 'done') return <Check/>;
    if (kind === 'cook' || kind === 'serve') return <Meal serve={kind === 'serve'}/>;
    if (kind === 'ride') return <Scooter/>;
    if (kind === 'bag' || kind === 'pack') return <g className={kind === 'bag' ? 'om-bag' : 'om-pack'}>
        <path d="M-15-12V-21a15 15 0 0 1 30 0V-12" stroke="currentColor" strokeWidth="5"/>
        <path d="M-27-15H27L32 33Q32 36 28 36H-28Q-32 36-32 33Z" fill="currentColor"/>
        <path d="M-16-8a16 16 0 0 0 32 0" opacity=".18" stroke="var(--om-cut)" strokeWidth="3"/>
        {kind === 'bag' ? <g transform="translate(0 17) scale(.47)"><Check/></g> :
            <path d="M-10 11l22 8-22 9 4-9Z" fill="var(--om-cut)"/>}
    </g>;
    if (kind === 'queue') return <>
        <path stroke="currentColor" strokeWidth="5" d="M-57-27H57"/>
        {[-34,0,34].map(x=><g key={x} transform={'translate('+x+' 0)'}>
            <g className={x===0 ? 'om-swing' : ''}>
                <g transform="translate(0 3) scale(.55 .74)" opacity={x===0?1:.42}><Ticket/></g>
                <rect x="-6" y="-31" width="12" height="13" rx="3" fill="var(--om-green)"/>
            </g>
        </g>)}
    </>;
    return <>
        <g transform="rotate(-8)"><Ticket/></g>
        {kind === 'paid' ? <g className="om-stamp"><g transform="translate(21 16) scale(.68)"><Check/></g></g> :
            <g className="om-lens" stroke="var(--om-green)" strokeWidth="5">
                <path d="M29 15 43 29" strokeWidth="8"/>
                <circle cx="17" cy="3" r="17" fill="var(--om-cut)" fillOpacity=".8"/>
                <path d="M8 1q2-7 9-7" stroke="currentColor" strokeWidth="3"/>
            </g>}
    </>;
}

export function OrderArt({ kind, mini = false, landing }) {
    const landed = kind === 'done' && Array.isArray(landing) && landing.length === 6 && landing.every(Number.isFinite);
    const wide = kind === 'send';
    return <MotionFrame className={mini ? 'om-mini' : wide ? 'om-wide' : kind === 'done' ? (landed ? 'om-success om-landed' : 'om-success') : 'om-art'}>
        <svg viewBox={wide ? '-156 -64 312 128' : mini ? '-62 -55 124 110' : '-106 -60 212 120'}
            fill="none" strokeLinecap="round" strokeLinejoin="round" focusable="false">
            {landed && <g className="om-landing" style={{
                '--flight': 'matrix(' + [...landing.slice(0, 4), landing[4] - 156, landing[5] - 64].join(',') + ')',
            }}><Plane /></g>}
            <g key={kind} className="om-arrive">
                <Scene kind={kind}/>
                {!wide && !mini && <SeasonalOrderArt kind={kind}>
                    {kind !== 'done' && <g className="om-sparks" fill="var(--om-green)">
                        <path d="M-69-23q1 7 7 7-6 1-7 7-1-6-7-7 6 0 7-7M62-32q1 6 6 6-5 0-6 6-1-6-6-6 5 0 6-6"/>
                        <circle cx="72" cy="17" r="2"/><circle cx="-57" cy="25" r="1.7"/>
                    </g>}
                </SeasonalOrderArt>}
            </g>
        </svg>
    </MotionFrame>;
}

export function SendingOrder() {
    const [slow, setSlow] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setSlow(true), 7000);
        return () => clearTimeout(timer);
    }, []);
    return <section role="status" className="om-submit mx-auto flex max-w-md flex-col items-center py-8 text-center text-ui-text sm:py-14">
        <OrderArt kind="send"/>
        <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Sending your order</h1>
        {slow && <p className="mt-3 text-sm text-ui-muted">Still waiting for confirmation. Please keep this page open.</p>}
    </section>;
}

export function FloatingOrder({ orders, more }) {
    const order = featuredOrder(orders);
    const [kind, label] = phase(order);
    return <aside className="om-dock no-print" data-ready={order.state === 'READY'} aria-label="Active orders">
        <Link to={'/order/track/' + (order.public_id ?? order.id)} className="om-main">
            <OrderArt kind={kind} mini/>
            <span className="om-info" aria-live="polite" aria-atomic="true">
                <strong>{label}</strong>
                <span className="om-store">{order.code ?? order.id} · <StoreName truncate business={order.store_is_business}>{order.store_name}</StoreName></span>
            </span>
            {orders.length === 1 && <ArrowRight size={17}/>}
        </Link>
        {orders.length > 1 && <Link to="/orders" className="om-all" aria-label="View all active orders">
            {orders.length}{more ? '+' : ''} orders
        </Link>}
    </aside>;
}
