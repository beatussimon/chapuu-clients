import { Link } from 'react-router-dom';
import { sellerLink } from '../utils/sellerPages';
import { RowsSkeleton } from '../components/LoadingSkeleton';
import { StoreName } from '../components/SellerBadge';
import PaymentNumbers from './PaymentNumbers';
import {useState,useEffect,useCallback,useRef} from 'react';
import api from '../api/client';
import toast from 'react-hot-toast';
import StoreTools from './StoreTools';
import {amount,errorText} from './storeToolsUtils';

function Ticket({b,now}) {
    const [conflict,setConflict]=useState(false);
    const [image,setImage]=useState('');
    const [busy,setBusy]=useState(false);
    const [preview,setPreview]=useState(false);
    const base='/reservations/'+b.id+'/';
    useEffect(()=>{
        if(!preview)return;
        let url;
        const controller=new AbortController();
        api.get(base+'receipt/',{responseType:'blob',signal:controller.signal}).then(({data})=>{
            url=URL.createObjectURL(data);setImage(url);
        }).catch(()=>{if(!controller.signal.aborted) toast.error('Could not load receipt.');});
        return ()=>{controller.abort();if(url) URL.revokeObjectURL(url);};
    },[preview,base]);
    async function act(action,data={}){
        setBusy(true);
        try{
            await api.post(action==='close'?'/sessions/'+b.session_id+'/close/':base+action+'/',data);
            window.dispatchEvent(new Event('chapuu:reservations'));
        }catch(e){
            if(action==='check_in' && /occupied|unavailable/.test(errorText(e))) setConflict(true);
            toast.error(errorText(e));
        }
        finally{setBusy(false);}
    }
    const delta=Math.round((new Date(b.reservation_time)-now)/1000);
    return <article>
        <div>
            <small>#{b.id} · {b.status.replace('_',' ')} · {new Date(b.reservation_time).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Dar_es_Salaam'})} EAT</small>
            <h2>{b.customer_name} · Table {b.table_number}</h2>
            <p>{b.guest_count} guests · {b.duration_minutes} minutes</p>
        </div>
        {b.linked_order && <p>Meal {b.linked_order.code ?? b.linked_order.id} · {b.linked_order.state}</p>}
        {Number(b.deposit_amount)>0 && <p className={b.verified_at?"text-ui-success-text":"text-ui-warning-text"}>{amount(b.deposit_amount)} · {b.verified_at?'Verified':b.reference?'Check payment':'No receipt'} {b.reference}</p>}
        {b.reference && !preview && <button className="justify-self-start" onClick={()=>setPreview(true)}>View receipt</button>}
        {image && <a href={image} target="_blank" rel="noreferrer"><img className="w-full max-h-60 object-contain" src={image} alt="Open full receipt"/></a>}
        <div className="row">
            {b.status==='PENDING' && b.reference && <button className="primary" disabled={busy || !image} onClick={()=>confirm('Verified this transfer in your account?') && act('confirm',{reference:b.reference})}>Verify and confirm</button>}
            {b.status==='CONFIRMED' && (delta <= 900 ? <button disabled={busy} className="primary" onClick={()=>act('check_in')}>Seat guests</button> : <small>Seating opens 15 minutes before arrival</small>)}
            {conflict && !b.linked_order && <button disabled={busy} onClick={()=>act('check_in',{reassign:true})}>Seat at another available table</button>}
            {['PENDING','CONFIRMED'].includes(b.status) && <button disabled={busy} onClick={()=>confirm('Release this table? Record the deposit outcome under Decisions.') && act('cancel')}>Cancel</button>}
        </div>
        {b.status==='ACTIVE' && (b.verified_at ?
            <Link className="action" to={'/seller/pos?store='+b.store+'&booking='+b.id} {...sellerLink('/seller/pos')}>Settle in POS</Link> : <button disabled={busy} onClick={()=>act('close')}>Close walk-in</button>)}
        {b.receipt_order && <Link className="action" to={'/seller/print-receipt/'+(b.receipt_public_id ?? b.receipt_order)}>Print receipt</Link>}
        {b.outcome && <p>{b.outcome} · {b.bill_total ? 'Bill '+amount(b.bill_total) : b.outcome_note}</p>}
        {b.reference && !b.outcome && ['CANCELLED','NO_SHOW'].includes(b.status) &&
            <form onSubmit={e=>{e.preventDefault();if(confirm('Save this final offline decision?'))act('resolve',Object.fromEntries(new FormData(e.currentTarget)));}}>
                <label>Deposit outcome<select required name="outcome" defaultValue="">
                    <option value="">Choose outcome</option><option value="REFUNDED">Refund sent</option>
                    <option value="RETAINED">Deposit retained</option>{!b.verified_at && <option value="REJECTED">Payment not received</option>}
                </select></label>
                <label>Reason or refund reference for customer<input name="note" required maxLength={500}/></label>
                <button type="submit" disabled={busy}>Record decision</button>
            </form>}
    </article>;
}

