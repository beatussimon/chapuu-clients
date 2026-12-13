import { storePath } from '../utils/publicLinks';
import { StoreName } from './SellerBadge';
import { createPortal } from 'react-dom';
import { useEffect, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import OrderOptions from './OrderOptions';
import { useCurrency } from '../utils/useCurrency';
import { orderItemName, orderItemPrice } from '../utils/orderItems';
import './ThermalReceipt.css';

const fulfillmentLabels = {
    DELIVERY: 'Delivery',
    DINE_IN: 'Dine-in',
    PICKUP: 'Pickup',
    RESERVATION: 'Reservation',
    TAKEAWAY: 'Takeaway',
};

function ReceiptRow({ label, value, className = '' }) {
    return <div className={`thermal-row ${className}`}><span>{label}</span><span>{value}</span></div>;
}

export function ThermalReceipt({ order, receipt = false }) {
    const { formatPrice } = useCurrency('base');
    const deliveryFee = Number(order.delivery_fee) || 0;
    const discount = Number(order.discount_amount) || 0;
    const settlement = order.settlement;
    const total = Number(settlement?.bill ?? order.total_amount) || 0;
    const items = Array.isArray(order.items) ? order.items : [];
    const customItems = Array.isArray(order.pos_custom_items) ? order.pos_custom_items : [];
    const date = new Date(order.created_at);
    const customerName = order.customer_display_name || order.customer_name;
    const customerPhone = order.customer_phone || order.customer_contact;
    const deliveryLocation = order.delivery_location || order.delivery_address;

    return (
        <article className="thermal-receipt">
            <header className="thermal-header">
                <h1><StoreName business={order.store_is_business}>{order.store_name || `Store #${order.store}`}</StoreName></h1>
                {order.store_location && <p>{order.store_location}</p>}
                {order.store_phone && <p>{order.store_phone}</p>}
            </header>

            <section className="thermal-section">
                {receipt && <h2>Sales receipt</h2>}
                <ReceiptRow label="Order" value={`${order.code ?? order.id}`} className="thermal-order-number" />
                {!Number.isNaN(date.getTime()) && <ReceiptRow label="Date" value={date.toLocaleString([], {
                    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                })} />}
                {order.fulfillment_mode && <ReceiptRow label="Fulfillment" value={fulfillmentLabels[order.fulfillment_mode] ?? order.fulfillment_mode} />}
                {order.table_number && <ReceiptRow label="Table" value={order.table_number} />}
                {customerName && <ReceiptRow label="Customer" value={customerName} />}
                {customerPhone && <ReceiptRow label="Phone" value={customerPhone} />}
            </section>

            {settlement?.preorder && <section className="thermal-section thermal-items">
                <h2>Pre-order {settlement.preorder_code ?? settlement.preorder}</h2>
                {settlement.meals.map((item,index)=><div key={index} className="thermal-item">
                    <ReceiptRow label={item.quantity+' × '+item.name} value={formatPrice(item.amount)}/>
                    {item.options && <p>{item.options}</p>}
                </div>)}
            </section>}
            {(items.length > 0 || customItems.length > 0) && (
                <section className="thermal-section thermal-items">
                    <ReceiptRow label="Qty / Item" value="Amount" className="thermal-column-heading" />
                    {items.map((item, index) => {
                        const price = orderItemPrice(item) ?? 0;
                        return (
                            <div className="thermal-item" key={item.id ?? index}>
                                <ReceiptRow label={`${item.quantity} × ${orderItemName(item)}`} value={formatPrice(price * item.quantity)} />
                                {receipt && <p className="thermal-unit-price">{formatPrice(price)} each{Number(item.discount_percent) > 0 && ' · ' + item.discount_percent + '% off included'}</p>}
                                <OrderOptions summary={item.option_summary} className="thermal-options" />
                            </div>
                        );
                    })}
                    {customItems.map((item, index) => (
                        <div className="thermal-item" key={`custom-${index}`}>
                            <ReceiptRow label={`${item.quantity} × ${item.name}`} value={formatPrice(Number(item.price) * item.quantity)} />
                            {receipt && <p className="thermal-unit-price">{formatPrice(item.price)} each</p>}
                        </div>
                    ))}
                </section>
            )}

            <section className="thermal-section">
                {((receipt && !settlement) || deliveryFee > 0 || discount > 0) && <ReceiptRow label="Subtotal" value={formatPrice(total + discount - deliveryFee)} />}
                {discount > 0 && <ReceiptRow label="Discount" value={`−${formatPrice(discount)}`} />}
                {deliveryFee > 0 && <ReceiptRow label="Delivery fee" value={formatPrice(deliveryFee)} />}
                <ReceiptRow label={settlement?'Full bill':'Total'} value={formatPrice(total)} className="thermal-total" />
                {settlement && <>
                    <ReceiptRow label="Reservation" value={'#'+settlement.reservation}/>
                    {settlement.preorder && <ReceiptRow label="Pre-order paid" value={'−'+formatPrice(settlement.prepaid)}/>}
                    <ReceiptRow label="Table deposit" value={'−'+formatPrice(settlement.deposit)}/>
                    <ReceiptRow label="Paid at POS" value={formatPrice(settlement.collected)} className="thermal-total"/>
                    {Number(settlement.returned)>0 && <ReceiptRow label="Returned to guest" value={formatPrice(settlement.returned)}/>}
                    <ReceiptRow label="Balance due" value={formatPrice(0)}/>
                </>}
            </section>

            {!receipt && order.fulfillment_mode === 'DELIVERY' && (deliveryLocation || order.delivery_directions) && (
                <section className="thermal-section">
                    <h2>Delivery details</h2>
                    {deliveryLocation && <p>{deliveryLocation}</p>}
                    {order.delivery_directions && <p>{order.delivery_directions}</p>}
                </section>
            )}

            {order.store && (
                <section className="thermal-section thermal-verification">
                    <QRCodeSVG value={window.location.origin + storePath({handle: order.store_handle, id: order.store.id ?? order.store})} size={96} marginSize={4} />
                    <p>Scan to visit the store</p>
                </section>
            )}

            <div className="thermal-brand">
                <img src="/logo.png" width="18" height="18" alt="" />
                <span>Powered by Chapuu</span>
            </div>
        </article>
    );
}

export default function PrintOrderSlip({ order, receipt, onDone }) {
    const printRef = useRef(null);

    useEffect(() => {
        const paper = printRef.current;
        let timer;
        let canceled = false;

        const print = () => {
            if (canceled) return;
            clearTimeout(timer);
            timer = undefined;
            canceled = true;
            window.print();
        };

        const logo = paper.querySelector('img');
        const frame = requestAnimationFrame(() => {
            timer = setTimeout(print, 750);
            logo.decode().then(print, print);
        });
        window.addEventListener('afterprint', onDone);

        return () => {
            canceled = true;
            cancelAnimationFrame(frame);
            clearTimeout(timer);
            window.removeEventListener('afterprint', onDone);
        };
    }, [order, onDone]);

    return createPortal(
        <div className="thermal-print-paper" ref={printRef}>
            <ThermalReceipt order={order} receipt={receipt} />
        </div>,
        document.body,
    );
}
