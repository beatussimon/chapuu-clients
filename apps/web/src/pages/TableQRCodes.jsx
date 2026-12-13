import './SellerTools.css';
import { useState, useEffect, useRef } from 'react';
import apiClient from '../api/client';
import { QRCodeSVG } from 'qrcode.react';
import { Printer, Download } from 'lucide-react';
import toast from 'react-hot-toast';

async function downloadQR(svg, filename) {
    try {
        // Use whole pixels per module, including the four-module white margin.
        const code = svg.cloneNode(true);
        const size = svg.viewBox.baseVal.width * 16;
        code.setAttribute('width', size);
        code.setAttribute('height', size);
        const image = new Image();
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(code));
        const logo = new Image();
        logo.src = '/logo.png';
        await Promise.all([image.decode(), logo.decode()]);

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size + Math.round(size * 0.1);
        const ctx = canvas.getContext('2d');
        const text = 'Powered by Chapuu';
        const mark = Math.round(size * 0.061);
        const gap = Math.round(size * 0.015);
        ctx.font = `600 ${Math.round(size * 0.043)}px Arial, sans-serif`;
        const left = Math.round((size - mark - gap - ctx.measureText(text).width) / 2);
        const center = size + Math.round(mark / 2);

        // Tint the transparent Chapuu mark for white paper, then lay in the paper and code.
        ctx.drawImage(logo, left, size, mark, mark);
        ctx.globalCompositeOperation = 'source-in';
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, 0, size, canvas.height);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, size, canvas.height);
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(image, 0, 0);
        ctx.fillStyle = '#111827';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, left + mark + gap, center);

        const link = document.createElement('a');
        link.download = filename + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    } catch {
        toast.error('Unable to download the QR code. Please try again.');
    }
}

function QRCard({ id, label, value, filename, storeName, seats }) {
    const svg = useRef(null);
    return (
        <article className="seller-tool-panel seller-tool-qr-ticket rounded-2xl">
            <div className="seller-tool-qr-paper">
                <QRCodeSVG ref={svg} id={id} title={label} value={value} size={184} marginSize={4} level="M" fgColor="#0f172a" />
                <span className="hidden print:flex items-center justify-center gap-1 pb-2 text-xs font-semibold text-black">
                    <img src="/logo.png" alt="" width="16" height="16" className="brightness-0" /> Powered by Chapuu
                </span>
            </div>
            <div className="min-w-0">
                <p className="hidden print:block text-sm">{storeName}</p>
                <h3 className="text-base font-bold sm:text-lg">{label}</h3>
                {seats != null && <p className="text-sm text-ui-muted print:hidden">{seats} {seats === 1 ? 'seat' : 'seats'}</p>}
            </div>
            <button type="button" aria-label={`Download ${label} PNG`} onClick={() => downloadQR(svg.current, filename)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ui-inset px-3 text-sm font-semibold hover:bg-ui-border sm:px-4 print:hidden">
                <Download size={16} aria-hidden="true" /> <span>Download<span className="max-[23rem]:hidden"> PNG</span></span>
            </button>
        </article>
    );
}

export default function TableQRCodes() {
    const [tables, setTables] = useState([]);
    const [loading, setLoading] = useState(true);
    const storeAppUrl = window.location.origin;

    const [storeId, setStoreId] = useState(null);
    const [storeInfo, setStoreInfo] = useState(null);
    const storeName = storeInfo?.name || '';

    const [newTableNum, setNewTableNum] = useState('');
    const [newTableCap, setNewTableCap] = useState(2);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        apiClient.get('/stores/my_store/')
            .then(res => {
                const store = res.data;
                if (store && store.id) {
                    const sid = store.id;
                    setStoreId(sid);
                    setStoreInfo(store);
                    return apiClient.get(`/stores/${sid}/tables/`);
                } else {
                    setLoading(false);
                    return Promise.reject("No store found.");
                }
            })
            .then(res => {
                if (res) {
                    setTables(Array.isArray(res.data) ? res.data : []);
                    setLoading(false);
                }
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, []);

    const handleAddTable = (e) => {
        e.preventDefault();
        if (!storeId || !newTableNum) return;
        setSubmitting(true);
        apiClient.post(`/stores/${storeId}/tables/`, { number: newTableNum, capacity: newTableCap })
            .then(res => {
                toast.success(`Table ${newTableNum} added!`);
                setTables([...tables, res.data]);
                setNewTableNum('');
                setNewTableCap(2);
                setSubmitting(false);
            })
            .catch(() => {
                toast.error("Failed to add table");
                setSubmitting(false);
            });
    };

    const scanUrl = `${storeAppUrl}/scan?store=${storeInfo?.public_id ?? storeId}`;
    const storeQRTypes = [
        { key: 'menu', label: 'Menu QR', url: scanUrl },
        { key: 'review', label: 'Review QR', url: scanUrl + '&action=review' },
        { key: 'reserve', label: 'Reservation QR', url: scanUrl + '&action=reserve' },
    ];

    if (loading) return <div className="p-8 text-ui-muted animate-pulse" role="status">Loading tables...</div>;
    if (!storeId) return <p role="alert">Unable to load this store. Refresh to try again.</p>;

    return (
        <div className="seller-tool seller-tool-qr w-full max-w-6xl mx-auto space-y-6 sm:space-y-8">
            <header className="flex items-center justify-between gap-2 print:hidden webview-hide-header">
                <h1>QR Code Hub</h1>
                <button type="button" onClick={() => window.print()}
                    className="seller-tool-primary flex shrink-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold sm:px-5">
                    <Printer size={17} aria-hidden="true" /> Print All
                </button>
            </header>

            <section aria-label="Store QR codes" className="seller-qr-grid">
                {storeQRTypes.map(qr => (
                    <QRCard key={qr.key} id={`store-qr-${qr.key}`} storeName={storeName}
                        label={qr.label} value={qr.url} filename={`${storeName}-${qr.key}-qr`} />
                ))}
            </section>

            <section aria-label="Table QR codes">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
                    <h2 className="text-lg font-bold sm:text-xl">Table QR Codes</h2>
                    <form onSubmit={handleAddTable} className="seller-tool-qr-form grid w-full gap-2 md:w-[26rem]">
                        <input type="text" aria-label="Table number" placeholder="Table" required
                            value={newTableNum} onChange={e => setNewTableNum(e.target.value)}
                            className="w-full rounded-full bg-ui-panel px-3 text-sm" />
                        <label className="flex min-w-0 items-center gap-1 rounded-full bg-ui-panel pl-3 text-sm text-ui-muted">
                            <span className="shrink-0">Seats</span>
                            <input type="number" min="1" value={newTableCap} onChange={e => setNewTableCap(e.target.value)}
                                aria-label="Seat capacity" className="w-0 min-w-0 flex-1 bg-transparent px-1 text-ui-text" />
                        </label>
                        <button type="submit" disabled={submitting} className="rounded-full bg-ui-inset px-4 text-sm font-semibold">
                            {submitting ? 'Adding…' : '+ Add'}
                        </button>
                    </form>
                </div>
                {tables.length > 0 ? (
                    <div className="seller-qr-grid">
                        {tables.map(table => (
                            <QRCard key={table.id} id={`table-qr-${table.id}`} storeName={storeName} seats={table.capacity}
                                label={`Table ${table.number}`} value={`${scanUrl}&table=${table.public_id ?? table.id}`}
                                filename={`table-${table.number}-qr`} />
                        ))}
                    </div>
                ) : <p className="text-sm text-ui-muted print:hidden">No tables yet.</p>}
            </section>
        </div>
    );
}
