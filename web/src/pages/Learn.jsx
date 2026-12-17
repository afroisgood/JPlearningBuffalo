import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { collection, getCountFromServer } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { useAuth } from "../lib/auth.jsx";
import { useUserDoc } from "../lib/userdoc.jsx";
import { loadToday } from "../lib/cards.js";
import { useNotes } from "../lib/notes.jsx";
import { buildPool, unitLevels } from "../lib/lessons.js";
import { stampContext, stationStamps } from "../lib/stamps.js";
import { checkBadges, levelDone, levelPerfect, setDailyGoal } from "../lib/game.js";
import { doubleXpActive, newBadges } from "../lib/economy.js";
import { useCountdown } from "../lib/countdown.js";
import { currentStreak, DAILY_GOALS, goalOf, todayXp } from "../lib/xp.js";
import { addDays, dayKey } from "../lib/srs.js";
import { STATUS_LABEL } from "../lib/constants.js";
import { buddyLevel, mapHeight, nextLevel, passedLevelToday, railPoints, stationPoints, tufts, unitState } from "../lib/route.js";
import Buffalo from "../components/Buffalo.jsx";
import Icon from "../components/Icon.jsx";

const SEGMENTS = 10;

/** Status bar: 巴福柔's level, streak, bones and today's EXP. */
function Hud({ uid, userDoc }) {
  const [editing, setEditing] = useState(false);
  const xp = todayXp(userDoc);
  const goal = goalOf(userDoc);
  const streak = currentStreak(userDoc);
  const left = useCountdown(doubleXpActive(userDoc) ? userDoc.doubleXpUntil : null);
  const freezes = userDoc.inventory?.streakFreeze ?? 0;
  const filled = Math.min(SEGMENTS, Math.floor((xp / goal) * SEGMENTS));
  return (
    <section className="stats hud">
      <div className="hud-row">
        <span className="hud-name">
          <span className="portrait small"><Buffalo size={34} mood="idle" bg="none" /></span>
          巴福柔 <span className="hud-lv">Lv.{buddyLevel(userDoc)}</span>
        </span>
        <span className="hud-counters">
          <span className={`stat-streak ${streak ? "lit" : ""}`} title="連續學習天數">
            <Icon name="flame" size={18} className="ic-flame" />
            <strong>{streak}</strong>
            {freezes > 0 && (
              <span className="stat-freeze" title="連勝保護">
                <Icon name="snow" size={9} />
                {freezes}
              </span>
            )}
          </span>
          <Link to="/shop" className="stat-bones" title="骨頭" data-testid="home-bones">
            <Icon name="bone" size={22} /> <strong>{userDoc.bones ?? 0}</strong>
          </Link>
        </span>
      </div>
      <button className="stat-goal" onClick={() => setEditing((v) => !v)} aria-expanded={editing} title="點一下改每日目標">
        <span className="hud-exp-label">今日EXP</span>
        <span className="exp-bar" aria-hidden="true">
          {Array.from({ length: SEGMENTS }, (_, i) => <span key={i} className={i < filled ? "on" : ""} />)}
        </span>
        <span className="ticket-side"><strong>{Math.min(xp, goal)}</strong><span>/ {goal} XP</span></span>
      </button>
      {left && (
        <span className="active-timer small"><Icon name="bolt" size={10} /> 雙倍經驗中 {left}</span>
      )}
      {editing && (
        <div className="goal-picker">
          <span className="small">每天想拿多少 EXP？</span>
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

/** What 巴福柔 says in the dialog window: [mood, text]. */
function greeting(userDoc, here, allDone) {
  const today = dayKey();
  const xp = todayXp(userDoc, today);
  const goal = goalOf(userDoc);
  const last = userDoc.lastStudyDate;
  const streak = currentStreak(userDoc, today);

  if (userDoc.freezeUsed?.on === today && last !== today) {
    return ["happy", `你昨天沒來，我幫你用了 ${userDoc.freezeUsed.days} 個連勝保護。連續 ${streak} 天還在！`];
  }
  if (!last) return ["idle", "はじめまして！我是巴福柔，陪你一起學日文。"];
  if (allDone) return ["cheer", `${xp >= goal ? "今天的目標達成了！" : ""}全線完成！新增筆記就能延伸路線。`];
  if (xp >= goal) return ["happy", "今天的目標達成了！明天也要來喔～"];
  if (last !== today && last !== addDays(today, -1)) return ["sleep", "好久不見……我等你好久了。今天練習一下吧？"];
  if (last !== today) return ["think", `今天還沒練習喔！別讓 ${streak} 天的連續紀錄斷掉～`];
  if (here) return ["idle", `「${here}」站到了！再 ${goal - xp} EXP 就達成今天的目標。`];
  return ["idle", `再 ${goal - xp} EXP 就達成今天的目標，がんばって！`];
}

function MenuItem({ to, state, children, sub, testid, disabled, onClick }) {
  const body = (
    <>
      <Icon name="cursor" size={14} className="menu-cursor" />
      <span className="menu-text">{children}</span>
      {sub ? <span className="menu-sub">{sub}</span> : null}
    </>
  );
  if (disabled) return <span className="menu-item disabled" aria-disabled="true">{body}</span>;
  if (onClick) return <button type="button" className="menu-item" onClick={onClick}>{body}</button>;
  return <Link to={to} state={state} className="menu-item" data-testid={testid}>{body}</Link>;
}

/** Today's flashcards and the mistake-book size, reloaded when cards are added. */
function useTodayWork(uid, refreshKey) {
  const [today, setToday] = useState(null);
  const [mistakes, setMistakes] = useState(null);
  useEffect(() => {
    loadToday(uid).then(setToday, () => setToday(null));
    getCountFromServer(collection(db, "users", uid, "mistakes")).then(
      (s) => setMistakes(s.data().count),
      () => setMistakes(null),
    );
  }, [uid, refreshKey]);
  return { today, mistakes };
}

/** Today's to-do list at the top of the home page; finished items are ticked. */
function TodayTasks({ userDoc, units, current, work }) {
  const { today, mistakes } = work;
  const xp = todayXp(userDoc);
  const goal = goalOf(userDoc);
  const unit = current && units.find((u) => u.note.id === current.noteId);
  const level = unit?.levels.find((l) => l.key === current.level);
  const passed = passedLevelToday(userDoc);

  const tasks = [];
  if (level) {
    tasks.push({
      id: "lesson",
      to: `/learn/${unit.note.id}/${level.key}`,
      label: passed ? "再闖一關" : "闖一關",
      sub: `L${units.indexOf(unit) + 1} ${level.title}`,
      done: passed,
    });
  } else if (units.length === 0) {
    tasks.push({ id: "lesson", to: "/new", label: "新增第一份筆記", sub: "變成第一站", done: false });
  } else {
    tasks.push({ id: "lesson", to: "/new", label: "新增筆記", sub: "全線完成，延伸路線", done: passed });
  }
  if (today) {
    const left = today.due.length + today.newCards.length;
    const hasCards = left > 0 || today.newTotal > 0 || !!userDoc.stats?.cards;
    if (hasCards) {
      tasks.push({ id: "cards", to: "/review", label: "複習單字卡", sub: left ? `還有 ${left} 張` : "今天複習完了", done: left === 0 });
    }
  }
  if (mistakes) tasks.push({ id: "mistakes", to: "/mistakes", label: "練習錯題", sub: `${mistakes} 題`, done: false });
  tasks.push({
    id: "goal",
    to: level ? `/learn/${unit.note.id}/${level.key}` : "/review",
    label: "達成每日目標",
    sub: `${Math.min(xp, goal)} / ${goal} XP`,
    done: xp >= goal,
  });

  const doneCount = tasks.filter((t) => t.done).length;
  return (
    <section className="today-tasks" aria-label="今日任務">
      <h2 className="tasks-head">
        今日任務
        <span className={`tasks-count ${doneCount === tasks.length ? "all" : ""}`}>{doneCount} / {tasks.length}</span>
      </h2>
      <ul className="task-list">
        {tasks.map((t) => (
          <li key={t.id}>
            <Link to={t.to} className={`task ${t.done ? "done" : ""}`} data-testid={`task-${t.id}`}>
              <span className="task-box" aria-hidden="true">{t.done && <Icon name="check" size={14} />}</span>
              <span className="task-label">
                {t.label}
                <span className="visually-hidden">{t.done ? "（已完成）" : ""}</span>
              </span>
              <span className="task-sub">{t.sub}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The RPG dialog window: 巴福柔 talks and offers the next step. */
function Dialog({ userDoc, units, current }) {
  const unit = current && units.find((u) => u.note.id === current.noteId);
  const level = unit?.levels.find((l) => l.key === current.level);
  const title = unit && (unit.note.title || unit.note.analysis?.title || "（未命名筆記）");
  const allDone = !current && units.some((u) => u.levels.length && u.note.status === "done");
  const [mood, text] = greeting(userDoc, title, allDone);

  return (
    <section className="rpg-window dialog" aria-label="巴福柔說">
      {level && (
        <Link to="/new" className="dialog-new" data-testid="home-new-note">
          <Icon name="plus" size={12} /> 新增筆記
        </Link>
      )}
      <div className="dialog-say">
        <span className="portrait"><Buffalo size={58} mood={mood} bg="none" /></span>
        <p>{text}</p>
      </div>
      <nav className="menu">
        {units.length === 0 ? (
          <MenuItem to="/new">新增第一份筆記</MenuItem>
        ) : level ? (
          <MenuItem
            to={`/learn/${unit.note.id}/${level.key}`}
            testid={`node-${unit.note.id}-${level.key}`}
            sub={`L${units.indexOf(unit) + 1}`}
          >
            出發：{level.title}
          </MenuItem>
        ) : (
          <MenuItem to="/new">新增筆記，延伸路線</MenuItem>
        )}
      </nav>
    </section>
  );
}

const HOUSE_COLOR = {
  done: "#2a8c82",
  perfect: "#e8a93b",
  current: "#d23c2a",
  open: "#1d2a4a",
  pending: "#8a8f9c",
  error: "#8a8f9c",
  empty: "#8a8f9c",
};

function stationMark(state) {
  if (state === "done") return <Icon name="check" size={14} className="ic-ok" />;
  if (state === "perfect") return <Icon name="crown" size={14} className="ic-gold" />;
  if (state === "current") return <Icon name="star" size={14} className="ic-red" />;
  if (state === "error") return <Icon name="warning" size={14} className="ic-red" />;
  if (state === "pending") return <span className="blink">…</span>;
  return null;
}

// Anchor a station at its point; its label may use the room on its open side.
const at = (p) =>
  p.x < 50
    ? { left: `${p.x}%`, top: p.y, maxWidth: `calc(${100 - p.x}% + 6px)` }
    : { right: `${100 - p.x}%`, top: p.y, maxWidth: `calc(${p.x}% + 6px)` };

/** The route map: one station per note, joined by a stepped rail. */
function RouteMap({ units, userDoc, current, onPick }) {
  const n = units.length + 1; // + the "new station" at the end
  const pts = stationPoints(n);
  const height = mapHeight(n);
  const reached = current ? units.findIndex((u) => u.note.id === current.noteId) : units.length;
  const allRail = railPoints(pts);
  const doneRail = railPoints(pts.slice(0, reached + 1));
  const line = (p) => p.map(([x, y]) => `${x},${y}`).join(" ");
  const grass = useMemo(() => tufts(n, height), [n, height]);
  const last = pts[n - 1];

  return (
    <section className="route-map" style={{ height }} aria-label="學習路線圖">
      {grass.map((t, i) => (
        <span key={i} className="tuft" style={{ left: `${t.x}%`, top: t.y }}><Icon name="tuft" size={15} /></span>
      ))}
      <svg className="rails" viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        <polyline points={line(allRail)} className="rail-bed" vectorEffect="non-scaling-stroke" />
        <polyline points={line(allRail)} className="rail-todo" vectorEffect="non-scaling-stroke" />
        {reached > 0 && <polyline points={line(doneRail)} className="rail-done" vectorEffect="non-scaling-stroke" />}
        <polyline points={line(allRail)} className="rail-ties" vectorEffect="non-scaling-stroke" />
      </svg>

      {units.map((u, i) => {
        const state = unitState(u.note, u.levels, userDoc, current);
        const title = u.note.title || u.note.analysis?.title || "（未命名筆記）";
        return (
          <div
            key={u.note.id}
            id={`unit-${u.note.id}`}
            className={`station ${state} ${pts[i].x < 50 ? "left" : "right"}`}
            style={at(pts[i])}
          >
            {state === "current" && (
              <span className="station-buddy" aria-hidden="true">
                <span className="buddy-arrow">▼</span>
                <Buffalo size={52} mood="happy" bg="none" />
              </span>
            )}
            <button type="button" className="station-hit" onClick={() => onPick(u.note.id)} aria-label={`L${i + 1} ${title}`}>
              <span className="station-house" style={{ color: HOUSE_COLOR[state] }}>
                <Icon name="station" size={36} />
              </span>
              <span className="station-label">
                {stationMark(state)}
                <span className="station-no">L{i + 1}</span>
                <span className="station-title ja">{title}</span>
              </span>
            </button>
          </div>
        );
      })}

      <div className={`station add ${last.x < 50 ? "left" : "right"}`} style={at(last)}>
        <Link to="/new" className="station-hit">
          <span className="station-house"><Icon name="plus" size={21} /></span>
          <span className="station-label">新站：新增筆記</span>
        </Link>
      </div>
    </section>
  );
}

/** A station's levels, opened by tapping it on the map. */
function StationSheet({ unit, index, userDoc, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const { note, levels } = unit;
  const title = note.title || note.analysis?.title || "（未命名筆記）";
  const next = nextLevel(note, levels, userDoc);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="rpg-window sheet"
        role="dialog"
        aria-label={`L${index + 1} ${title}`}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sheet-head">
          <span className="sheet-no">L{index + 1}</span>
          <h2 className="ja">{title}</h2>
          {note.jlptLevels?.map((l) => <span key={l} className={`level level-${l}`}>{l}</span>)}
        </header>
        {note.status !== "done" ? (
          <p className="sheet-msg">
            {note.status === "error" ? "分析失敗，到筆記頁可以重新分析。" : `${STATUS_LABEL[note.status] ?? "處理中"}…完成後就能闖關。`}
          </p>
        ) : levels.length === 0 ? (
          <p className="sheet-msg">這份筆記沒有可以出題的內容。</p>
        ) : (
          <>
            {!next && <p className="sheet-msg">這站三關都通過了！想再練可以重玩任何一關。</p>}
            <nav className="menu">
              {levels.map((l, i) => {
                const done = levelDone(userDoc, note.id, l.key);
                const open = i === 0 || levelDone(userDoc, note.id, levels[i - 1].key);
                const sub = done ? (levelPerfect(userDoc, note.id, l.key) ? "全對" : "通過") : open ? "" : "未解鎖";
                return (
                  <MenuItem key={l.key} to={`/learn/${note.id}/${l.key}`} testid={`sheet-${note.id}-${l.key}`} disabled={!open} sub={sub}>
                    {done ? "再玩" : "出發"}：{l.title}
                  </MenuItem>
                );
              })}
            </nav>
          </>
        )}
        <nav className="menu">
          <MenuItem to={`/notes/${note.id}`}>看筆記</MenuItem>
          <MenuItem onClick={onClose}>關閉</MenuItem>
        </nav>
      </section>
    </div>
  );
}

export default function Learn() {
  const { user } = useAuth();
  const userDoc = useUserDoc();
  const location = useLocation();
  const { notes, error } = useNotes();
  const [picked, setPicked] = useState(null);
  const closeSheet = useCallback(() => setPicked(null), []);
  const scrolled = useRef(false);

  // Changes when cards are added, so today's review counts are reloaded.
  const cardKey = (notes ?? []).map((n) => `${n.id}:${n.cardCount ?? ""}`).join(",");
  const work = useTodayWork(user.uid, cardKey);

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

  // The first unfinished level along the route.
  let current = null;
  for (const u of units) {
    const next = u.note.status === "done" && nextLevel(u.note, u.levels, userDoc);
    if (next) {
      current = { noteId: u.note.id, level: next.key };
      break;
    }
  }

  // Scroll once to the station asked for, or else to where the learner is.
  const target = location.state?.focus ?? current?.noteId;
  useEffect(() => {
    if (scrolled.current || !notes || !userDoc || !target) return;
    scrolled.current = true;
    document.getElementById(`unit-${target}`)?.scrollIntoView({ block: "center" });
  }, [notes, userDoc, target]);

  if (error) return <p className="error">{error}</p>;
  if (!notes || !userDoc) return <div className="spinner" />;

  const pickedIndex = units.findIndex((u) => u.note.id === picked);

  return (
    <div className="learn">
      <Hud uid={user.uid} userDoc={userDoc} />
      <TodayTasks userDoc={userDoc} units={units} current={current} work={work} />
      {units.length === 0 ? (
        <section className="empty-map">
          <Icon name="flag" size={28} />
          <p>還沒有任何車站。</p>
          <p className="small">拍一張日文筆記，或直接打字輸入，巴福柔會把它變成路線上的一站。</p>
        </section>
      ) : (
        <RouteMap units={units} userDoc={userDoc} current={current} onPick={setPicked} />
      )}
      <Dialog userDoc={userDoc} units={units} current={current} />
      {pickedIndex >= 0 && (
        <StationSheet unit={units[pickedIndex]} index={pickedIndex} userDoc={userDoc} onClose={closeSheet} />
      )}
    </div>
  );
}
