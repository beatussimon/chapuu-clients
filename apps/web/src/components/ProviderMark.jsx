import { useState } from 'react';
import { resolveMediaUrl } from '../utils/imageUtils';

export default function ProviderMark({name,logo}) {
    const [failed,setFailed]=useState('');
    const url=resolveMediaUrl(logo);
    return <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-ui-inset font-semibold text-ui-muted">
        {url && url!==failed ? <img className="size-full object-contain" src={url} alt="" onError={()=>setFailed(url)}/> :
            name?.trim().slice(0,1).toUpperCase()}
    </span>;
}
