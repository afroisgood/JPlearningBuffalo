// 巴福柔 (Buffalo), the black-dog mascot, drawn from photos of the real dog:
// short glossy black coat, broad head with a forehead crease, half-folded
// ears, brown eyes and a big black nose. Head-only sticker style, so it
// stays readable at icon size.
//
// mood: "idle" | "happy" | "cheer" | "sad" | "sleep" | "think"
// outfit: { hat, acc } item ids; defaults to what the signed-in user wears.

import { useUserDoc } from "../lib/userdoc.jsx";

const FUR = "#1c1c21";
const SHADE = "#101013";
const MUZZLE = "#2a2a31";
const INNER_EAR = "#4a3438";
const EYE_WHITE = "#e9e4dc";

const SKULL =
  "M-46 -8 C-47 -42 -25 -54 0 -54 C25 -54 47 -42 46 -8 C46 16 36 34 22 42 L-22 42 C-36 34 -46 16 -46 -8 Z";
const EAR = "M-20 -50 C-36 -64 -58 -54 -64 -32 C-67 -21 -60 -14 -53 -19 C-49 -30 -42 -38 -32 -39 Z";
const INNER = "M-30 -46 C-44 -52 -56 -42 -58 -30 C-54 -36 -46 -42 -36 -42 Z";

function Ears({ mood, fill, inner = false }) {
  const droop = mood === "sad" || mood === "sleep" ? 22 : mood === "happy" || mood === "cheer" ? -6 : 6;
  return [1, -1].map((side) => (
    <g key={side} transform={`scale(${side} 1) rotate(${droop} -30 -46)`}>
      <path d={EAR} fill={fill} />
      {inner && side < 0 && <path d={INNER} fill={INNER_EAR} />}
    </g>
  ));
}

function Eyes({ mood }) {
  if (mood === "happy" || mood === "cheer") {
    return (
      <g stroke={EYE_WHITE} strokeWidth="4" fill="none" strokeLinecap="round">
        <path d="M-27 -10 Q-18 -20 -9 -10" />
        <path d="M9 -10 Q18 -20 27 -10" />
      </g>
    );
  }
  if (mood === "sleep") {
    return (
      <g stroke="#77727a" strokeWidth="3.5" fill="none" strokeLinecap="round">
        <path d="M-27 -12 Q-18 -5 -9 -12" />
        <path d="M9 -12 Q18 -5 27 -12" />
      </g>
    );
  }
  const dy = mood === "sad" ? -2 : mood === "think" ? -3 : 0;
  const dx = mood === "think" ? 2 : 0;
  return (
    <g>
      {[-18, 18].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="-12" rx="9.5" ry="9" fill={EYE_WHITE} />
          <circle cx={x + dx} cy={-11 + dy} r="7.6" fill="#6a3f1f" />
          <circle cx={x + dx} cy={-11 + dy} r="4.2" fill="#120b07" />
          <circle cx={x + dx + 2.6} cy={-14 + dy} r="2.3" fill="#fff" />
        </g>
      ))}
      {mood === "sad" ? (
        <g stroke="#4c4c57" strokeWidth="3" strokeLinecap="round">
          <path d="M-28 -26 L-11 -31" />
          <path d="M28 -26 L11 -31" />
        </g>
      ) : (
        <g stroke="#34343c" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d={mood === "think" ? "M-27 -28 Q-18 -33 -10 -29" : "M-27 -25 Q-18 -30 -10 -26"} />
          <path d="M27 -25 Q18 -30 10 -26" />
        </g>
      )}
    </g>
  );
}

function Mouth({ mood }) {
  if (mood === "happy" || mood === "cheer") {
    return (
      <g>
        <path d="M-15 22 Q0 25 15 22 Q12 44 0 46 Q-12 44 -15 22 Z" fill="#5c1822" />
        <path d="M-8 35 Q0 31 8 35 Q8 46 0 47 Q-8 46 -8 35 Z" fill="#f08a9b" />
        <g fill="#f4efe6">
          <path d="M-12 23 l3 6 l2 -6 Z" />
          <path d="M12 23 l-3 6 l-2 -6 Z" />
        </g>
      </g>
    );
  }
  const line = { stroke: "#08080a", fill: "none", strokeLinecap: "round" };
  if (mood === "sad") return <path d="M-10 31 Q0 24 10 31" strokeWidth="3" {...line} />;
  if (mood === "sleep") return <path d="M-7 25 Q0 29 7 25" strokeWidth="2.6" {...line} />;
  if (mood === "think") return <path d="M-8 27 Q2 24 10 28" strokeWidth="3" {...line} />;
  return (
    <g>
      <path d="M-13 23 Q-6 30 0 24 Q6 30 13 23" strokeWidth="3" {...line} />
      <path d="M-4 27 Q0 36 4 27 Z" fill="#f08a9b" />
    </g>
  );
}

