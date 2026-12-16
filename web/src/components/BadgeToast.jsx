import { useEffect, useRef, useState } from "react";
import { useUserDoc } from "../lib/userdoc.jsx";
import { BADGES } from "../lib/economy.js";
import { Bones, Medal } from "./Icon.jsx";

/**
 * Pops up when a new badge arrives in the user document. Lessons show their
 * own badge list, so `quiet` only updates what has been seen.
 */
export default function BadgeToast({ quiet }) {
  const userDoc = useUserDoc();
  const seen = useRef(null);
  const [shown, setShown] = useState([]);

  useEffect(() => {
    if (!userDoc) return;
    const ids = Object.keys(userDoc.badges ?? {});
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const fresh = ids.filter((id) => !seen.current.has(id));
    fresh.forEach((id) => seen.current.add(id));
    if (fresh.length && !quiet) setShown((s) => [...s, ...BADGES.filter((b) => fresh.includes(b.id))]);
  }, [userDoc, quiet]);

  useEffect(() => {
    if (!shown.length) return;
    const t = setTimeout(() => setShown((s) => s.slice(1)), 4000);
    return () => clearTimeout(t);
  }, [shown]);

  const b = shown[0];
  if (!b) return null;
  return (
    <div className="toast" role="status" onClick={() => setShown((s) => s.slice(1))}>
      <Medal icon={b.icon} tier={b.tier} size={44} />
      <span>
        <strong>獲得徽章「{b.name}」</strong>
        <span className="small">{b.desc}　<Bones>+{b.bones}</Bones></span>
      </span>
    </div>
  );
}
