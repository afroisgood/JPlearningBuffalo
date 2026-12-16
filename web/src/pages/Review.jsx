import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth.jsx";
import { answerCard, loadToday } from "../lib/cards.js";
import { earnXp } from "../lib/game.js";
import { XP } from "../lib/xp.js";
import { intervalLabel, RATINGS } from "../lib/srs.js";
import { Ruby } from "../components/Furigana.jsx";
import Buffalo from "../components/Buffalo.jsx";

const RATING_LABEL = { again: "忘記", hard: "困難", good: "記得", easy: "簡單" };
// A forgotten card comes back after this many other cards.
const REQUEUE_GAP = 3;

function CardFace({ card, revealed }) {
  const isVocab = card.type === "vocab";
  return (
    <div className={`flashcard ${revealed ? "revealed" : ""}`}>
      <div className="flashcard-meta">
        <span className="tag">{isVocab ? "單字" : "文法"}</span>
        {card.jlpt && card.jlpt !== "不明" && <span className={`level level-${card.jlpt}`}>{card.jlpt}</span>}
        {card.state === "new" && <span className="status">新卡</span>}
      </div>

      <div className="flashcard-front ja">{card.front}</div>

      {revealed && (
        <div className="flashcard-back">
          {isVocab && card.reading && card.reading !== card.front && (
            <div className="flashcard-reading ja">{card.reading}</div>
          )}
          <div className="flashcard-meaning">{card.meaning}</div>
          {isVocab && card.partOfSpeech && <div className="muted small">{card.partOfSpeech}</div>}
          {!isVocab && card.connection && (
            <p><span className="label">接續</span>{card.connection}</p>
          )}
          {!isVocab && card.example && (
            <div className="flashcard-example">
              <div className="ja"><Ruby text={card.example} /></div>
              <div className="muted">{card.exampleZh}</div>
            </div>
          )}
          <Link to={`/notes/${card.noteId}`} className="flashcard-source">出自：{card.noteTitle || "筆記"}</Link>
        </div>
      )}
    </div>
  );
}

export default function Review() {
  const { user } = useAuth();
  const [queue, setQueue] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [streak, setStreak] = useState(null);
  const [answered, setAnswered] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    loadToday(user.uid).then(
      ({ due, newCards }) => {
        const q = [...due, ...newCards];
        setQueue(q);
        setTotal(q.length);
      },
      () => setError("無法載入單字卡，請重新整理頁面。"),
    );
  }, [user.uid]);

  const card = queue?.[0];

  const answer = useCallback(
    async (rating) => {
      if (!card || saving) return;
      setSaving(true);
      setError("");
      try {
        const updated = await answerCard(user.uid, card, rating);
        const { streak: s } = await earnXp(user.uid, XP.card, { stats: { cards: 1 } });
        setStreak(s);
        setQueue((q) => {
          const rest = q.slice(1);
          if (rating !== "again") return rest;
          const at = Math.min(REQUEUE_GAP, rest.length);
          return [...rest.slice(0, at), updated, ...rest.slice(at)];
        });
        if (rating !== "again") setDone((n) => n + 1);
        setAnswered((n) => n + 1);
        setRevealed(false);
      } catch {
        setError("儲存失敗，請檢查網路後再按一次。");
      } finally {
        setSaving(false);
      }
    },
    [card, saving, user.uid],
  );

  // Keyboard: space shows the answer, 1–4 rate it.
  useEffect(() => {
    const onKey = (e) => {
      if (!card || e.target.closest?.("input, textarea")) return;
      if (!revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ["1", "2", "3", "4"].includes(e.key)) {
        answer(RATINGS[Number(e.key) - 1]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, revealed, answer]);

  if (error && !queue) return <p className="error">{error}</p>;
  if (!queue) return <div className="spinner" />;

  if (total === 0) {
    return (
      <div className="empty">
        <Buffalo mood="happy" size={120} />
        <p>今天沒有要複習的單字卡。</p>
        <p className="muted">上傳新的筆記，分析完成後單字和文法會自動加入。</p>
        <Link to="/" className="button">回到學習路線</Link>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="empty">
        <Buffalo mood="cheer" size={140} />
        <h2>今天的複習完成了！</h2>
        <p>複習了 {done} 張卡片{streak ? `，已連續學習 ${streak} 天` : ""}。</p>
        <p className="xp-gain">+{answered * XP.card} XP</p>
        <div className="row-buttons">
          <Link to="/" className="button primary">回到學習路線</Link>
          <Link to="/cards" className="button">查看單字卡</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="review">
      <div className="review-head">
        <Link to="/" className="back">← 學習</Link>
        <span className="muted small">{done} / {total}</span>
      </div>
      <div className="progress"><div style={{ width: `${(done / total) * 100}%` }} /></div>

      <CardFace card={card} revealed={revealed} />

      {error && <p className="error">{error}</p>}

      {!revealed ? (
        <button className="button primary block big-action" onClick={() => setRevealed(true)}>
          顯示答案
        </button>
      ) : (
        <div className="ratings">
          {RATINGS.map((r, i) => (
            <button key={r} className={`rating rating-${r}`} onClick={() => answer(r)} disabled={saving}>
              <span className="rating-label">{RATING_LABEL[r]}</span>
              <span className="rating-when">{intervalLabel(card, r)}</span>
              <span className="rating-key">{i + 1}</span>
            </button>
          ))}
        </div>
      )}
      <p className="muted small center hint">先在心裡回想讀音和意思，再按「顯示答案」。</p>
    </div>
  );
}
