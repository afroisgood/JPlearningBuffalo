// 巴福柔 (Buffalo), the black-dog mascot. Placeholder drawing until it is
// redrawn from photos of the real dog.
//
// mood: "idle" | "happy" | "cheer" | "sad" | "sleep" | "think"

const FUR = "#1f1f23";
const FUR_DARK = "#121214";
const MUZZLE = "#3b3b42";

function Eyes({ mood }) {
  if (mood === "happy" || mood === "cheer") {
    return (
      <g stroke="#fff" strokeWidth="4.5" strokeLinecap="round" fill="none">
        <path d="M70 80 Q80 68 90 80" />
        <path d="M110 80 Q120 68 130 80" />
      </g>
    );
  }
  if (mood === "sleep") {
    return (
      <g stroke="#9a9aa3" strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M70 78 Q80 86 90 78" />
        <path d="M110 78 Q120 86 130 78" />
      </g>
    );
  }
  const look = mood === "think" ? -3 : 0;
  return (
    <g>
      {[80, 120].map((x) => (
        <g key={x}>
          <circle cx={x} cy="78" r="10" fill="#fff" />
          <circle cx={x + look} cy={mood === "sad" ? 81 : 79 + (mood === "think" ? -3 : 0)} r="6.5" fill="#111" />
          <circle cx={x + look + 2.5} cy={mood === "think" ? 73 : 76} r="2.4" fill="#fff" />
        </g>
      ))}
      {mood === "sad" && (
        <g fill={FUR}>
          <path d="M67 76 L93 68 L93 60 L67 60 Z" />
          <path d="M133 76 L107 68 L107 60 L133 60 Z" />
        </g>
      )}
    </g>
  );
}

function Mouth({ mood }) {
  if (mood === "happy" || mood === "cheer") {
    return (
      <g>
        <path d="M88 101 Q100 122 112 101 Z" fill="#6e1d28" />
        <path d="M93 108 Q100 120 107 108 Q100 104 93 108 Z" fill="#ff7d92" />
      </g>
    );
  }
  if (mood === "sad") {
    return <path d="M90 110 Q100 101 110 110" stroke="#111" strokeWidth="3" fill="none" strokeLinecap="round" />;
  }
  if (mood === "sleep") {
    return <ellipse cx="100" cy="106" rx="3.5" ry="2.5" fill="#111" />;
  }
  return (
    <path
      d="M90 102 Q95 109 100 103 Q105 109 110 102"
      stroke="#111"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
  );
}

export default function Buffalo({ mood = "idle", size = 96, className = "" }) {
  const cheer = mood === "cheer";
  const earTilt = mood === "sad" || mood === "sleep" ? 32 : mood === "happy" || cheer ? 8 : 18;
  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`buffalo buffalo-${mood} ${className}`}
      role="img"
      aria-label="巴福柔"
    >
      {/* tail */}
      <path className="buffalo-tail" d="M138 160 Q172 150 166 112" stroke={FUR} strokeWidth="13" fill="none" strokeLinecap="round" />
      {/* body */}
      <ellipse cx="100" cy="154" rx="46" ry="40" fill={FUR} />
      <ellipse cx="100" cy="160" rx="24" ry="26" fill="#2b2b31" />
      {/* paws */}
      {cheer ? (
        <g fill="#2b2b31">
          <ellipse cx="48" cy="118" rx="12" ry="15" transform="rotate(-25 48 118)" />
          <ellipse cx="152" cy="118" rx="12" ry="15" transform="rotate(25 152 118)" />
        </g>
      ) : (
        <g fill="#2b2b31">
          <ellipse cx="80" cy="188" rx="14" ry="9" />
          <ellipse cx="120" cy="188" rx="14" ry="9" />
        </g>
      )}
      {/* collar and tag */}
      <path d="M62 118 Q100 136 138 118 L136 128 Q100 146 64 128 Z" fill="#b9473a" />
      <circle cx="100" cy="139" r="7" fill="#f0c043" stroke="#c99a1f" strokeWidth="1.5" />
      {/* ears (behind the head edge) */}
      <ellipse cx="54" cy="74" rx="15" ry="32" fill={FUR_DARK} transform={`rotate(${earTilt} 54 50)`} />
      <ellipse cx="146" cy="74" rx="15" ry="32" fill={FUR_DARK} transform={`rotate(${-earTilt} 146 50)`} />
      {/* head */}
      <ellipse cx="100" cy="82" rx="48" ry="43" fill={FUR} />
      <ellipse cx="100" cy="101" rx="24" ry="17" fill={MUZZLE} />
      {(mood === "happy" || cheer) && (
        <g fill="#ff8fa3" opacity="0.45">
          <ellipse cx="66" cy="97" rx="8" ry="5" />
          <ellipse cx="134" cy="97" rx="8" ry="5" />
        </g>
      )}
      <Eyes mood={mood} />
      <ellipse cx="100" cy="93" rx="9" ry="6.5" fill="#050506" />
      <ellipse cx="97" cy="91" rx="3" ry="1.8" fill="#6b6b75" />
      <Mouth mood={mood} />
      {mood === "sad" && <path d="M131 86 Q127 95 131 98 Q135 95 131 86 Z" fill="#8fd0ff" />}
      {mood === "sleep" && (
        <g fill="#7a706a" fontWeight="700" fontFamily="system-ui, sans-serif">
          <text x="150" y="42" fontSize="22">z</text>
          <text x="166" y="24" fontSize="16">z</text>
        </g>
      )}
      {mood === "think" && (
        <text x="152" y="40" fontSize="34" fontWeight="800" fill="#b9473a" fontFamily="system-ui, sans-serif">?</text>
      )}
      {cheer && (
        <g fill="#f0c043">
          <path d="M30 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" />
          <path d="M166 26 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3z" />
          <path d="M172 78 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" />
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
