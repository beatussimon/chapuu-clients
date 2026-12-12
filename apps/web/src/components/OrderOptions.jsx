import { orderOptionLines } from '../utils/orderItems';

export default function OrderOptions({ summary, className = '' }) {
    const lines = orderOptionLines(summary);
    if (!lines.length) return null;

    return (
        <ul className={`mt-0.5 list-none space-y-0.5 text-sm leading-snug [overflow-wrap:anywhere] ${className}`}>
            {lines.map((line, index) => <li key={index}>{line}</li>)}
        </ul>
    );
}
