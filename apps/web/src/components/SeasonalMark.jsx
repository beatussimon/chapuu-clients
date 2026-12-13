import { useSeason } from './SeasonContext';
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
        case 'ramadan':
        case 'eid':
            return <>
                <path fill="#f1b436" d="M20 1A14 14 0 1 0 29 20A12 12 0 0 1 20 1Z" />
                <Sparkle x={23} y={10} size={1.35} color={season === 'eid' ? '#11b890' : '#c196fa'} />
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

export function SeasonalAccent({ season }) {
    const { config } = useSeason();
    const active = season ?? config?.active;
    if (!active || active === 'none') return null;
    return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 32 32" className="season-accent">
        {active === 'christmas' ? <>
            <path fill="#0b9871" d="M15 19Q0 19 1 4Q17 4 15 19M16 19Q15 4 31 5Q30 19 16 19" />
            <circle fill="#e83747" cx="12" cy="21" r="5" /><circle fill="#c82939" cx="21" cy="21" r="5" />
            <circle fill="#ff5261" cx="16" cy="15" r="5" />
        </> : <Motif season={active} />}
    </svg>;
}

export function SeasonalMark({ season, className = 'size-7', alt = 'Chapuu' }) {
    const { config } = useSeason();
    const active = season ?? config?.active;
    const decorated = active && active !== 'none';
    return <span className={'season-mark ' + className} aria-hidden={alt ? undefined : true}>
        <img src="/logo.png" alt={alt} className="size-full object-contain brightness-0 dark:invert" />
        {decorated && <svg aria-hidden="true" className="season-art" viewBox="0 0 64 64">
            <g transform={active === 'christmas' ? 'translate(-4 -8) scale(1.12)' : 'translate(-5 -8) scale(.82)'}>
                <g className="season-motif"><Motif season={active} /></g>
            </g>
            <Sparkle x={49} y={6} size={1.32} color="#efa925" />
            <Sparkle x={57} y={48} size={1} color={active === 'winter' ? '#62c7f7' : '#eaa529'} />
        </svg>}
    </span>;
}
