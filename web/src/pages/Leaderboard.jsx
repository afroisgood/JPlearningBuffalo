import { useEffect, useState } from "react";
import { useAuth } from "../lib/auth.jsx";
import { useUserDoc } from "../lib/userdoc.jsx";
import { loadLeaderboard } from "../lib/game.js";
import { currentStreak, weekKey } from "../lib/xp.js";
import Buffalo, { BuffaloSays } from "../components/Buffalo.jsx";
import ProfileForm from "../components/ProfileForm.jsx";
import Icon from "../components/Icon.jsx";


export default function Leaderboard() {
  const { user } = useAuth();
  const userDoc = useUserDoc();
  const [rows, setRows] = useState(null);
  const [tab, setTab] = useState("week");
  const [error, setError] = useState("");
  const joined = !!userDoc?.nickname;

  useEffect(() => {
    if (!joined) return;
    loadLeaderboard().then(setRows, () => setError("無法載入排行榜，請重新整理頁面。"));
  }, [joined, userDoc?.xp, userDoc?.nickname, userDoc?.avatarColor, userDoc?.outfit]);

  if (!userDoc) return <div className="spinner" />;

  if (!joined) {
    return (
      <>
        <h1>排行榜</h1>
        <BuffaloSays mood="think">先取一個暱稱，就能和大家比每週經驗值囉！</BuffaloSays>
        <section className="card"><ProfileForm userDoc={userDoc} submitLabel="加入排行榜" /></section>
      </>
    );
  }

  const week = weekKey();
  const score = (r) => (tab === "week" ? (r.xpWeekKey === week ? r.xpWeek : 0) : r.xp);
  const list = (rows ?? [])
    .map((r) => ({ ...r, score: score(r) }))
    .filter((r) => r.score > 0 || r.uid === user.uid)
    .sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname));

  return (
    <>
      <div className="page-head">
        <h1>排行榜</h1>
      </div>
      <div className="chips" role="tablist">
        <button className={`chip ${tab === "week" ? "active" : ""}`} onClick={() => setTab("week")}>本週</button>
        <button className={`chip ${tab === "all" ? "active" : ""}`} onClick={() => setTab("all")}>累積</button>
      </div>
      <p className="muted small">
        {tab === "week" ? "本週從週一 00:00（台灣時間）開始計算，每週一重新開始。" : "從開始使用到現在的總經驗值。"}
      </p>
      {error && <p className="error">{error}</p>}
      {!rows && !error && <div className="spinner" />}
      <ol className="ranking">
        {list.map((r, i) => (
          <li key={r.uid} className={r.uid === user.uid ? "me" : ""}>
            <span className={`rank ${i < 3 ? `top top-${i + 1}` : ""}`}>{i + 1}</span>
            <Buffalo size={44} bg={r.avatarColor} outfit={r.outfit ?? null} />
            <span className="rank-name">
              <span>
                {r.nickname}
                {r.uid === user.uid && <span className="muted small">（你）</span>}
              </span>
              <span className="muted small rank-streak"><Icon name="flame" size={10} className="ic-flame" /> {currentStreak(r)} 天</span>
            </span>
            <strong className="rank-xp">{r.score} XP</strong>
          </li>
        ))}
      </ol>
      {rows && list.length <= 1 && (
        <p className="muted small center">其他成員取好暱稱、開始闖關後，就會出現在這裡。</p>
      )}
    </>
  );
}
