// The capsule machine (ガチャガチャ): turn the handle with bones, a capsule
// drops out and opens to show a gacha-only outfit for 巴福柔.

import { useEffect, useRef, useState } from "react";
import Buffalo, { OutfitIcon } from "./Buffalo.jsx";
import { GACHA_ODDS, GACHA_PRICE, GACHA_REFUND } from "../lib/economy.js";
import { play } from "../lib/sound.js";
import Icon, { Bones } from "./Icon.jsx";

export const CAPSULE = { 1: "#2a8c82", 2: "#e8a93b", 3: "#d23c2a" };
const stars = (n) => Array.from({ length: n }, (_, i) => <Icon key={i} name="star" size={9} />);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const QUICK = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Capsule({ color, size = 40, className = "" }) {
  return (
    <svg className={`capsule ${className}`} viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <g className="capsule-top">
        <path d="M4 20a16 16 0 0 1 32 0z" fill="#fffaf0" fillOpacity="0.85" stroke="#1d2a4a" strokeWidth="2.5" />
        <path d="M11 13a9 9 0 0 1 6-4" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
      <g className="capsule-bottom">
        <path d="M4 20a16 16 0 0 0 32 0z" fill={color} stroke="#1d2a4a" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

function Machine({ phase, color }) {
  // Capsules resting in the dome: [x, y, colour]
  const inside = [
    [70, 92, CAPSULE[1]], [96, 96, CAPSULE[2]], [122, 92, CAPSULE[1]], [83, 72, CAPSULE[3]],
    [110, 74, CAPSULE[1]], [96, 52, CAPSULE[2]], [128, 66, CAPSULE[1]], [64, 68, CAPSULE[2]],
  ];
  return (
    <svg className={`gacha-machine phase-${phase}`} viewBox="0 0 192 250" width="192" height="250" aria-hidden="true">
      {/* dome */}
      <circle cx="96" cy="78" r="62" fill="#e9f4f2" stroke="#1d2a4a" strokeWidth="4" />
      <g className="gacha-inside">
        {inside.map(([x, y, c], i) => (
          <g key={i} transform={`translate(${x - 13} ${y - 13}) rotate(${(i * 47) % 180} 13 13)`}>
            <path d="M1 13a12 12 0 0 1 24 0z" fill="#fffaf0" stroke="#1d2a4a" strokeWidth="2" />
            <path d="M1 13a12 12 0 0 0 24 0z" fill={c} stroke="#1d2a4a" strokeWidth="2" />
          </g>
        ))}
      </g>
      <path d="M58 46a50 50 0 0 1 30-18" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
      {/* body */}
      <rect x="36" y="128" width="120" height="104" rx="8" fill="#d23c2a" stroke="#1d2a4a" strokeWidth="4" />
      <rect x="48" y="138" width="96" height="22" rx="3" fill="#e8a93b" stroke="#1d2a4a" strokeWidth="2.5" />
      <text x="96" y="155" textAnchor="middle" fontSize="15" fill="#1d2a4a" fontFamily="'Dela Gothic One', sans-serif">ガチャガチャ</text>
      {/* coin slot */}
      <rect x="120" y="170" width="22" height="30" rx="3" fill="#fffaf0" stroke="#1d2a4a" strokeWidth="2.5" />
      <rect x="129" y="175" width="4" height="12" rx="1" fill="#1d2a4a" />
      <text x="131" y="196" textAnchor="middle" fontSize="8" fontWeight="800" fill="#1d2a4a">{GACHA_PRICE}</text>
      {/* handle */}
      <g className="gacha-handle">
        <circle cx="80" cy="185" r="19" fill="#fffaf0" stroke="#1d2a4a" strokeWidth="3" />
        <rect x="64" y="181" width="32" height="8" rx="4" fill="#1d2a4a" />
      </g>
      {/* chute */}
      <rect x="62" y="210" width="40" height="18" rx="4" fill="#1d2a4a" />
      {(phase === "drop" || phase === "open") && (
        <g className="gacha-drop">
          <g transform="translate(66 202)">
            <path d="M2 14a14 14 0 0 1 28 0z" fill="#fffaf0" stroke="#1d2a4a" strokeWidth="2.5" />
            <path d="M2 14a14 14 0 0 0 28 0z" fill={color} stroke="#1d2a4a" strokeWidth="2.5" />
          </g>
        </g>
      )}
    </svg>
  );
}

function Reveal({ result, outfit, onAgain, onClose, canAgain }) {
  const { item, repeat } = result;
  const color = CAPSULE[item.rarity];
  return (
    <div className="gacha-reveal-backdrop" role="dialog" aria-modal="true" aria-label="扭蛋結果">
      <div className={`gacha-reveal rarity-${item.rarity}`} data-testid="gacha-result" data-item={item.id} data-repeat={repeat ? "true" : undefined}>
        <div className="gacha-rays" aria-hidden="true" />
        <Capsule color={color} size={120} className="opening" />
        <div className="gacha-prize">
          <div className="gacha-stars" aria-label={`${item.rarity} 星`}>{stars(item.rarity)}</div>
          {repeat ? (
            <OutfitIcon id={item.id} size={96} />
          ) : (
            <Buffalo mood="cheer" size={140} outfit={{ ...outfit, [item.slot]: item.id }} />
          )}
          <strong className="gacha-name">{item.name}</strong>
          {repeat ? (
            <span className="muted small">已經有了，換回 {GACHA_REFUND} 根骨頭</span>
          ) : (
            <span className="gacha-new">NEW! 巴福柔已經穿上了</span>
          )}
        </div>
        <div className="gacha-actions">
          <button className="button" onClick={onClose}>好</button>
          <button className="button primary" onClick={onAgain} disabled={!canAgain}>再轉一次 <Bones>{GACHA_PRICE}</Bones></button>
        </div>
      </div>
    </div>
  );
}

/** `pull()` resolves to { item, repeat } or throws with a message. */
export default function Gacha({ bones, outfit, pull }) {
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const turn = async () => {
    if (phase === "turn" || phase === "drop") return;
    setResult(null);
    setError("");
    setPhase("turn");
    play("crank");
    let r;
    try {
      [r] = await Promise.all([pull(), wait(QUICK ? 0 : 900)]);
    } catch (e) {
      if (live.current) {
        setError(e.message || "沒有成功，請檢查網路後再試。");
        setPhase("idle");
      }
      return;
    }
    if (!live.current) return;
    setResult(r);
    setPhase("drop");
    play("drop");
    await wait(QUICK ? 0 : 750);
    if (!live.current) return;
    setPhase("open");
    play(`reveal${r.item.rarity}`);
  };

  const busy = phase === "turn" || phase === "drop";
  return (
    <section className="gacha card">
      <div className="gacha-stage">
        <Machine phase={phase} color={result ? CAPSULE[result.item.rarity] : CAPSULE[1]} />
        <div className="gacha-side">
          <p className="gacha-pitch">轉一次扭蛋，抽出<strong>扭蛋限定</strong>的服裝！</p>
          <ul className="gacha-odds small">
            {[1, 2, 3].map((r) => (
              <li key={r}>
                <span className="gacha-dot" style={{ background: CAPSULE[r] }} />
                <span className="gacha-stars-small">{stars(r)}</span> {Math.round(GACHA_ODDS[r] * 100)}%
              </li>
            ))}
          </ul>
          <p className="muted small">抽到已經有的服裝，會換回 {GACHA_REFUND} 根骨頭。</p>
          <button
            className="button primary gacha-pull"
            onClick={turn}
            disabled={busy || bones < GACHA_PRICE}
            data-testid="gacha-pull"
          >
            {busy ? "轉動中…" : <>轉一次 <Bones>{GACHA_PRICE}</Bones></>}
          </button>
          {error && <p className="error small" role="status">{error}</p>}
        </div>
      </div>
      {phase === "open" && result && (
        <Reveal
          result={result}
          outfit={outfit}
          canAgain={bones >= GACHA_PRICE}
          onClose={() => setPhase("idle")}
          onAgain={turn}
        />
      )}
    </section>
  );
}
