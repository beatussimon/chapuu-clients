import { useSeason } from './SeasonContext';
import { seasonPalette, trimPositions } from '../utils/season/palettes';
import './SeasonalMark.css';

function Sparkle({ x, y, size, color }) {
    return <g transform={`translate(${x} ${y}) scale(${size})`}>
        <path className="season-glint" fill={color} d="M0 -5 Q.6 -.6 4 0 Q.6 .6 0 5 Q-.6 .6 -4 0 Q-.6 -.6 0 -5" />
    </g>;
}

function Motif({ season }) {
    switch (season) {
        case 'christmas':
            return <g transform="rotate(-17 14 16)" strokeLinejoin="round">
                <path fill="#ea303d" stroke="#b52031" d="M4 20Q4 0 16 2Q24 3 29 12L25 14L19 10L24 20Z" />
                <path fill="#b52031" d="M16 6Q21 9 23 17L17 15Q20 12 16 6" />
                <path fill="#fffaf0" stroke="#c5d1da" d="M3 17Q12 13 23 16Q26 16 25 21Q25 23 22 22Q13 20 4 23Q0 23 1 19Q1 17 3 17Z" />
                <circle cx="28" cy="13" r="4.1" fill="#fffaf0" stroke="#c5d1da" />
            </g>;
        case 'new_year':
            return <g strokeWidth="3" strokeLinecap="round">
                <path stroke="#f5ad29" d="M15 1v6m0 14v6M2 14h6m14 0h6" />
                <path stroke="#ad7bfa" d="M5 4l4 4m12 12 4 4M5 24l4-4M21 8l4-4" />
                <circle cx="15" cy="14" r="3.5" fill="#ff7155" />
            </g>;
        case 'valentine':
            return <path fill="#f44271" d="M15 27C-14 9 9 -4 15 7C22 -4 44 9 15 27Z" />;
        case 'eid':
            return <g stroke="#ecad30" strokeWidth="2" strokeLinejoin="round">
                <circle cx="15" cy="4" r="3" fill="none" />
                <path fill="#11b890" d="M15 5L26 12L23 25H7L4 12Z" />
                <path fill="#fff2a4" d="M10 12H20L18 25H12Z" />
                <path d="M3 12H27M5 26H25M15 26v4" strokeLinecap="round" />
            </g>;
        case 'ramadan':
            return <>
                <path fill="#f1b436" d="M20 1A14 14 0 1 0 29 20A12 12 0 0 1 20 1Z" />
                <path fill="#b28afa" d="M23 3L25 8L30 8L26 12L27 17L23 14L18 17L20 12L16 8L21 8Z" />
            </>;
        case 'easter':
            return <g transform="rotate(20 15 15)">
                <path fill="#b394f9" d="M15 1C5 1 -3 29 15 29S25 1 15 1" />
                <path stroke="#fff2ae" strokeWidth="3" fill="none" d="M5 16l5-4 5 5 5-5 5 4M6 22h18" />
            </g>;
        case 'spring':
            return <>{[0,72,144,216,288].map(angle =>
                <ellipse key={angle} transform={'rotate(' + angle + ' 15 15)'} cx="15" cy="7" rx="6" ry="7" fill="#ff86ac" />)}
                <circle cx="15" cy="15" r="6" fill="#ffcd59" /></>;
        case 'summer':
            return <><circle cx="15" cy="15" r="8" fill="#ffb629" />
                <path stroke="#f6922c" strokeWidth="3" strokeLinecap="round" d="M15 1v3m0 22v3M1 15h3m22 0h3M5 5l2 2m16 16 2 2M5 25l2-2M23 7l2-2" /></>;
        case 'autumn':
            return <><path fill="#eb732e" d="M3 26Q0 3 29 2Q27 29 3 26" />
                <path fill="none" stroke="#a94919" strokeWidth="2" d="M1 29L23 8M10 20v-9m4 5 8 1" /></>;
        case 'winter':
            return <path fill="none" stroke="#55bdec" strokeLinecap="round" strokeWidth="2.6"
                d="M15 1v28M3 8l24 14M3 22L27 8M10 4l5 4 5-4M10 26l5-4 5 4M3 14l6-3-1-6m14 0-1 6 6 3M3 16l6 3-1 6m14 0-1-6 6-3" />;
        default:
            return null;
    }
}

