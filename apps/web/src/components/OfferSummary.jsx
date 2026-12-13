export default function OfferSummary({ quote, formatPrice }) {
    const { itemSaving, volumeSaving, discount, percent, minimum, subtotal } = quote;
    if (!itemSaving && !volumeSaving && !percent) return null;
    return <div className="my-3 rounded-xl bg-ui-inset px-3 py-2 text-sm text-ui-text" aria-live="polite">
        {volumeSaving > 0 && <p className="text-ui-muted">
            Quantity pricing applied · You save {formatPrice(volumeSaving)} on items
        </p>}
        {itemSaving > 0 && <p className="text-ui-success-text">
            Item discounts applied · You save {formatPrice(itemSaving)}
        </p>}
        {discount > 0 ? <p className="flex justify-between gap-2 font-semibold">
            <span>Online discount · {percent}%</span><span>−{formatPrice(discount)}</span>
        </p> : percent > 0 && minimum > subtotal && <p>
            Add {formatPrice(minimum - subtotal)} for {percent}% off online
        </p>}
    </div>;
}