function Seating({id}){
    const [now,setNow]=useState(Date.now);
    const [cfg,setCfg]=useState(null);
    const [rows,setRows]=useState([]);
    const [resultKey,setResultKey]=useState('');
    const [failed,setFailed]=useState(false);
    const [tab,setTab]=useState('Review');
    const [page,setPage]=useState(1);
    const key=tab+':'+page;
    const [next,setNext]=useState(false);
    const [busy,setBusy]=useState(false);
    const request=useRef(0);
    const policy='/reservations/policy/?store='+id;
    const load=useCallback(()=>api.get(policy).then(({data})=>setCfg(data)).catch(e=>toast.error(errorText(e))),[policy]);
    const refresh=useCallback(async()=>{
        const num=++request.current;
        try{
            const {data}=await api.get('/reservations/',{params:{store:id,group:tab,page}});
            if(num===request.current){setFailed(false);setResultKey(key);setNow(Date.now());setRows(data.results || data);setNext(!!data.next);}
        }catch(e){
            if(num!==request.current)return;
            if(page>1)setPage(1);
            else {setFailed(true);setResultKey(key);toast.error(errorText(e));}
        }
    },[id,tab,page,key]);
    useEffect(()=>{load();},[load]);
    useEffect(()=>{
        const initial=setTimeout(refresh,0);
        window.addEventListener('chapuu:reservations',refresh);
        const timer=setInterval(refresh,15000);
        return ()=>{window.removeEventListener('chapuu:reservations',refresh);clearTimeout(initial);clearInterval(timer);};
    },[refresh]);
    async function submit(e,kind){
        e.preventDefault();
        const form=e.currentTarget;
        const data=Object.fromEntries(new FormData(form));
        setBusy(true);
        try{
            if(kind==='policy')await api.put(policy,{...data,enabled:!!data.enabled});
            if(kind==='table'){await api.post('/tables/',{store:id,...data});form.reset();}
            if(kind==='walk'){await api.post('/reservations/walk_in/',{store:id,...data});setPage(1);setTab('Seated');}
            await load();window.dispatchEvent(new Event('chapuu:reservations'));toast.success('Saved');
        }catch(err){toast.error(errorText(err));}
        finally{setBusy(false);}
    }
    const tabs=['Review','Upcoming','Seated','Decisions','History'];
    function switchTab(t){
        setPage(1);
        if(tab!==t){setRows([]);setResultKey('');}
        setTab(t);
    }
    return <>
        <div className="seat-settings">
        {cfg && <details open={!cfg.tables || !cfg.policy}>
            <summary>Booking settings<small>{cfg.tables} {cfg.tables===1?'table':'tables'} · {cfg.policy?.enabled && cfg.payment_numbers?.length?amount(cfg.policy.deposit):'Online booking off'}</small></summary>
            <strong><StoreName business={cfg.is_business}>{cfg.name}</StoreName></strong>
            <div className="columns">
                <form onSubmit={e=>submit(e,'policy')}>
                    <label>Deposit per table (TSh)<input required type="number" min="0.01" step="0.01" name="deposit" defaultValue={cfg.policy?.deposit}/></label>
                    <PaymentNumbers seller numbers={cfg.payment_numbers}/>
                    <label><input type="checkbox" name="enabled" disabled={!cfg.payment_numbers?.length}
                        defaultChecked={!!cfg.payment_numbers?.length && (cfg.policy?.enabled ?? true)}/>Accept online reservations</label>
                    <button type="submit" disabled={busy}>Save booking settings</button>
                </form>
                <form onSubmit={e=>submit(e,'table')}>
                    <label>Table number<input name="number" required maxLength={10}/></label>
                    <label>Seats<input type="number" min="1" required name="capacity"/></label>
                    <button type="submit" disabled={busy}>Add table</button>
                </form>
            </div>
        </details>}
        <details><summary>Seat a walk-in</summary>
            <form className="!flex flex-wrap items-end" onSubmit={e=>submit(e,'walk')}>
                <label>Guests<input name="guest_count" type="number" min="1" required defaultValue="2"/></label>
                <label>Minutes<input name="duration_minutes" type="number" min="15" max="360" required defaultValue="60"/></label>
                <button type="submit" disabled={busy}>Seat now</button>
            </form>
        </details>
        </div>
        <section>
            <select className="sm:hidden w-full" aria-label="Reservation stage" value={tab} onChange={e=>switchTab(e.target.value)}>
                {tabs.map(t=><option key={t} value={t}>{t}</option>)}
            </select>
            <div className="hidden sm:flex flex-wrap gap-2">{tabs.map(t=>
                <button key={t} aria-pressed={tab===t} onClick={()=>switchTab(t)}>{t}</button>)}</div>
            {resultKey!==key ? <RowsSkeleton label="Loading reservations" cards rows={2} /> : <>
            <div className="columns tickets">{rows.map(b=><Ticket key={b.id} b={b} now={now}/>)}</div>
            {!rows.length && (failed ? <button onClick={refresh}>Retry reservations</button> : <p>No reservations in this view.</p>)}
            <div className="row">{page>1 && <button onClick={()=>setPage(page-1)}>Previous</button>}{next && <button onClick={()=>setPage(page+1)}>Next</button>}</div>
            </>}
        </section>
    </>;
}
export default function ReservationManager({storeId}){
    return <StoreTools restaurant storeId={storeId} title="Reservations and seating">{id=><Seating id={id}/>}</StoreTools>;
}
