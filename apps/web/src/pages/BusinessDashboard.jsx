import { useEffect, useState } from 'react';
import { ReportSkeleton, ListSkeleton } from '../components/LoadingSkeleton';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, MapPin, Plus, RefreshCw, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../api/client';
import { ActionDialog } from '../components/BusinessAgreement';
import { StoreName } from '../components/SellerBadge';
import { useAppStore } from '../store/useStore';
import { locationKey } from '../utils/branchSelection';
import { useCurrency } from '../utils/useCurrency';
import { dateRange } from '../utils/locationDates';
import AnalyticsOverview from '../components/AnalyticsOverview';
import { LocationReport, PeriodFilter } from './LocationReport';

const panel = 'rounded-3xl border border-ui-border bg-ui-panel p-5';
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-ui-inset px-4 text-sm font-bold transition hover:opacity-80 disabled:opacity-50';
const primary = button + ' !bg-ui-text !text-ui-canvas';
const field = 'min-h-11 min-w-0 rounded-xl border border-ui-border bg-ui-inset px-3 text-base';

function useData(url, version, preview, remember, account) {
    const key = url + '#' + version;
    const [result, setResult] = useState(preview);
    useEffect(() => {
        const controller = new AbortController();
        apiClient.get(url, { signal: controller.signal }).then(({ data }) => {
            if (controller.signal.aborted) return;
            setResult({ key, url, data });
            // Keep only the last snapshot in this signed-in workspace. Always revalidate on entry.
            remember?.({ account, url, data });
        }).catch(error => {
            if (controller.signal.aborted) return;
            remember?.(null);
            setResult({ key, error: error.response?.data?.detail || 'Could not load this location. Please refresh.' });
        });
        return () => controller.abort();
    }, [key, url, account, remember]);
    if (result?.key === key) return result;
    // Refresh in place only for the same resource and reporting window.
    return {
        pending: true,
        previousLocations: result?.data?.locations ?? result?.data?.stores,
        previousBrand: result?.data?.brand,
        data: result?.url === url ? result.data : undefined,
    };
}

function Metrics({ values, formatPrice, summary = false }) {
    return <dl className="grid grid-cols-2 gap-x-4 gap-y-5 md:grid-cols-4">
        {[['Completed sales', formatPrice(values.sales), 'green'], ['Orders', values.orders, 'cyan'],
            ['Completed', values.completed, 'blue'], ['Active staff', values.staff, 'purple']].map(([label, value, color]) =>
            <div key={label} data-metric={summary ? color : undefined}>
                <dt className="text-xs text-ui-muted">{label}</dt>
                <dd className={'mt-1.5 break-words font-bold tabular-nums ' + (summary ? 'seller-tool-kpi-value' : 'text-lg')}>{value}</dd>
            </div>
        )}
    </dl>;
}

function Team({ location, owner, version, busy, save, ask }) {
    const { data, error } = useData('/business/' + location.id + '/', version);
    if (error) return <p role="alert" className="text-ui-error-text">{error}</p>;
    if (!data) return <ListSkeleton label="Loading team" rows={2} />;
    return <section className="mt-5 border-t border-ui-border pt-5">
        <h3 className="font-bold">Team at <StoreName business={location.is_business}>{location.name}</StoreName></h3>
        <p className="my-2 text-sm text-ui-muted">
            Branch admins can see sales for this location, change opening status, hire staff and suspend regular team members.
            Only the owner can appoint admins or restore access.
        </p>
        {!data.length && <p className="my-4 text-sm">No team members yet.</p>}
        {data.map(member => {
            const admin = member.branch_admin_for === location.id;
            const change = action => {
                const label = { grant: 'Appoint as branch admin', revoke: 'Remove branch admin access',
                    suspend: 'Suspend access', reactivate: 'Restore staff access' }[action];
                ask({ title: label + '?', text: '@' + member.username + ' at ' + location.name,
                    run: () => save({ action, member: member.id }) });
            };
            return <div key={member.id} className="flex flex-wrap items-center gap-2 py-2">
                <div className="mr-auto min-w-0">
                    <p className="break-all font-bold">@{member.username}</p>
                    <p className="text-xs text-ui-muted">{member.role.toLowerCase()}
                        {admin && ' · Branch admin'}{!member.is_active && ' · Suspended'}</p>
                </div>
                {owner && member.is_active && <button className={button} disabled={busy}
                    onClick={() => change(admin ? 'revoke' : 'grant')}>{admin ? 'Remove admin' : 'Make admin'}</button>}
                {(owner || (!admin && member.is_active)) && <button className={button} disabled={busy}
                    onClick={() => change(member.is_active ? 'suspend' : 'reactivate')}>
                    {member.is_active ? 'Suspend' : 'Reactivate'}
                </button>}
            </div>;
        })}
        <form className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" onSubmit={event => {
            event.preventDefault();
            save({ action: 'hire', ...Object.fromEntries(new FormData(event.currentTarget)) });
        }}>
            <input className={field} name="username" required placeholder="Username" aria-label="Username" autoComplete="off" />
            <input className={field} name="password" required type="password" minLength={8} placeholder="Password · 8+ characters" aria-label="New password" autoComplete="new-password" />
            <select className={field} name="role" aria-label="Team role">
                <option value="CHEF">Chef</option>
                <option value="ACCOUNTANT">Accountant</option>
                <option value="DELIVERY">Delivery</option>
            </select>
            <button className={primary} disabled={busy}><Plus size={16} /> Add staff</button>
        </form>
    </section>;
}

