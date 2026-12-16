import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deleteDoc, doc } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { useAuth } from "../lib/auth.jsx";
import { loadMistakes, MISTAKE_CLEAR_STREAK } from "../lib/game.js";
import { Ruby } from "../components/Furigana.jsx";
import { BuffaloSays } from "../components/Buffalo.jsx";

export default function Mistakes() {
  const { user } = useAuth();
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    loadMistakes(user.uid).then(setEntries, () => setError("無法載入錯題本，請重新整理頁面。"));
  }, [user.uid]);

  const remove = async (id) => {
    try {
      await deleteDoc(doc(db, "users", user.uid, "mistakes", id));
      setEntries((list) => list.filter((e) => e.id !== id));
    } catch {
      setError("刪除失敗，請再試一次。");
    }
  };

  if (error && !entries) return <p className="error">{error}</p>;
  if (!entries) return <div className="spinner" />;

  return (
    <>
      <div className="page-head">
        <h1>錯題本</h1>
        {entries.length > 0 && (
          <Link to="/practice" className="button primary">練習錯題</Link>
        )}
      </div>
      {entries.length === 0 ? (
        <BuffaloSays mood="happy">錯題本是空的！闖關時答錯的題目會自動收進來。</BuffaloSays>
      ) : (
        <p className="muted small">
          共 {entries.length} 題。每次練習 10 題，同一題連續答對 {MISTAKE_CLEAR_STREAK} 次就會移出錯題本。
        </p>
      )}
      {error && <p className="error">{error}</p>}
      <ul className="mistake-list">
        {entries.map((e) => {
          const q = e.question;
          return (
            <li key={e.id} className="mistake">
              <div className="mistake-main">
                <div className="muted small">{q.ask}</div>
                {q.prompt && <div className="mistake-prompt"><Ruby text={q.prompt} /></div>}
                <div className="mistake-answer">
                  答案：<span className="ja"><Ruby text={q.answer} /></span>
                </div>
                <div className="mistake-meta muted small">
                  {e.noteTitle && <Link to={`/notes/${e.noteId}`}>{e.noteTitle}</Link>}
                  <span>答錯 {e.wrongCount ?? 1} 次</span>
                  <span className="dots" aria-label={`已連續答對 ${e.correctStreak ?? 0} 次`}>
                    {Array.from({ length: MISTAKE_CLEAR_STREAK }, (_, i) => (
                      <span key={i} className={i < (e.correctStreak ?? 0) ? "dot on" : "dot"} />
                    ))}
                  </span>
                </div>
              </div>
              <button className="link-button danger small" onClick={() => remove(e.id)}>移除</button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
