import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { currentStreak, loadToday } from "../lib/cards.js";

/** Home-page summary of today's review. `refreshKey` reloads it when notes change. */
export default function TodayPanel({ uid, refreshKey }) {
  const [today, setToday] = useState(null);
  const [userDoc, setUserDoc] = useState(null);

  useEffect(() => onSnapshot(doc(db, "users", uid), (s) => setUserDoc(s.data() ?? {})), [uid]);
  useEffect(() => {
    loadToday(uid).then(setToday, () => setToday(null));
  }, [uid, refreshKey]);

  if (!today) return <section className="today skeleton" />;

  const dueCount = today.due.length;
  const newCount = today.newCards.length;
  const streak = currentStreak(userDoc);
  const studiedToday = userDoc?.lastStudyDate && dueCount + newCount === 0;
  const noCards = dueCount + today.newTotal === 0 && !userDoc?.lastStudyDate;

  return (
    <section className="today">
      <div className="today-main">
        <div className="today-title">今日複習</div>
        {noCards ? (
          <p className="muted small">筆記分析完成後，單字和文法會自動變成單字卡。</p>
        ) : (
          <div className="today-counts">
            <div><strong>{dueCount}</strong><span>待複習</span></div>
            <div><strong>{newCount}</strong><span>新卡</span></div>
            <div><strong>{streak}</strong><span>連續天數</span></div>
          </div>
        )}
      </div>
      <div className="today-actions">
        {dueCount + newCount > 0 ? (
          <Link to="/review" className="button primary">開始複習</Link>
        ) : (
          !noCards && <span className="today-done">{studiedToday ? "✓ 今天完成了" : "今天沒有要複習的卡片"}</span>
        )}
        {!noCards && <Link to="/cards" className="link-button small">管理單字卡</Link>}
      </div>
    </section>
  );
}
