import { StoreName } from '../components/SellerBadge';
import './SellerTools.css';
import { useState, useEffect } from 'react';
import apiClient from '../api/client';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode, Printer, Download, Store, Star, Calendar, Utensils } from 'lucide-react';
import toast from 'react-hot-toast';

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

    const printQRs = () => window.print();

    const downloadQR = (elementId, filename) => {
        const svg = document.getElementById(elementId);
        if (!svg) return;
        const svgData = new XMLSerializer().serializeToString(svg);
        const canvas = document.createElement('canvas');
        canvas.width = 400;
        canvas.height = 400;
        const ctx = canvas.getContext('2d');
        const img = new Image();
        img.onload = () => {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 400, 400);
            ctx.drawImage(img, 20, 20, 360, 360);
            const a = document.createElement('a');
            a.download = `${filename}.png`;
            a.href = canvas.toDataURL('image/png');
            a.click();
            toast.success('QR downloaded!');
        };
        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
    };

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

    // Store-level QR definitions
    const storeQRTypes = storeId ? [
        {
            key: 'menu',
            label: 'Menu QR',
            desc: 'Direct link to your menu — perfect for flyers, social media, and receipts',
            url: `${storeAppUrl}/scan?store=${storeInfo?.public_id ?? storeId}`,
            icon: <Utensils size={20} />,
        },
        {
            key: 'review',
            label: 'Review QR',
            desc: 'Customers scan to leave a review — place on receipts or checkout counter',
            url: `${storeAppUrl}/scan?store=${storeInfo?.public_id ?? storeId}&action=review`,
            icon: <Star size={20} />,
        },
        {
            key: 'reserve',
            label: 'Reservation QR',
            desc: 'Customers scan to make a reservation — post on your door or website',
            url: `${storeAppUrl}/scan?store=${storeInfo?.public_id ?? storeId}&action=reserve`,
            icon: <Calendar size={20} />,
        },
    ] : [];

    if (loading) return <div className="p-8 text-ui-muted animate-pulse" role="status">Loading tables...</div>;

    return (
        <div className="seller-tool seller-tool-qr w-full max-w-6xl mx-auto space-y-8">

            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-8 print:hidden webview-hide-header">
                <div className="flex items-center gap-4">
                    <div className="bg-ui-inset p-3 rounded-xl border border-ui-border">
                        <QrCode className="text-ui-muted" size={32} />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-ui-text">QR Code Hub</h1>
                        <p className="text-ui-muted">Generate QR codes for tables, menus, reviews, and reservations</p>
                    </div>
                </div>
                <button
                    onClick={printQRs}
                    className="flex items-center justify-center gap-2 seller-tool-primary font-bold px-6 py-3 rounded-xl transition-all print:hidden w-full sm:w-auto"
                >
                    <Printer size={20} /> Print All
                </button>
            </div>

            {/* Store-Level QR Codes */}
            {storeQRTypes.length > 0 && (
                <div className="print:page-break-after">
                    <h3 className="text-xl font-bold text-ui-text print:text-black mb-4 flex flex-wrap items-center gap-2 print:hidden">
                        <Store size={20} className="text-ui-muted" /> Store QR Codes
                        <span className="text-sm font-normal text-ui-muted">— use these on flyers, social media, and marketing materials</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 print:gap-12 print:grid-cols-3">
                        {storeQRTypes.map(qr => (
                            <div key={qr.key} className="rounded-2xl p-4 md:p-6 flex flex-col items-center text-center seller-tool-panel print:border-slate-300 print:text-black seller-tool-qr-ticket break-inside-avoid">
                                <h3 className="text-xl font-black text-ui-text print:text-black mb-1"><StoreName business={storeInfo?.is_business}>{storeName.toUpperCase()}</StoreName></h3>
                                <div className="bg-ui-inset text-ui-text px-3 py-1 rounded-lg text-xs font-bold mb-4 flex items-center gap-1 print:bg-slate-100 print:text-black">
                                    {qr.icon} {qr.label}
                                </div>
                                <div className="seller-tool-qr-paper p-3 rounded-xl mb-4 border-2 border-ui-border print:border-slate-200">
                                    <QRCodeSVG
                                        id={`store-qr-${qr.key}`}
                                        value={qr.url}
                                        size={140}
                                        bgColor="#ffffff"
                                        fgColor="#0f172a"
                                        level="M"
                                    />
                                </div>
                                <p className="text-sm text-ui-muted print:text-slate-600 mb-3 max-w-prose leading-relaxed">{qr.desc}</p>
                                <p className="text-xs font-black text-ui-muted font-mono tracking-widest uppercase mt-auto">Powered by Chapuu</p>
                                <button
                                    onClick={() => downloadQR(`store-qr-${qr.key}`, `${storeName}-${qr.key}-qr`)}
                                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors text-ui-text bg-ui-inset hover:bg-ui-border print:hidden"
                                >
                                    <Download size={14} /> Download PNG
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Table Management + Add Table */}
            <div className="print:hidden">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                    <h3 className="text-xl font-bold text-ui-text flex flex-wrap items-center gap-2">
                        Table QR Codes
                        <span className="text-sm font-normal text-ui-muted">— customers scan to order directly to their table</span>
                    </h3>
                    <form onSubmit={handleAddTable} className="seller-tool-qr-form grid w-full md:w-auto gap-2 items-center">
                        <input
                            type="text"
                            aria-label="Table number"
                            placeholder="Table"
                            value={newTableNum}
                            onChange={e => setNewTableNum(e.target.value)}
                            required
                            className="w-full min-w-0 bg-ui-canvas border border-ui-border rounded-lg px-2.5 py-2 text-sm text-ui-text focus:border-ui-focus outline-none"
                        />
                        <input
                            type="number"
                            aria-label="Seat capacity"
                            placeholder="Seats"
                            min="1"
                            value={newTableCap}
                            onChange={e => setNewTableCap(e.target.value)}
                            className="w-full min-w-0 bg-ui-canvas border border-ui-border rounded-lg px-2.5 py-2 text-sm text-ui-text focus:border-ui-focus outline-none"
                        />
                        <button
                            type="submit"
                            disabled={submitting}
                            className="bg-ui-inset hover:bg-ui-inset text-ui-muted px-4 py-2 rounded-lg font-bold text-sm transition-colors"
                        >
                            {submitting ? '...' : '+ Add'}
                        </button>
                    </form>
                </div>
            </div>


            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 print:gap-12 print:grid-cols-3">
                {tables.map(t => {
                    const scanUrl = `${storeAppUrl}/scan?store=${storeInfo?.public_id ?? storeId}&table=${t.public_id ?? t.id}`;
                    return (
                        <div key={t.id} className="seller-tool-panel rounded-2xl p-4 md:p-6 flex flex-col items-center text-center print:border-slate-300 print:shadow-none seller-tool-qr-ticket break-inside-avoid">
                            <span className="text-xs font-black uppercase text-ui-muted print:text-slate-600 tracking-wider mb-1"><StoreName business={storeInfo?.is_business}>{storeName}</StoreName></span>
                            <h3 className="text-2xl font-black text-ui-text print:text-black mb-1">TABLE {t.number}</h3>
                            <p className="text-xs text-ui-muted print:text-slate-600 mb-4">{t.capacity} Seats</p>

                            <div className="seller-tool-qr-paper p-4 rounded-2xl border-2 border-ui-border print:border-slate-200 mb-4">
                                <QRCodeSVG
                                    id={`table-qr-${t.id}`}
                                    value={scanUrl}
                                    size={160}
                                    bgColor={"#ffffff"}
                                    fgColor={"#0f172a"}
                                    level={"M"}
                                />
                            </div>

                            <p className="text-sm font-medium text-ui-muted print:text-slate-800 mb-3">Scan to Order</p>
                            <span className="text-xs font-black uppercase text-ui-muted print:text-slate-600 font-mono tracking-widest leading-none mt-1">Powered by Chapuu</span>
                            <button
                                onClick={() => downloadQR(`table-qr-${t.id}`, `table-${t.number}-qr`)}
                                className="flex items-center gap-1 text-xs text-ui-muted hover:text-ui-text transition-colors print:hidden"
                            >
                                <Download size={12} /> Download
                            </button>
                        </div>
                    );
                })}
            </div>

            {tables.length === 0 && (
                <div className="text-center py-12 text-ui-muted">
                    <QrCode size={48} className="mx-auto mb-4 opacity-50" />
                    <p>No tables yet. Add one above to generate QR codes.</p>
                </div>
            )}
        </div>
    );
}