// Outfits, drawn in head coordinates (head centred on 0,0, about 92 wide).
const HATS = {
  schoolCap: (
    <g>
      <path d="M-36 -42 C-34 -78 34 -78 36 -42 Z" fill="#f7c600" />
      <path d="M-36 -42 C-34 -78 34 -78 36 -42" fill="none" stroke="#d9a800" strokeWidth="2" />
      <path d="M-8 -74 Q0 -77 8 -74 L6 -43 L-6 -43 Z" fill="#ffd93b" opacity=".7" />
      <path d="M-44 -40 Q0 -50 44 -40 Q42 -34 0 -40 Q-42 -34 -44 -40 Z" fill="#e0ad00" />
    </g>
  ),
  hachimaki: (
    <g>
      <path d="M-45 -38 Q0 -56 45 -38 L46 -28 Q0 -46 -46 -28 Z" fill="#fff" stroke="#e7e0d6" strokeWidth="1" />
      <circle cx="0" cy="-41" r="5.5" fill="#d93a2b" />
      <path d="M44 -34 Q58 -40 62 -30 L56 -26 Q54 -32 46 -30 Z M44 -30 Q56 -24 54 -14 L48 -16 Q50 -22 44 -26 Z" fill="#fff" stroke="#e7e0d6" strokeWidth="1" />
    </g>
  ),
  partyHat: (
    <g transform="rotate(14 0 -50)">
      <path d="M-18 -48 L2 -96 L20 -48 Z" fill="#4f86a8" />
      <path d="M-11 -64 L13 -64 L16 -56 L-14 -56 Z M-5 -80 L8 -80 L10 -74 L-7 -74 Z" fill="#f0b429" />
      <circle cx="2" cy="-97" r="6" fill="#e5484d" />
      <path d="M-20 -48 Q2 -42 22 -48" stroke="#e5484d" strokeWidth="4" fill="none" strokeLinecap="round" />
    </g>
  ),
  crown: (
    <g>
      <path d="M-26 -46 L-30 -78 L-14 -62 L0 -84 L14 -62 L30 -78 L26 -46 Z" fill="#f0b429" stroke="#c48a0c" strokeWidth="2" strokeLinejoin="round" />
      <path d="M-26 -50 L26 -50" stroke="#c48a0c" strokeWidth="2" />
      <circle cx="0" cy="-60" r="4.5" fill="#e5484d" />
      <circle cx="-15" cy="-56" r="3" fill="#4f86a8" />
      <circle cx="15" cy="-56" r="3" fill="#4f86a8" />
    </g>
  ),
};

const ACCESSORIES = {
  bowtie: (
    <g>
      <path d="M0 50 L-20 40 L-20 60 Z M0 50 L20 40 L20 60 Z" fill="#d93a2b" />
      <path d="M-14 45 L-14 55 M14 45 L14 55" stroke="#a82a1f" strokeWidth="2" />
      <rect x="-5" y="45" width="10" height="10" rx="3" fill="#b9473a" />
    </g>
  ),
  glasses: (
    <g fill="none" stroke="#c9a36b" strokeWidth="2.8">
      <circle cx="-18" cy="-12" r="13" />
      <circle cx="18" cy="-12" r="13" />
      <path d="M-5 -13 Q0 -17 5 -13 M-31 -14 L-44 -18 M31 -14 L44 -18" />
    </g>
  ),
  sunglasses: (
    <g>
      <path d="M-34 -22 H-3 V-12 Q-4 0 -18 0 Q-32 0 -34 -12 Z M34 -22 H3 V-12 Q4 0 18 0 Q32 0 34 -12 Z" fill="#0b0b0d" stroke="#5b5b66" strokeWidth="2" />
      <path d="M-3 -18 H3 M-34 -20 L-45 -24 M34 -20 L45 -24" stroke="#5b5b66" strokeWidth="2.5" />
      <path d="M-28 -17 L-20 -17 M10 -17 L18 -17" stroke="#fff" strokeWidth="2" opacity=".5" strokeLinecap="round" />
    </g>
  ),
};

