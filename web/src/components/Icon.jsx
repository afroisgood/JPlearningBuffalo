// Line icons for the retro train-line theme (24×24, stroke = currentColor).

const PATHS = {
  learn: (
    <>
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="6" r="2" />
      <path d="M8 18h5a3 3 0 0 0 0-6h-2a3 3 0 0 1 0-6h5" />
    </>
  ),
  notes: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
      <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <path d="M12 13v4M8 20h8M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
    </>
  ),
  bone: <path d="M6 9a2.5 2.5 0 1 1 3-3l6 6a2.5 2.5 0 1 1 3 3 2.5 2.5 0 1 1-3 3l-6-6a2.5 2.5 0 1 1-3-3z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  flame: <path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2.5-5 .5 1.5 1.5 2 2.5 2-1-2.5-1-4.5 0-7z" />,
  cards: (
    <>
      <rect x="4" y="7" width="12" height="14" rx="1.5" />
      <path d="M8 3h10.5a1.5 1.5 0 0 1 1.5 1.5V17" />
    </>
  ),
  mistakes: (
    <>
      <path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z" />
      <path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19" />
      <path d="M9 8h6M9 11.5h4" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  crown: <path d="M4 18h16M5 15 4 7l5 4 3-6 3 6 5-4-1 8z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  snow: <path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5" />,
  bolt: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />,
  sound: (
    <>
      <path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  stamp: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="5.5" />
      <path d="M12 9.5v5M9.5 12h5" />
    </>
  ),
  capsule: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M4 12h16" />
    </>
  ),
};

export default function Icon({ name, size = 22, strokeWidth = 2, className = "" }) {
  return (
    <svg
      className={`icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/** The little yellow train that waits at the learner's station. */
export function Train({ size = 34 }) {
  return (
    <svg className="train" width={size} height={(size * 26) / 34} viewBox="0 0 34 26" aria-hidden="true">
      <rect x="3" y="2" width="28" height="18" rx="5" fill="#e8a93b" stroke="#1d2a4a" strokeWidth="2" />
      <rect x="8" y="6" width="7" height="6" rx="1" fill="#fffaf0" stroke="#1d2a4a" strokeWidth="1.5" />
      <rect x="19" y="6" width="7" height="6" rx="1" fill="#fffaf0" stroke="#1d2a4a" strokeWidth="1.5" />
      <circle cx="10" cy="22" r="2.5" fill="#1d2a4a" />
      <circle cx="24" cy="22" r="2.5" fill="#1d2a4a" />
    </svg>
  );
}
