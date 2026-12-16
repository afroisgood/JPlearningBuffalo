// A round station stamp (駅スタンプ) in the retro train-line style.

import { useId } from "react";

/** Shortens a long station name so it fits around the ring. */
const fit = (s, n) => ([...s].length > n ? `${[...s].slice(0, n - 1).join("")}…` : s);

export default function Stamp({ title, no, on = "", ink = "#d23c2a", size = 120, tilt = 0, label, className = "" }) {
  const id = useId().replace(/:/g, "");
  const name = fit(title, 10);
  const nameSize = [...name].length > 7 ? 11 : 13;
  return (
    <svg
      className={`stamp ${className}`}
      viewBox="0 0 120 120"
      width={size}
      height={size}
      style={{ transform: `rotate(${tilt}deg)` }}
      role="img"
      aria-label={`${title}${label ? ` ${label}` : ""} 印章${on ? ` ${on}` : ""}`}
    >
      <defs>
        {/* Uneven ink: a little wobble plus speckles where the ink didn't take. */}
        <filter id={`ink-${id}`} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={no ?? 3} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" result="d" />
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.5" result="m" />
          <feComposite in="d" in2="m" operator="in" />
        </filter>
        <path id={`top-${id}`} d="M 22 62 A 38 38 0 0 1 98 62" />
        <path id={`bot-${id}`} d="M 26 66 A 34 34 0 0 0 94 66" />
      </defs>
      <g filter={`url(#ink-${id})`} fill="none" stroke={ink}>
        <circle cx="60" cy="60" r="55" strokeWidth="4.5" />
        <circle cx="60" cy="60" r="48" strokeWidth="1.5" />
        <text fill={ink} stroke="none" fontSize={nameSize} fontWeight="700" letterSpacing="1" textAnchor="middle">
          <textPath href={`#top-${id}`} startOffset="50%">{name}</textPath>
        </text>
        {/* train front */}
        <g strokeWidth="2.2" strokeLinejoin="round">
          <rect x="45" y="44" width="30" height="24" rx="6" fill={ink} fillOpacity="0.12" />
          <rect x="49" y="48" width="9" height="7" rx="1.5" />
          <rect x="62" y="48" width="9" height="7" rx="1.5" />
          <circle cx="51" cy="62" r="1.8" fill={ink} />
          <circle cx="69" cy="62" r="1.8" fill={ink} />
          <path d="M46 72h28M50 68l-3 4M70 68l3 4" />
        </g>
        <text x="60" y="88" fill={ink} stroke="none" fontSize="12" fontWeight="800" textAnchor="middle" fontFamily="'Dela Gothic One', sans-serif">
          {label ?? (no ? `L${no}` : "")}
        </text>
        {on && (
          <text fill={ink} stroke="none" fontSize="8.5" fontWeight="700" letterSpacing="0.5" textAnchor="middle">
            <textPath href={`#bot-${id}`} startOffset="50%">{on.replaceAll("-", ".")}</textPath>
          </text>
        )}
      </g>
    </svg>
  );
}