export default function BusinessDashboard({ embedded = false, preview, remember, menuTrigger }) {
    const user = useAppStore(state => state.currentUser);
    const { formatPrice } = useCurrency('base');
    const [location, setLocation] = useState('');
    const [period, setPeriod] = useState('last30');
    const [custom, setCustom] = useState(null);
    const { from, to } = period === 'custom' ? custom : dateRange(period);
    const [version, setVersion] = useState(0);
    const [expanded, setExpanded] = useState(null);
    const [decision, ask] = useState(null);
    const [creating, setCreating] = useState(false);
    const [branchName, setBranchName] = useState('');
    const [busy, setBusy] = useState(false);
    const query = new URLSearchParams({ from, to });
    if (location) query.set('location', location);
    const { data, error, pending, previousLocations, previousBrand } = useData('/business/?' + query, version, preview, remember, user?.id);
    const locations = data?.locations ?? data?.stores ?? previousLocations ?? [];
    const selected = locations.find(store => store.public_id === location);
    const refresh = () => setVersion(value => value + 1);

    const save = async (id, payload) => {
        if (busy || pending) return;
        setBusy(true);
        try {
            await apiClient.post(id ? '/business/' + id + '/' : '/business/', payload);
            if (!id) { setCreating(false); setBranchName(''); setLocation(''); }
            toast.success(id ? 'Location updated' : 'Location added. It will stay closed until you open it.');
            refresh();
        } catch (error) {
            const message = Object.values(error.response?.data || {}).flat()[0];
            toast.error(typeof message === 'string' ? message : 'Could not save this change.');
        } finally {
            setBusy(false);
        }
    };

    const manage = id => {
        sessionStorage.setItem(locationKey(user.id), String(id));
        // Remount all store tools and live order subscriptions under the new branch.
        window.location.assign('/seller');
    };

    return <div className={'@container space-y-5 pb-32 text-ui-text ' + (embedded ? '' : 'mx-auto max-w-5xl px-3 pt-6')}>
        {decision && <ActionDialog title={decision.title} close={() => ask(null)}>
            <div className="ba-body">
                <p>{decision.text}</p>
                <div className="flex flex-wrap justify-end gap-2">
                    <button className={button} onClick={() => ask(null)}>Cancel</button>
                    <button className={primary} onClick={() => { ask(null); decision.run(); }}>Confirm</button>
                </div>
            </div>
        </ActionDialog>}
        {!embedded && <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-bold" to={user?.role === 'DELIVERY' ? '/delivery' : '/seller'}>
            <ArrowLeft size={16} /> Workspace
        </Link>}
        <div className="flex flex-wrap items-center gap-2">
            {menuTrigger}
            <h1 className="mr-auto min-w-0 flex-1 text-xl font-semibold leading-tight tracking-tight min-[25rem]:text-2xl sm:text-3xl">{location ? 'Location report' : user?.role === 'SELLER' ? 'All locations' : 'My branch'}</h1>
            {data?.owner && <button className={primary + ' min-w-11 max-[32rem]:!px-3'} aria-label={creating ? 'Cancel' : 'Add location'} aria-expanded={creating} onClick={() => setCreating(!creating)}>
                {creating ? 'Cancel' : <><Plus size={17} /><span className="max-[22rem]:hidden">Add<span className="max-[32rem]:hidden"> location</span></span></>}
            </button>}
            {pending && data && <span role="status" className="text-xs text-ui-muted max-sm:sr-only">Updating…</span>}
            <button className={button + ' size-11 !px-0'} aria-label="Refresh locations" title="Refresh locations"
                onClick={refresh} disabled={busy || pending} aria-busy={!!pending}><RefreshCw size={16} /></button>
        </div>
        {data?.owner && creating && <form className={panel} onSubmit={event => {
            event.preventDefault();
            save(null, Object.fromEntries(new FormData(event.currentTarget)));
        }}>
            <h2 className="mb-3 font-bold">New location</h2>
            <div className="grid gap-3 sm:grid-cols-2">
                <input className={field} name="name" maxLength={255} required value={branchName}
                    onChange={event => setBranchName(event.target.value)}
                    placeholder={data.brand ? 'Branch name, e.g. Masaki' : 'Brand name'}
                    aria-label={data.brand ? 'Branch name' : 'Brand name'} />
                <input className={field} name="location" required placeholder="Street and area" aria-label="Street and area" />
                {!data.brand && <select className={field} name="store_type" aria-label="Type of business">
                    <option value="RESTAURANT">Restaurant</option><option value="SHOP">Shop</option>
                </select>}
                <input className={field} name="contact_phone" type="tel" maxLength={50} placeholder="Phone (optional)" aria-label="Contact phone" />
            </div>
            {data.brand && <p className="mt-4 font-semibold">{data.brand} - {branchName.trim() || 'Masaki'} branch</p>}
            <p className="my-4 text-sm text-ui-muted">Each location has its own menu, payment details and team. Set these up before opening.</p>
            <button className={primary} disabled={busy || pending}>Create closed location</button>
        </form>}
        <PeriodFilter period={period} from={from} to={to}
            locations={user?.role === 'SELLER' && user.is_business ? locations : null}
            brand={data?.brand ?? previousBrand} location={location} onLocationChange={id => { setExpanded(null); setLocation(id); }}
            onChange={(preset, range) => {
                setPeriod(preset);
                if (range) setCustom(range);
            }} />
        {!data && !error && user?.role === 'SELLER' && <div aria-hidden="true" className="h-5 w-44 rounded-full bg-ui-inset motion-safe:animate-pulse" />}
        {data?.owner && data.kpi && data.stores.length > 0 && <p className="wrap-anywhere text-sm text-ui-muted">
            {selected ? selected.name : data.stores.length + (data.stores.length === 1 ? ' location' : ' locations')} · {data.totals.staff} active staff
        </p>}
        <LocationReport data={data}>
            {data?.owner && data.kpi ? <AnalyticsOverview kpi={data.kpi}
                revenue={data.revenue_by_period} interval={data.interval} modes={data.fulfillment_breakdown} />
                : data && <section aria-label="Location totals" className={panel}>
                    <Metrics summary values={data.totals} formatPrice={formatPrice} />
                </section>}
        </LocationReport>
        {error ? <p role="alert" className={panel}>{error}</p> : !data ? <ReportSkeleton /> : <>
            {!data.stores.length && <p className="text-ui-muted">No locations are available.</p>}
            {data.stores.map(store => {
                const available = store.is_active && !store.billing_paused;
                const status = !available ? 'Unavailable' : store.is_open ? 'Open' : 'Closed';
                const edit = payload => save(store.id, payload);
                return <article key={store.id} className={panel}>
                    <div className="mb-5 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                            {store.id === data.main_id && <p className="mb-1 text-xs font-semibold text-ui-muted">Main location</p>}
                            <h2 className="break-words text-xl font-bold"><StoreName business={store.is_business}>{store.name}</StoreName></h2>
                            <p className="mt-1 flex gap-1 text-sm text-ui-muted"><MapPin size={16} className="shrink-0" aria-hidden="true" />{store.location}</p>
                        </div>
                        <span className={status === 'Open' ? 'text-ui-success-text' : 'text-ui-muted'}>{status}</span>
                    </div>
                    {(data.stores.length > 1 || data.kpi) && <Metrics values={store} formatPrice={formatPrice} />}
                    {available && <div className="mt-5 flex flex-wrap gap-2">
                        {data.owner && <button className={primary} onClick={() => manage(store.id)}>Manage location <ArrowUpRight size={16} /></button>}
                        <button className={button} onClick={() => setExpanded(expanded === store.id ? null : store.id)}
                            aria-expanded={expanded === store.id}><Users size={16} /> Team</button>
                        <button className={button} disabled={busy || pending} onClick={() => {
                            const action = store.is_open ? 'close' : 'open';
                            ask({ title: store.is_open ? 'Close location?' : 'Open location?',
                                text: store.name + (store.is_open ? ' will stop accepting orders.' : ' will start accepting orders.'),
                                run: () => edit({ action }) });
                        }}>{store.is_open ? 'Close location' : 'Open location'}</button>
                    </div>}
                    {available && expanded === store.id && <Team ask={ask} location={store} owner={data.owner} version={version} busy={busy || !!pending} save={edit} />}
                </article>;
            })}
        </>}
    </div>;
}
