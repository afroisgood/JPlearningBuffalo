import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, deleteDoc, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { useAuth } from "../lib/auth.jsx";
import { JLPT_LEVELS } from "../lib/constants.js";
import { dayKey, daysBetween } from "../lib/srs.js";

function dueLabel(card) {
  if (card.suspended) return "已暫停";
  if (card.state === "new") return "新卡";
  const days = daysBetween(dayKey(), dayKey(card.due.toDate()));
  if (days <= 0) return "今天";
  if (days === 1) return "明天";
  return `${days} 天後`;
}

export default function Cards() {
  const { user } = useAuth();
  const [cards, setCards] = useState(null);
  const [type, setType] = useState("all");
  const [level, setLevel] = useState("all");
  const [search, setSearch] = useState("");

  useEffect(
    () =>
      onSnapshot(collection(db, "users", user.uid, "cards"), (snap) =>
        setCards(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0) || a.order - b.order),
        ),
      ),
    [user.uid],
  );

  const ref = (id) => doc(db, "users", user.uid, "cards", id);
  const toggle = (c) => updateDoc(ref(c.id), { suspended: !c.suspended });
  const remove = (c) => {
    if (confirm(`刪除「${c.front}」這張卡片？`)) deleteDoc(ref(c.id));
  };

  const term = search.trim().toLowerCase();
  const shown = (cards ?? []).filter(
    (c) =>
      (type === "all" || c.type === type) &&
      (level === "all" || c.jlpt === level) &&
      (!term || [c.front, c.reading, c.meaning].some((s) => s?.toLowerCase().includes(term))),
  );

  return (
    <>
      <div className="page-head">
        <h1>單字卡</h1>
        <Link to="/review" className="button primary">開始複習</Link>
      </div>

      <div className="filters">
        <input
          type="search"
          className="search"
          placeholder="搜尋單字、讀音或意思"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="chips">
          {[["all", "全部"], ["vocab", "單字"], ["grammar", "文法"]].map(([v, l]) => (
            <button key={v} className={`chip ${type === v ? "active" : ""}`} onClick={() => setType(v)}>{l}</button>
          ))}
          <span className="chip-gap" />
          {["all", ...JLPT_LEVELS].map((l) => (
            <button key={l} className={`chip ${level === l ? "active" : ""}`} onClick={() => setLevel(l)}>
              {l === "all" ? "所有等級" : l}
            </button>
          ))}
        </div>
      </div>

      {cards === null && <div className="spinner" />}
      {cards?.length === 0 && (
        <div className="empty">
          <p>還沒有單字卡。</p>
          <p className="muted">筆記分析完成後，單字和文法會自動變成單字卡。</p>
        </div>
      )}
      {cards?.length > 0 && (
        <p className="muted small">共 {cards.length} 張，顯示 {shown.length} 張。不想複習的卡片可以暫停或刪除。</p>
      )}

      <ul className="card-list">
        {shown.map((c) => (
          <li key={c.id} className={c.suspended ? "suspended" : ""}>
            <div className="card-list-main">
              <div className="card-list-front ja">
                {c.type === "vocab" && c.reading && c.reading !== c.front ? (
                  <ruby>{c.front}<rp>(</rp><rt>{c.reading}</rt><rp>)</rp></ruby>
                ) : (
                  c.front
                )}
              </div>
              <div className="card-list-meaning">{c.meaning}</div>
              <div className="note-card-meta">
                <span className="tag light">{c.type === "vocab" ? "單字" : "文法"}</span>
                {c.jlpt && c.jlpt !== "不明" && <span className={`level level-${c.jlpt}`}>{c.jlpt}</span>}
                <span>{dueLabel(c)}</span>
                <Link to={`/notes/${c.noteId}`}>{c.noteTitle || "筆記"}</Link>
              </div>
            </div>
            <div className="card-list-actions">
              <button className="link-button" onClick={() => toggle(c)}>{c.suspended ? "恢復" : "暫停"}</button>
              <button className="link-button danger" onClick={() => remove(c)}>刪除</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
