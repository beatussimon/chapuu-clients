import { RowsSkeleton } from '../components/LoadingSkeleton';
import {useState,useEffect} from 'react';
import api from '../api/client';
import './StoreTools.css';

import { storeOption } from '../components/SellerBadge';
import {errorText} from './storeToolsUtils';
export default function StoreTools({title,restaurant=false,storeId,children}) {
    const [stores,setStores]=useState(null);
    const [selected,choose]=useState(null);
    const [error,setError]=useState('');
    useEffect(()=>{
        api.get('/tv/stores/').then(({data})=>setStores(data.filter(s=>!restaurant || s.store_type==='RESTAURANT')))
            .catch(e=>setError(errorText(e)));
    },[restaurant]);
    const store=stores?.find(s=>s.id===Number(selected ?? storeId)) || stores?.[0];
    return <div className="store-tools">
        <header className="flex flex-wrap justify-between items-center gap-3">
            <h1 className="text-2xl font-bold">{title}</h1>
            {store && <select aria-label="Store" value={store.id} onChange={e=>choose(e.target.value)}>
                {stores.map(s=><option key={s.id} value={s.id}>{storeOption(s)}</option>)}
            </select>}
        </header>
        {store ? <div key={store.id}>{children(store.id)}</div> : error || stores ? <p>{error || 'No eligible stores.'}</p> : <RowsSkeleton label="Loading stores" rows={2} />}
    </div>;
}
