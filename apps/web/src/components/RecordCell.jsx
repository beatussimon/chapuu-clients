import './RecordCell.css';

export default function RecordCell({ label, className, children }) {
    return (
        <td role="cell" className={className}>
            <span className="record-table-label">{label}</span>
            <div className="record-table-value">{children}</div>
        </td>
    );
}
