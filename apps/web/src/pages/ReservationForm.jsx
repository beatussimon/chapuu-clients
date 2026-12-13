import { storePath, validReference } from '../utils/publicLinks';
import { StoreName } from '../components/SellerBadge';
import { ReceiptField, useReceipt } from '../components/ReceiptField';
import './StoreTools.css';
import PaymentNumbers from './PaymentNumbers';
import {useState,useEffect} from 'react';
import {Link,Navigate,useNavigate,useSearchParams} from 'react-router-dom';
import api from '../api/client';
import {amount,errorText} from './storeToolsUtils';
import toast from 'react-hot-toast';

const orders='/orders?tab=reservations';
const eat=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Africa/Dar_es_Salaam',dateStyle:'medium',timeStyle:'short'})+' EAT';

function Booking({id,resId,move}) {
    const navigate=useNavigate();
    const [config,setConfig]=useState(null);
    const [booking,setBooking]=useState(null);
    const receipt=useReceipt();
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    const [now,setNow]=useState(Date.now);
    useEffect(()=>{
        if(resId) api.get('/reservations/'+resId+'/').then(({data})=>{
            if(data.store!==Number(id) && data.store_public_id!==id) return setError('Wrong restaurant.');
            setBooking(data);
        }).catch(e=>setError(errorText(e)));
        else api.get('/reservations/policy/?store='+id).then(({data})=>setConfig(data)).catch(e=>setError(errorText(e)));
        const timer=setInterval(()=>setNow(Date.now()),1000);
        return ()=>clearInterval(timer);
    },[id,resId]);
    async function send(event){
        event.preventDefault();
        if (busy || receipt.busy) return;
        const body=new FormData(event.currentTarget);
        setBusy(true);
        try {
            if(booking && !move){
                if(!receipt.file) return receipt.setError('Attach a clear receipt before submitting.');
                body.set('receipt',receipt.file);
                await api.post('/reservations/'+resId+'/pay/',body,{headers:{'Content-Type':'multipart/form-data'}});
                toast.success('Receipt sent for review. Wait for confirmation before visiting.');
                navigate(orders,{replace:true});
            }else{
                const reservation_time=new Date(body.get('arrival')+':00+03:00').toISOString();
                if(move){
                    await api.post('/reservations/'+resId+'/reschedule/',{reservation_time});
                    navigate(orders,{replace:true});
                }else{
                    const {data}=await api.post('/reservations/',{store:config.id,reservation_time,guest_count:body.get('guests'),duration_minutes:body.get('duration'),deposit_amount:config.policy.deposit});
                    navigate('/reserve?store='+id+'&booking='+(data.public_id ?? data.id),{replace:true});
                }
            }
        }catch(e){toast.error(errorText(e));}
        finally{setBusy(false);}
    }
    const remaining=booking?.hold_until ? Math.ceil((Date.parse(booking.hold_until)-now)/1000) : 0;
    const unavailable=config && (!config.policy?.enabled || !config.tables || !config.payment_numbers?.length);
    return <div className="store-tools booking-form !max-w-xl">
        <Link to={storePath({handle:booking?.store_handle ?? config?.handle, id})} className="text-sm">← Back to restaurant</Link>
        <h1 className="mt-5 text-2xl font-bold tracking-tight"><StoreName business={booking?.store_is_business ?? config?.is_business}>{booking?.store_name || config?.name}</StoreName></h1>
        {error || (unavailable ? <p className="my-5">This restaurant is not accepting online reservations.</p> :
        !booking && !config ? 'Loading…' :
        booking && !move ? <section>
            <h2>Table {booking.table_number} · {booking.guest_count} guests</h2>
            <p>{eat(booking.reservation_time)} · {booking.duration_minutes} min</p>
            {booking.status!=='PENDING' || booking.reference || remaining<=0 ?
                <p>{booking.reference ? 'Payment proof already submitted.' : 'This hold is no longer available. If you paid, contact the restaurant.'}</p> :
                <form onSubmit={send}>
                    <h2>Deposit · {amount(booking.deposit_amount)}</h2>
                    <p>Submit your receipt within {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}. The restaurant must verify your transfer before the booking is confirmed.</p>
                    <PaymentNumbers numbers={booking.payment_numbers}/>
                    <label>Transaction reference<input name="reference" required minLength={3} maxLength={120}/></label>
                    <ReceiptField receipt={receipt} disabled={busy} />
                    <button type="submit" disabled={busy || receipt.busy}>Submit for verification</button>
                </form>}
        </section> : <form onSubmit={send}>
            <h2>{move?'Move your reservation':'Reserve a table'}</h2>
            <p>{move? 'Current arrival · '+eat(booking.reservation_time) : 'Open '+config.hours}</p>
            <label>Arrival (East Africa time)<input type="datetime-local" name="arrival" required min={new Date(now+(move?120:15)*60000+10800000).toISOString().slice(0,16)}/></label>
            {!move && <>
                <div className="grid grid-cols-2 gap-4">
                    <label>Guests<input type="number" min="1" max="500" defaultValue="2" name="guests" required/></label>
                    <label>Duration<select name="duration" defaultValue="60">{[30,60,90,120,180].map(m=><option value={m} key={m}>{m} minutes</option>)}</select></label>
                </div>
                <h2>Table deposit · {amount(config.policy.deposit)}</h2>
                <p>Pay within 15 minutes to hold your table. Once the restaurant verifies your receipt, you can pre-order food. Your deposit comes off the final bill.</p>
                <small>Change or cancel at least two hours before arrival. The restaurant decides refunds for cancellations and missed visits.</small>
            </>}
            <button type="submit" disabled={busy}>{move?'Save new time':'Hold table and continue'}</button>
        </form>)}
        <Link className="block my-5 text-center" to={orders}>My reservations</Link>
    </div>;
}

export default function ReservationForm(){
    const [params]=useSearchParams();
    const id=params.get('store');
    const resId=params.get('move') || params.get('booking');
    if(!validReference(id) || (resId && !validReference(resId))) return <Navigate replace to="/?view=restaurants"/>;
    return <Booking key={params.toString()} id={id} resId={resId} move={params.has('move')}/>;
}
