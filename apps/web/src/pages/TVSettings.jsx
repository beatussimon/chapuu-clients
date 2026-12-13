import { RowsSkeleton } from '../components/LoadingSkeleton';
import {useState,useEffect} from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StoreTools from './StoreTools';
import {errorText} from './storeToolsUtils';

const options = [
    ['menu','Digital menu','Show products, prices and slides.'],
    ['hybrid','Menu and orders','Make room for orders as they arrive.'],
    ['orders','Order board','Show the queue and ready numbers.'],
];

function Screen({id}) {
    const url='/tv/'+id+'/';
    const [data,setData]=useState(null);
    const [prefs,setPrefs]=useState(null);
    const [override,setOverride]=useState('');
    const [busy,setBusy]=useState(false);
    const [error,setError]=useState('');
    const link=window.location.origin+'/tv/'+(data?.public_id ?? id)+(override?'?mode='+override:'');
    useEffect(()=>{
        api.get(url).then(({data})=>{setData(data); setPrefs(data.settings);}).catch(e=>setError(errorText(e)));
    },[url]);
    if(!prefs) return error ? <p role="alert">{error}</p> : <RowsSkeleton label="Loading display" />;
    function change(fields){setPrefs({...prefs,...fields});}
    async function run(action){
        setBusy(true);
        try {await action(); setData((await api.get(url)).data); toast.success('Display updated');}
        catch(e){toast.error(errorText(e));}
        finally{setBusy(false);}
    }
    return <>
        <form onSubmit={e=>{e.preventDefault();run(()=>api.put(url,prefs));}}>
            <h2>Default display</h2>
            <div className="columns">{options.map(([mode,title,desc])=>
                <button key={mode} type="button" aria-pressed={prefs.mode===mode} className="flex-col !rounded-2xl !items-start text-left !p-5" onClick={()=>change({mode})}>
                    {title}<span className="font-normal opacity-80">{desc}</span>
                </button>)}</div>
            <div className="row">
                <label>Slide seconds<input type="number" min="5" max="120" required value={prefs.seconds} onChange={e=>change({seconds:e.target.value})}/></label>
                <label><input type="checkbox" checked={prefs.sound} onChange={e=>change({sound:e.target.checked})}/>Ready chime</label>
                <label><input type="checkbox" checked={prefs.show_ads} onChange={e=>change({show_ads:e.target.checked})}/>Include promotions</label>
            </div>
            <details><summary>Featured products · {prefs.featured.length || 'All'}</summary>
                <small>Choose up to 100 items for slides. The price list shows all available products.</small>
                <div className="columns max-h-72 overflow-auto">{data.menu.map(p=><label key={p.id}>
                    <input type="checkbox" checked={prefs.featured.includes(p.id)} onChange={e=>change({featured:e.target.checked?[...prefs.featured,p.id]:prefs.featured.filter(x=>x!==p.id)})}/>{p.name}
                </label>)}</div>
                <button type="button" onClick={()=>change({featured:[]})}>Reset selection</button>
            </details>
            <button type="submit" className="primary" disabled={busy}>Save settings</button>
        </form>
        <section><h2>Open a TV</h2>
            <div className="row"><select aria-label="Screen override" value={override} onChange={e=>setOverride(e.target.value)}>
                <option value="">Follow store settings</option>
                {options.map(([key,title])=><option key={key} value={key}>{title}</option>)}
            </select>
            <a className="action" href={link} target="_blank" rel="noreferrer">Open display</a>
            <button onClick={async()=>{try{await navigator.clipboard.writeText(link);toast.success('Link copied');}catch{window.prompt('Copy this link',link);}}}>Copy link</button></div>
            <small>Choose fullscreen on the TV to enable sound. A fixed mode applies only to this link.</small>
        </section>
        <details><summary>Promotions · {data.ads.length}</summary>
            {data.ads.map(a=><div key={a.id} className="row">{a.title} {a.global?' · Chapuu':<button disabled={busy} onClick={()=>confirm('Remove this promotion?') && run(()=>api.delete('/ads/'+a.id+'/?store='+id))}>Remove</button>}</div>)}
            <form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const body=new FormData(form);body.set('store',id);run(async()=>{await api.post('/ads/',body,{headers:{'Content-Type':'multipart/form-data'}});form.reset();});}}>
                <label>Promotion title<input name="title" required/></label>
                <label>Image or video · up to 50 MB<input type="file" name="media" required accept=".jpg,.jpeg,.webp,.png,.mp4,.webm"/></label>
                <button type="submit" disabled={busy}>Upload promotion</button>
            </form>
        </details>
    </>;
}

export default function TVSettings({storeId}) {
    return <StoreTools title="TV settings" storeId={storeId}>{id=><Screen id={id}/>}</StoreTools>;
}
