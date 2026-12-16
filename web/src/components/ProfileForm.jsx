import { useState } from "react";
import { useAuth } from "../lib/auth.jsx";
import { saveProfile } from "../lib/game.js";
import { AVATAR_COLORS } from "../lib/economy.js";
import Buffalo from "./Buffalo.jsx";

/** Nickname and avatar colour, shown on the leaderboard. */
export default function ProfileForm({ userDoc, onDone, submitLabel = "儲存" }) {
  const { user } = useAuth();
  const [nickname, setNickname] = useState(userDoc?.nickname ?? "");
  const [color, setColor] = useState(userDoc?.avatarColor ?? AVATAR_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await saveProfile(user.uid, { nickname, avatarColor: color });
      onDone?.();
    } catch (err) {
      setError(err.message || "儲存失敗，請再試一次。");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="profile-form" onSubmit={submit}>
      <Buffalo size={88} bg={color} />
      <div className="profile-fields">
        <label className="field">
          暱稱（排行榜上顯示，不會顯示 Google 名稱）
          <input value={nickname} maxLength={20} onChange={(e) => setNickname(e.target.value)} placeholder="1–12 個字" />
        </label>
        <div className="color-row" role="radiogroup" aria-label="頭像底色">
          {AVATAR_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={c === color}
              aria-label={`底色 ${c}`}
              className={`color-dot ${c === color ? "active" : ""}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
        {error && <p className="error small">{error}</p>}
        <button className="button primary" disabled={saving}>{submitLabel}</button>
      </div>
    </form>
  );
}
