import { useEffect, useId, useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import { prepareReceipt } from '../utils/receipt/browser.js';

export function useReceipt() {
    const [file, setFile] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const input = useRef(null);
    const generation = useRef(0);
    useEffect(() => () => { generation.current++; }, []);
    async function choose(source) {
        const ticket = ++generation.current;
        setFile(null);
        setError('');
        setBusy(Boolean(source));
        if (!source) return;
        try {
            const ready = await prepareReceipt(source);
            if (ticket === generation.current) setFile(ready);
        } catch (e) {
            if (ticket === generation.current) setError(e.message || 'Choose a clearer image.');
        } finally {
            if (ticket === generation.current) setBusy(false);
        }
    }
    return { file, busy, error, setError, input, choose };
}

// The original input deliberately has no name. Only the previewed file is sent.
export function ReceiptField({ receipt, disabled = false, label = 'Receipt image' }) {
    const { file, busy, error, input, choose } = receipt;
    const id = useId();
    const [preview, setPreview] = useState(null);
    const dialog = useRef(null);
    useEffect(() => {
        if (!file) { setPreview(null); return; }
        const url = URL.createObjectURL(file);
        setPreview({ url, file });
        return () => URL.revokeObjectURL(url);
    }, [file]);
    return <div className="min-w-0 text-sm">
        <div className="mb-1.5 flex justify-between gap-2">
            <label htmlFor={id} className="font-semibold">{label}</label>
            <span className="text-ui-muted">Required</span>
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-ui-inset px-3">
            <label className="flex min-h-12 flex-1 cursor-pointer items-center gap-2 font-medium focus-within:underline">
                <Upload size={18} aria-hidden="true" />
                <span aria-live="polite">{busy ? 'Preparing receipt…' : file ? 'Replace image' : 'Choose image'}</span>
                <input id={id} ref={input} type="file" disabled={disabled || busy}
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
                    className="sr-only" aria-invalid={!!error} aria-describedby={id + '-hint'}
                    onChange={e => {
                        const picked = e.target.files?.[0];
                        e.target.value = '';
                        if (picked) choose(picked);
                    }} />
            </label>
            {file && <button type="button" disabled={disabled} aria-label="Remove receipt"
                className="grid size-11 place-items-center" onClick={() => choose(null)}><X size={18}/></button>}
        </div>
        <p id={id + '-hint'} className="mt-1 text-xs text-ui-muted">
            {file ? 'Check the amount, date and reference before sending.' : 'Optimized on this device to 300 KB or less.'}
        </p>
        {error && <p role="alert" className="mt-1 text-ui-error-text">{error}</p>}
        {file && preview?.file === file && <>
            <button type="button" className="mt-2 flex min-h-12 items-center gap-3 font-semibold underline"
                onClick={() => dialog.current.showModal()}>
                <img className="h-14 w-12 rounded object-contain" src={preview.url} alt=""/>
                Preview receipt · {Math.ceil(file.size / 1000)} KB
            </button>
            <dialog ref={dialog} aria-label="Receipt preview" className="m-auto max-h-[90dvh] max-w-[96vw] overflow-auto rounded-xl bg-ui-panel p-3 text-ui-text backdrop:bg-black/60">
                <button type="button" className="sticky top-0 mb-2 min-h-11 rounded-full bg-ui-panel px-4 font-semibold"
                    onClick={() => dialog.current.close()}>Close preview</button>
                <img className="max-w-none" src={preview.url} alt="Full-size receipt for review" />
            </dialog>
        </>}
    </div>;
}
