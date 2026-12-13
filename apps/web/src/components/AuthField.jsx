export default function AuthField({ id, label, icon: Icon, children, ...input }) {
    return <div className="auth-field">
        {Icon && <Icon size={16} aria-hidden="true" className="auth-field-icon" />}
        <input {...input} id={id} required placeholder=" " />
        <label htmlFor={id}>{label}</label>
        {children}
    </div>;
}
