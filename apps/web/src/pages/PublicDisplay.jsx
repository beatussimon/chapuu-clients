import { disposeSocket } from '../utils/liveSocket';
import { validReference } from '../utils/publicLinks';
import { StoreName } from '../components/SellerBadge';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { ChefHat, CircleCheck, Clock3, Maximize } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import { BACKEND_URL } from '../api/client';
import { resolveMediaUrl } from '../utils/imageUtils';
import { formatPriceStatic as money } from '../utils/useCurrency';
import { activeOrders, allPages, menuItems, pageOf, slidesFor } from './tvBoard.mjs';
import './PublicDisplay.css';

const api = axios.create({ baseURL: BACKEND_URL + '/api/', timeout: 12000 });
const clock = new Intl.DateTimeFormat('en-GB', { hour:'2-digit', minute:'2-digit', timeZone:'Africa/Dar_es_Salaam' });
const defaults = { mode:'hybrid', seconds:10, sound:true, featured:[], show_ads:true };

function useDisplay(id, override) {
    const audio = useRef(null);
    const [catalog, setCatalog] = useState(null);
    const [orders, setOrders] = useState([]);
    const [connected, setConnected] = useState(false);
    const [health, setHealth] = useState('Connecting');
    const [missing, setMissing] = useState(false);
    const settings = catalog?.settings || defaults;
    const mode = ['hybrid','menu','orders'].includes(override) ? override : settings.mode;
    const sound = useRef(false);
    useEffect(() => { sound.current = settings.sound && mode !== 'menu' && !!catalog; }, [settings, mode, catalog]);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        const request = path => api.get(path, { signal });
        let socket, retry, debounce, ready, stale, updating = false, dirty = false, loading = false, again = false;
        const chime = new Audio('/media/sounds/chapuunotification.mp3');
        chime.volume = 0.45;
        audio.current = chime;
        async function queue() {
            if (loading) { again = true; return; }
            loading = true;
            try {
                const {data} = await request('tv/orders/' + (id ? '?store=' + id : ''));
                if (signal.aborted) return;
                const rows = activeOrders(data);
                const next = new Set(rows.filter(o => o.state === 'READY').map(o => o.id));
                if (ready && sound.current && [...next].some(key => !ready.has(key))) {
                    chime.currentTime = 0;
                    chime.play().catch(() => {});
                }
                ready = next;
                clearTimeout(stale);
                stale = null;
                setOrders(rows);
                setHealth('');
            } catch {
                if (signal.aborted) return;
                setHealth('Reconnecting');
                stale ??= setTimeout(() => setOrders([]), 30000);
            } finally {
                loading = false;
                if (again && !signal.aborted) { again = false; schedule(); }
            }
        }
        function schedule() {
            clearTimeout(debounce);
            debounce = setTimeout(queue, 120);
        }
        async function refresh() {
            if (updating) { dirty = true; return; }
            updating = true;
            try {
                const data = id ? (await request('tv/' + id + '/')).data : {
                    name:'All stores', settings:defaults, menu:await allPages(request,'products/'), ads:await allPages(request,'ads/')
                };
                if (signal.aborted) return;
                setCatalog(data);
                setMissing(false);
            } catch (error) {
                if (!signal.aborted && error.response?.status === 404) {
                    setMissing(true);
                    setCatalog(null);
                }
            } finally {
                updating = false;
                if (dirty && !signal.aborted) { dirty = false; refresh(); }
            }
        }
        function reconnect() { refresh(); schedule(); }
        function connect() {
            if (signal.aborted) return;
            const url = new URL('/ws/orders/' + (id ? id + '/' : ''), BACKEND_URL);
            url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
            socket = new WebSocket(url);
            socket.onopen = () => { setConnected(true); reconnect(); };
            socket.onmessage = event => {
                if (JSON.parse(event.data).type === 'tv_refresh') refresh();
                else schedule();
            };
            socket.onclose = () => {
                if (signal.aborted) return;
                setConnected(false);
                retry = setTimeout(connect, 5000);
            };
        }
        refresh();
        queue();
        retry = setTimeout(connect, 0);
        const poll = setInterval(() => { if (!loading) queue(); }, 15000);
        const menuTimer = setInterval(refresh, 60000);
        window.addEventListener('online', reconnect);
        window.addEventListener('chapuu:availability', reconnect);
        return () => {
            controller.abort();
            clearInterval(poll);
            clearInterval(menuTimer);
            clearTimeout(retry);
            clearTimeout(stale);
            clearTimeout(debounce);
            disposeSocket(socket);
            chime.pause();
            window.removeEventListener('online', reconnect);
            window.removeEventListener('chapuu:availability', reconnect);
        };
    }, [id, audio]);
    function enableSound() {
        if (audio.current && settings.sound && mode !== 'menu') {
            const player = audio.current;
            player.muted = true;
            player.play().then(() => { player.pause(); player.currentTime = 0; }).catch(() => {}).finally(() => {player.muted = false;});
        }
    }
    return { enableSound, catalog, settings, mode, orders, missing, status:health || (connected ? 'Live' : 'Auto refresh') };
}

function Media({ src, className, fallback = null }) {
    const [bad, setBad] = useState(false);
    if (!src || bad) return fallback;
    const props = { className, src:resolveMediaUrl(src), onError:() => setBad(true) };
    return /\.(mp4|webm)(\?|$)/i.test(src) ? <video {...props} muted playsInline loop autoPlay/> : <img {...props} alt=""/>;
}

