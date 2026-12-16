import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { collection, getCountFromServer, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { useAuth } from "../lib/auth.jsx";
import { useUserDoc } from "../lib/userdoc.jsx";
import { ensureCards, loadToday } from "../lib/cards.js";
import { buildPool, unitLevels } from "../lib/lessons.js";
import { stampContext, stationStamps } from "../lib/stamps.js";
import { checkBadges, levelDone, levelPerfect, setDailyGoal } from "../lib/game.js";
import { doubleXpActive, newBadges } from "../lib/economy.js";
import { useCountdown } from "./Shop.jsx";
import { currentStreak, DAILY_GOALS, goalOf, todayXp } from "../lib/xp.js";
import { addDays, dayKey } from "../lib/srs.js";
import { STATUS_LABEL } from "../lib/constants.js";
import Buffalo, { BuffaloSays } from "../components/Buffalo.jsx";
import Icon, { Train } from "../components/Icon.jsx";

const LEVEL_ICON = { vocab: "あ", grammar: "文", quiz: "合" };

function StatsBar({ uid, userDoc }) {
  const [editing, setEditing] = useState(false);
  const xp = todayXp(userDoc);
  const goal = goalOf(userDoc);
  const streak = currentStreak(userDoc);
  const left = useCountdown(doubleXpActive(userDoc) ? userDoc.doubleXpUntil : null);
  const freezes = userDoc.inventory?.streakFreeze ?? 0;
  return (
    <section className="stats">
      <div className={`stat-streak ${streak ? "lit" : ""}`} title="連續學習天數">
        <Icon name="flame" size={18} className="stat-icon" />
        <strong>{streak}</strong>
        <span className="small">天</span>
        {freezes > 0 && (
          <span className="small stat-freeze" title="連勝保護">
            <Icon name="snow" size={14} />
            {freezes}
          </span>
        )}
      </div>
      <Link to="/shop" className="stat-bones" title="骨頭" data-testid="home-bones">
        <Icon name="bone" size={18} /> <strong>{userDoc.bones ?? 0}</strong>
      </Link>
      <button className="stat-goal ticket" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
        <span className="ticket-main">
          <span className="stat-goal-text">
            <span className="retro-title">今日の目標</span>
            <span className="ticket-stamp">本日限り有効</span>
          </span>
          <span className="meter segmented">
            <span style={{ width: `${Math.min(100, (xp / goal) * 100)}%` }} />
          </span>
          {left ? (
            <span className="active-timer small">
              <Icon name="bolt" size={14} /> 雙倍經驗中 {left}
            </span>
          ) : (
            <span className="ticket-no">學習線 ・ 1 日乘車券 ・ 點一下改目標</span>
          )}
        </span>
        <span className="ticket-side">
          <strong>{Math.min(xp, goal)}</strong>
          <span>/ {goal} XP</span>
        </span>
      </button>
      {editing && (
        <div className="goal-picker">
          <span className="muted small">每天想拿多少 XP？</span>
          <div className="chips">
            {DAILY_GOALS.map((g) => (
              <button
                key={g}
                className={`chip ${g === goal ? "active" : ""}`}
                onClick={() => {
                  setDailyGoal(uid, g).catch(() => {});
                  setEditing(false);
                }}
              >
                {g} XP
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function Greeting({ userDoc }) {
  const today = dayKey();
  const xp = todayXp(userDoc, today);
  const goal = goalOf(userDoc);
  const last = userDoc.lastStudyDate;
  const streak = currentStreak(userDoc, today);

  let mood = "idle";
  let text;
  if (userDoc.freezeUsed?.on === today && last !== today) {
    mood = "happy";
    text = `你昨天沒來，我幫你用了 ${userDoc.freezeUsed.days} 個連勝保護 🧊 連續 ${streak} 天還在！今天要練習喔～`;
  } else if (!last) {
    text = "はじめまして！我是巴福柔，陪你一起學日文 🐾";
  } else if (xp >= goal) {
    mood = "happy";
    text = "今天的目標達成了！明天也要來喔～";
  } else if (last !== today && last !== addDays(today, -1)) {
    mood = "sleep";
    text = "好久不見……我等你好久了。今天練習一下吧？";
  } else if (last !== today) {
    mood = "think";
    text = `今天還沒練習喔！別讓 ${streak} 天的連續紀錄斷掉～`;
  } else {
    text = `再 ${goal - xp} XP 就達成今天的目標，がんばって！`;
  }
  return <BuffaloSays mood={mood}>{text}</BuffaloSays>;
}

function ReviewTiles({ uid, refreshKey, studied }) {
  const [today, setToday] = useState(null);
  const [mistakes, setMistakes] = useState(null);
  useEffect(() => {
    loadToday(uid).then(setToday, () => setToday(null));
    getCountFromServer(collection(db, "users", uid, "mistakes")).then(
      (s) => setMistakes(s.data().count),
      () => setMistakes(null),
    );
  }, [uid, refreshKey]);

  const cardCount = today ? today.due.length + today.newCards.length : null;
  return (
    <section className="tiles">
      <Link to="/review" className="tile tile-cards">
        <Icon name="cards" size={26} className="tile-icon" />
        <span className="tile-body">
          <strong>單字卡複習</strong>
          <span className="muted small">
            {cardCount === null
              ? "…"
              : cardCount
                ? `今天 ${cardCount} 張`
                : today.newTotal + today.due.length === 0 && !studied
                  ? "還沒有卡片"
                  : "今天完成了 ✓"}
          </span>
        </span>
      </Link>
      <Link to="/mistakes" className="tile tile-mistakes">
        <Icon name="mistakes" size={26} className="tile-icon" />
        <span className="tile-body">
          <strong>錯題本</strong>
          <span className="muted small">
            {mistakes === null ? "…" : mistakes ? `${mistakes} 題待練習` : "目前沒有錯題"}
          </span>
        </span>
      </Link>
    </section>
  );
}

function Unit({ index, note, levels, userDoc, current }) {
  const title = note.title || note.analysis?.title || "（未命名筆記）";
  const finished = levels.length > 0 && levels.every((l) => levelDone(userDoc, note.id, l.key));
  return (
    <section className={`unit ${finished ? "finished" : ""}`} id={`unit-${note.id}`}>
      <header className="unit-banner">
        <div className="unit-label">
          第 {index + 1} 單元
          {note.jlptLevels?.map((l) => <span key={l} className={`level level-${l}`}>{l}</span>)}
          <span className="unit-no">L{index + 1}</span>
        </div>
        <h2>{title}</h2>
        <div className="unit-title-row">
          {finished ? <span className="unit-done"><Icon name="check" size={14} strokeWidth={3} /> 全線完成</span> : <span>學習線 各站停車</span>}
          <Link to={`/notes/${note.id}`} className="unit-note-link">看筆記 →</Link>
        </div>
      </header>

      {note.status !== "done" ? (
        <p className="unit-pending">
          {note.status === "error" ? "分析失敗，" : `${STATUS_LABEL[note.status] ?? "處理中"}…完成後就能闖關。`}
          {note.status === "error" && <Link to={`/notes/${note.id}`}>到筆記頁重新分析</Link>}
        </p>
      ) : levels.length === 0 ? (
        <p className="unit-pending">這份筆記沒有可以出題的內容。</p>
      ) : (
        <ol className="nodes">
          {levels.map((l, i) => {
            const done = levelDone(userDoc, note.id, l.key);
            const open = i === 0 || levelDone(userDoc, note.id, levels[i - 1].key);
            const isCurrent = current?.noteId === note.id && current.level === l.key;
            const state = done ? (levelPerfect(userDoc, note.id, l.key) ? "perfect" : "done") : open ? "open" : "locked";
            const icon = done ? (
              <Icon name={state === "perfect" ? "crown" : "check"} size={24} strokeWidth={3} />
            ) : open ? (
              LEVEL_ICON[l.key]
            ) : (
              <Icon name="lock" size={20} />
            );
            return (
              <li key={l.key} className={`node-row ${done ? "passed" : ""}`}>
                {state === "locked" ? (
                  <span className={`node ${state}`} aria-label={`${l.title}（未解鎖）`}>{icon}</span>
                ) : (
                  <Link
                    to={`/learn/${note.id}/${l.key}`}
                    className={`node ${state} ${isCurrent ? "current" : ""}`}
                    aria-label={l.title}
                    data-testid={`node-${note.id}-${l.key}`}
                  >
                    {icon}
                  </Link>
                )}
                <span className="node-label">
                  <span className="station-name">{l.title}<small>駅</small></span>
                  {isCurrent && (
                    <span className="node-start">
                      <Train size={28} /> 開始
                    </span>
                  )}
                </span>
                {isCurrent && <Buffalo mood="idle" size={64} className="node-buddy" />}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export default function Learn() {
  const { user } = useAuth();
  const userDoc = useUserDoc();
  const location = useLocation();
  const [notes, setNotes] = useState(null);
  const [error, setError] = useState("");
  const scrolled = useRef(false);

  useEffect(() => {
    const q = query(collection(db, "users", user.uid, "notes"), orderBy("createdAt", "asc"));
    return onSnapshot(
      q,
      (snap) => setNotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("無法載入筆記，請重新整理頁面。"),
    );
  }, [user.uid]);

  // Turn finished notes into flashcards (including notes from before cards existed).
  const cardKey = (notes ?? []).map((n) => `${n.id}:${n.cardCount ?? ""}`).join(",");
  useEffect(() => {
    (notes ?? []).forEach((n) => ensureCards(user.uid, n).catch(() => {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey, user.uid]);

  const units = useMemo(() => {
    const pool = buildPool(notes ?? []);
    return (notes ?? []).map((note) => ({ note, levels: unitLevels(note, pool) }));
  }, [notes]);

  // Badges that depend on the notes (e.g. 5 analyzed notes).
  const notesDone = (notes ?? []).filter((n) => n.status === "done").length;
  const { stationsTotal, stationsDone } = useMemo(() => stampContext(stationStamps(notes ?? [], userDoc)), [notes, userDoc]);
  useEffect(() => {
    const ctx = { notesDone, stationsTotal, stationsDone };
    if (userDoc && newBadges(userDoc, ctx).length) checkBadges(user.uid, ctx).catch(() => {});
  }, [notesDone, stationsTotal, stationsDone, userDoc, user.uid]);

  // The first unfinished level along the path.
  let current = null;
  for (const u of units) {
    const next = u.levels.find((l) => !levelDone(userDoc, u.note.id, l.key));
    if (next) {
      current = { noteId: u.note.id, level: next.key };
      break;
    }
  }

  // Scroll once to the unit asked for, or else to where the learner is.
  const target = location.state?.focus ?? current?.noteId;
  useEffect(() => {
    if (scrolled.current || !notes || !userDoc || !target) return;
    scrolled.current = true;
    document.getElementById(`unit-${target}`)?.scrollIntoView({ block: "center" });
  }, [notes, userDoc, target]);

  if (error) return <p className="error">{error}</p>;
  if (!notes || !userDoc) return <div className="spinner" />;

  return (
    <div className="learn">
      <StatsBar uid={user.uid} userDoc={userDoc} />
      <Greeting userDoc={userDoc} />
      <ReviewTiles uid={user.uid} refreshKey={cardKey} studied={!!userDoc.lastStudyDate} />

      {units.length === 0 ? (
        <div className="empty">
          <p>還沒有任何單元。</p>
          <p className="muted">拍一張日文筆記，或直接打字輸入，巴福柔會把它變成一個可以闖關的單元。</p>
          <Link to="/new" className="button primary">新增第一份筆記</Link>
        </div>
      ) : (
        <div className="path">
          {units.map((u, i) => (
            <Unit key={u.note.id} index={i} note={u.note} levels={u.levels} userDoc={userDoc} current={current} />
          ))}
          <section className="unit unit-next">
            <Link to="/new" className="node add" aria-label="新增筆記"><Icon name="plus" size={26} strokeWidth={2.5} /></Link>
            <span className="node-label">新增筆記，延伸下一段路線</span>
          </section>
        </div>
      )}
    </div>
  );
}
