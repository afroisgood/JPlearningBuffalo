import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth.jsx";
import { useUserDoc } from "../lib/userdoc.jsx";
import { buy, pullGacha, wear } from "../lib/game.js";
import { doubleXpActive, GACHA_OUTFITS, ITEMS, OUTFITS } from "../lib/economy.js";
import Buffalo, { OutfitIcon } from "../components/Buffalo.jsx";
import Gacha from "../components/Gacha.jsx";
import SoundToggle from "../components/SoundToggle.jsx";
import Icon, { Bones, Medal } from "../components/Icon.jsx";

/** "mm:ss" left on a running double-XP card. */
export function useCountdown(until) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  const left = Math.max(0, (until ?? 0) - now);
  if (!left) return null;
  const s = Math.ceil(left / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function Shop() {
  const { user } = useAuth();
  const userDoc = useUserDoc();
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const left = useCountdown(userDoc?.doubleXpUntil);

  if (!userDoc) return <div className="spinner" />;
  const bones = userDoc.bones ?? 0;

  const run = async (id, action, done) => {
    setBusy(id);
    setMessage(null);
    try {
      await action();
      if (done) setMessage({ ok: true, text: done });
    } catch (e) {
      setMessage({ ok: false, text: e.message || "沒有成功，請檢查網路後再試。" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>骨頭商店</h1>
        <span className="shop-head-right">
          <SoundToggle />
          <span className="bone-balance" data-testid="bones"><Bones size={18}>{bones}</Bones></span>
        </span>
      </div>
      <p className="muted small">過關、達成每日目標、拿到徽章都能得到骨頭。</p>

      <h2 className="section-title">ガチャガチャ <span className="muted small">扭蛋機</span></h2>
      <Gacha bones={bones} outfit={userDoc.outfit} pull={() => pullGacha(user.uid)} />

      {message && <p className={message.ok ? "ok-text" : "error"} role="status">{message.text}</p>}

      <h2 className="section-title">道具</h2>
      <ul className="shop-list">
        {ITEMS.map((item) => {
          const have = userDoc.inventory?.[item.id] ?? 0;
          const full = item.max > 0 && have >= item.max;
          const active = item.id === "doubleXp" && doubleXpActive(userDoc);
          return (
            <li key={item.id} className="shop-item">
              <Medal icon={item.icon} tier={2} size={52} />
              <div className="shop-body">
                <strong>{item.name}</strong>
                <span className="muted small">{item.desc}</span>
                {item.max > 0 && <span className="small">目前持有 {have} / {item.max}</span>}
                {active && left && <span className="small active-timer"><Icon name="bolt" size={10} /> 雙倍中，剩 {left}</span>}
              </div>
              <button
                className="button small price"
                disabled={full || bones < item.price || busy === item.id}
                onClick={() => run(item.id, () => buy(user.uid, item.id), `買到「${item.name}」了！`)}
              >
                {full ? "已滿" : <Bones>{item.price}</Bones>}
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className="section-title">巴福柔的服裝</h2>
      <div className="wardrobe-preview">
        <Buffalo mood="happy" size={120} />
        <span className="muted small">帽子和配件各可以穿一件</span>
      </div>
      <ul className="outfit-grid">
        {OUTFITS.map((o) => {
          const owned = !!userDoc.owned?.[o.id];
          const worn = userDoc.outfit?.[o.slot] === o.id;
          return (
            <li key={o.id} className={`outfit ${worn ? "worn" : ""}`}>
              <OutfitIcon id={o.id} size={56} />
              <span className="outfit-name">{o.name}</span>
              {!owned ? (
                <button
                  className="button small price"
                  disabled={bones < o.price || busy === o.id}
                  onClick={() => run(o.id, () => buy(user.uid, o.id), `巴福柔穿上「${o.name}」了！`)}
                >
                  <Bones>{o.price}</Bones>
                </button>
              ) : (
                <button
                  className={`button small ${worn ? "" : "primary"}`}
                  disabled={busy === o.id}
                  onClick={() => run(o.id, () => wear(user.uid, o.slot, worn ? null : o.id))}
                >
                  {worn ? "脫下" : "穿上"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <h2 className="section-title">扭蛋限定 <span className="muted small">{GACHA_OUTFITS.filter((o) => userDoc.owned?.[o.id]).length} / {GACHA_OUTFITS.length}</span></h2>
      <ul className="outfit-grid">
        {GACHA_OUTFITS.map((o) => {
          const owned = !!userDoc.owned?.[o.id];
          const worn = userDoc.outfit?.[o.slot] === o.id;
          return (
            <li key={o.id} className={`outfit gacha-outfit ${worn ? "worn" : ""} ${owned ? "" : "unknown"}`}>
              <span className={`outfit-stars r${o.rarity}`} aria-label={`${o.rarity} 星`}>{Array.from({ length: o.rarity }, (_, i) => <Icon key={i} name="star" size={9} />)}</span>
              <OutfitIcon id={o.id} size={56} />
              <span className="outfit-name">{owned ? o.name : "？？？"}</span>
              {owned ? (
                <button
                  className={`button small ${worn ? "" : "primary"}`}
                  disabled={busy === o.id}
                  onClick={() => run(o.id, () => wear(user.uid, o.slot, worn ? null : o.id))}
                >
                  {worn ? "脫下" : "穿上"}
                </button>
              ) : (
                <span className="muted small">從扭蛋抽</span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