function Feature({ slide, name }) {
    const { item, ad } = slide || {};
    const media = item?.photo || ad?.media;
    return <section className="tv-feature" aria-label="Featured items">
        <Media key={media} src={media} className="tv-cover" fallback={<BrandMark light className="tv-watermark"/>}/>
        <div className="tv-caption">
            <p>{item?.group || (ad ? 'Featured' : 'Welcome to')}</p>
            <h2>{item?.name || ad?.title || name}</h2>
            {item && <strong>{money(item.price)}</strong>}
        </div>
    </section>;
}

function Menu({ rows, limit }) {
    return <section className="tv-menu" aria-label="Products">
        {rows.length ? <ul style={{'--rows':limit}}>{rows.map(item => <li key={item.id}>
            <Media key={item.photo} src={item.photo} className="tv-thumb"/>
            <span>{item.name}</span><b>{money(item.price)}</b>
        </li>)}</ul> : <p className="tv-empty">Ask at the counter for available items.</p>}
    </section>;
}

const stages = [['QUEUED','In queue',Clock3],['PREPARING','Preparing',ChefHat],['READY','Ready',CircleCheck]];
function OrderCode({ order }) {
    const code = String(order.code ?? order.id);
    const lastDash = code.lastIndexOf('-');
    if (lastDash < 0) return <b>{code}</b>;
    return <b className="tv-order-code"><span className="tv-order-day">{code.slice(0, lastDash + 1)}</span>{code.slice(lastDash + 1)}</b>;
}

function Queue({ orders, tick, status, limit }) {
    return <div className="tv-queue">{stages.map((stage) => {
        const [state,label,Icon] = stage;
        const list = orders.filter(order => order.state === state);
        const {rows,pages,index} = pageOf(list,limit,tick);
        return <section key={state} className={'tv-stage tv-' + state}>
            <h2><Icon aria-hidden="true"/>{label}<small>{pages > 1 ? (index + 1) + '/' + pages : list.length}</small></h2>
            {rows.length ? <ul style={{'--rows':limit}}>{rows.map(order => <li key={order.id}>
                <OrderCode order={order} /><span>{order.table_number ? 'Table ' + order.table_number : order.fulfillment_mode === 'DELIVERY' ? 'Delivery' : ''}</span>
            </li>)}</ul> : <p className="tv-empty">{status === 'Reconnecting' ? 'Checking orders…' : state === 'READY' ? 'Watch for your number' : 'No orders yet'}</p>}
        </section>;
    })}</div>;
}

function Board({ id, override }) {
    const {enableSound, catalog, settings, mode, orders, missing, status} = useDisplay(id, override);
    const [seconds,setSeconds] = useState(0);
    const [portrait,setPortrait] = useState(() => innerWidth < innerHeight);
    useEffect(() => {
        const timer = setInterval(() => setSeconds(n => n + 1),1000);
        const resize = () => setPortrait(innerWidth < innerHeight);
        window.addEventListener('resize',resize);
        return () => {clearInterval(timer);window.removeEventListener('resize',resize);};
    },[]);
    const menu = useMemo(() => menuItems(catalog?.menu || [],id),[catalog,id]);
    const slides = useMemo(() => slidesFor(settings.featured.length ? menu.filter(p => settings.featured.includes(p.id)) : menu,
        settings.show_ads ? catalog?.ads || [] : []),[menu,settings,catalog]);
    const name = catalog?.name ? <StoreName business={catalog.is_business}>{catalog.name}</StoreName> : (id ? 'Order display' : 'All stores');
    const busy = mode === 'hybrid' && (orders.length > 0 || status === 'Reconnecting');
    const tick = Math.floor(seconds/settings.seconds);
    const rotation = busy ? Math.floor(tick/2) : tick;
    const photo = <Feature slide={slides[rotation % Math.max(1,slides.length)]} name={name}/>;
    const showMenu = mode !== 'orders' && (!busy || tick % 2 === 1);
    const limit = busy ? 5 : 6;
    const { rows, pages, index } = pageOf(menu, limit, rotation);
    function fullscreen() {
        enableSound();
        document.documentElement.requestFullscreen?.().catch(() => {});
    }
    return <div className={'tv-board tv-mode-' + (busy ? 'hybrid' : mode === 'orders' ? 'orders' : 'menu')}>
        <header>
            <div className="tv-brand">
                <BrandMark light className="tv-mark"/>CHAPUU
            </div>
            <h1 className="tv-store">{name}</h1>
            <div className="tv-time">
                <div className="tv-clock">
                    <button type="button" className="tv-fullscreen" aria-label="Enter fullscreen" title="Enter fullscreen" onClick={fullscreen}>
                        <Maximize aria-hidden="true"/>
                    </button>
                    {showMenu && pages > 1 && <span className="tv-page">Page {index + 1}/{pages}</span>}
                    <time>{clock.format(new Date())}</time>
                </div>
                {mode !== 'menu' && <span data-live={status === 'Live'}>{status}</span>}
            </div>
        </header>
        {!catalog ? <div className="tv-unavailable">{missing ? 'This store is currently unavailable' : 'Connecting to the store…'}</div> :
            <div className="tv-body">
                {(busy || mode === 'orders') && <Queue orders={orders} status={status} tick={Math.floor(seconds/7)} limit={portrait ? (busy ? 4 : 7) : 6}/>}
                {mode !== 'orders' && (!busy || tick%2 === 0) && photo}
                {showMenu && <Menu rows={rows} limit={limit} />}
            </div>}
    </div>;
}

export default function PublicDisplay() {
    const {storeId} = useParams();
    const [params] = useSearchParams();
    if (storeId && !validReference(storeId)) return <p>Invalid store</p>;
    return <Board id={storeId} key={storeId || 'global'} override={params.get('mode')}/>;
}