export function SeasonalAccent({ season = undefined }) {
    const { config } = useSeason();
    const active = season ?? config?.active;
    if (!seasonPalette(active)) return null;
    return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 32 32" className="season-accent">
        {active === 'christmas' ? <>
            <path fill="#0b9871" d="M15 19Q0 19 1 4Q17 4 15 19M16 19Q15 4 31 5Q30 19 16 19" />
            <circle fill="#e83747" cx="12" cy="21" r="5" /><circle fill="#c82939" cx="21" cy="21" r="5" />
            <circle fill="#ff5261" cx="16" cy="15" r="5" />
        </> : <Motif season={active} />}
    </svg>;
}

function Ornament({ season }) {
    switch (season) {
        case 'new_year':
        case 'ramadan':
            return <path d="M0 1L1.6 4.4L5 5L2.4 7.3L3 11L0 9L-3 11L-2.4 7.3L-5 5L-1.6 4.4Z" />;
        case 'valentine':
            return <path d="M0 10C-9 4 -2 0 0 4C2 0 9 4 0 10Z" />;
        case 'winter':
        case 'eid':
            return <path d="M0 1L4 6L0 11L-4 6Z" />;
        case 'autumn':
            return <path d="M-3 10Q-5 3 4 2Q4 10 -3 10" />;
        case 'spring':
        case 'summer':
            return <circle cy="6" r="3.6" />;
        default:
            return <ellipse cy="6" rx="3.2" ry="4" />;
    }
}

// Keep the middle clear for the ticket, rider or confirmation check.
export function SeasonalOrderArt({ children, kind }) {
    const { config } = useSeason();
    const season = config?.active;
    const colors = seasonPalette(season);
    if (!colors) return children;

    const success = kind === 'done';
    const riderHat = kind === 'ride' && season === 'christmas';
    return <g className="om-season">
        {riderHat ? <g className="om-ride">
            <g transform="translate(-7 -55) scale(.62)"><Motif season={season} /></g>
        </g> : <g transform={success ? 'translate(-36 -45) scale(1.12)' : 'translate(-93 -41)'}>
            <g className="season-motif"><Motif season={season} /></g>
        </g>}
        <Sparkle x={success ? -56 : -75} y={12} size={1.75} color={colors[1]} />
        <Sparkle x={success ? 51 : 69} y={-19} size={2.1} color={colors[1]} />
        {[[-85, -5], [-64, 23], [88, -7], [68, 21]].map(([x, y], i) =>
            <g key={x} transform={`translate(${success ? x * .84 : x} ${y}) rotate(${x / 5})`}>
                <g className="om-ornament" fill={colors[i % colors.length]} style={{ animationDelay: -i * .72 + 's' }}>
                    <Ornament season={season} />
                </g>
            </g>)}
    </g>;
}

export function SeasonalWordmark({ season, className = '' }) {
    const { config } = useSeason();
    const active = season ?? config?.active;
    const colors = seasonPalette(active);
    return <span className={'relative inline-block ' + className}>CHAPUU
        {colors && <svg className="season-lights" aria-hidden="true" viewBox="0 0 100 16">
            <path d="M1 1Q50 10 99 1" fill="none" stroke={colors[2]} opacity=".8" strokeWidth="1.5" strokeLinecap="round" />
            {trimPositions.map(([x, y], i) => (
                <g key={x} transform={`translate(${x} ${y}) rotate(${(50 - x) / 3})`}>
                    <path stroke={colors[2]} strokeWidth="2" d="M0 0v4" />
                    <g className="season-bulb" fill="currentColor"
                        style={{ color: colors[i % colors.length], animationDelay: -i * .48 + 's' }}>
                        <Ornament season={active} />
                        <ellipse cx="-1" cy="5" rx=".8" ry="1.2" fill="#fff" opacity=".8" />
                    </g>
                </g>
            ))}
        </svg>}
    </span>;
}

export function SeasonalMark({ season, className = 'size-7', alt = 'Chapuu' }) {
    const { config } = useSeason();
    const active = season ?? config?.active;
    const colors = seasonPalette(active);
    return <span className={'season-mark ' + className} aria-hidden={alt ? undefined : true}>
        <img src="/logo.png" alt={alt} className="size-full object-contain brightness-0 dark:invert" />
        {colors && <svg aria-hidden="true" className="season-art" viewBox="0 0 64 64">
            <g transform="translate(-8 -15) scale(1.28)">
                <g className="season-motif"><Motif season={active} /></g>
            </g>
            <Sparkle x={52} y={6} size={1.88} color={colors[1]} />
            <Sparkle x={57} y={48} size={1.52} color={colors[0]} />
        </svg>}
    </span>;
}