/** One outfit item on its own, for shop previews. */
export function OutfitIcon({ id, size = 48 }) {
  const art = HATS[id] ?? ACCESSORIES[id];
  const box = HATS[id] ? "-50 -100 100 64" : id === "bowtie" ? "-26 34 52 32" : "-48 -32 96 36";
  return (
    <svg viewBox={box} width={size} height={size} aria-hidden="true">
      {art}
    </svg>
  );
}

const Sparkle = ({ x, y, s }) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M0 -10 L2.5 -2.5 L10 0 L2.5 2.5 L0 10 L-2.5 2.5 L-10 0 L-2.5 -2.5 Z"
  />
);

export default function Buffalo({ mood = "idle", size = 96, className = "", outfit, bg }) {
  const userDoc = useUserDoc();
  const wear = outfit === undefined ? userDoc?.outfit : outfit;
  const background = bg ?? userDoc?.avatarColor ?? "#f6e5e1";
  const happy = mood === "happy" || mood === "cheer";
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`buffalo buffalo-${mood} ${className}`}
      role="img"
      aria-label="巴福柔"
    >
      <circle cx="100" cy="104" r="78" fill={background} />
      <g className="buffalo-head" transform={wear?.hat ? "translate(100 120) scale(1.02)" : "translate(100 108) scale(1.18)"}>
        {/* white sticker edge */}
        <g stroke="#fff" strokeWidth="12" strokeLinejoin="round">
          <Ears mood={mood} fill="#fff" />
          <path d={SKULL} fill="#fff" />
        </g>
        <Ears mood={mood} fill={SHADE} inner />
        <path d={SKULL} fill={FUR} />
        <ellipse cx="-16" cy="-38" rx="16" ry="7" fill="#fff" opacity=".09" transform="rotate(-12 -16 -38)" />
        <path d="M-6 -44 Q0 -40 6 -44" stroke="#33333b" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M-30 12 C-30 -2 -16 -2 0 -2 C16 -2 30 -2 30 12 C30 30 16 40 0 40 C-16 40 -30 30 -30 12 Z" fill={MUZZLE} />
        {happy && (
          <g fill="#ff8fa3" opacity=".35">
            <ellipse cx="-33" cy="8" rx="7" ry="4.5" />
            <ellipse cx="33" cy="8" rx="7" ry="4.5" />
          </g>
        )}
        <Eyes mood={mood} />
        <path d="M-12 6 C-12 -1 12 -1 12 6 C12 13 5 17 0 17 C-5 17 -12 13 -12 6 Z" fill="#050506" />
        <ellipse cx="-4" cy="3" rx="4" ry="2" fill="#6b6b76" />
        <path d="M0 17 V22" stroke="#050506" strokeWidth="2.4" />
        <Mouth mood={mood} />
        {mood === "sad" && <path d="M31 -6 Q27 4 31 7 Q35 4 31 -6 Z" fill="#8fd0ff" />}
        {wear?.acc && mood !== "sleep" && ACCESSORIES[wear.acc]}
        {wear?.acc === "bowtie" && mood === "sleep" && ACCESSORIES.bowtie}
        {wear?.hat && HATS[wear.hat]}
      </g>
      {mood === "sleep" && (
        <g fill="#7a706a" fontWeight="700" fontFamily="system-ui, sans-serif">
          <text x="150" y="50" fontSize="24">z</text>
          <text x="168" y="30" fontSize="17">z</text>
        </g>
      )}
      {mood === "think" && (
        <text x="160" y="46" fontSize="40" fontWeight="800" fill="#b9473a" fontFamily="system-ui, sans-serif">?</text>
      )}
      {mood === "cheer" && (
        <g fill="#f0b429">
          <Sparkle x={26} y={40} s={1.3} />
          <Sparkle x={176} y={30} s={1} />
          <Sparkle x={182} y={150} s={0.8} />
          <Sparkle x={20} y={160} s={0.7} />
        </g>
      )}
    </svg>
  );
}

/** The mascot with a speech bubble. */
export function BuffaloSays({ mood, size = 84, children }) {
  return (
    <div className="buffalo-says">
      <Buffalo mood={mood} size={size} />
      <div className="bubble">{children}</div>
    </div>
  );
}

const LINES = {
  correct: ["すごい！答對了！", "いいね！", "完璧！", "やった！就是這樣！", "上手！"],
  wrong: ["ドンマイ！下次一定可以", "沒關係，再記一次就好", "おしい！差一點", "一起再看一次吧"],
  finish: ["おつかれさま！", "今天也好努力！", "すごいね！又進步了！"],
};

export function buffaloLine(kind) {
  const list = LINES[kind];
  return list[Math.floor(Math.random() * list.length)];
}
