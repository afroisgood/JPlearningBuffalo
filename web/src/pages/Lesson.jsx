import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../lib/auth.jsx";
import { useNotes } from "../lib/notes.jsx";
import {
  buildPool,
  isChoiceCorrect,
  isReorderCorrect,
  LEVELS,
  lessonQuestions,
  shuffle,
  shufflePieces,
  trimReorder,
  unitLevels,
} from "../lib/lessons.js";
import {
  answerMistake,
  earnXp,
  finishLesson,
  loadMistakes,
  recordMistake,
  spendHeartRefill,
} from "../lib/game.js";
import { BONES } from "../lib/economy.js";
import { useUserDoc } from "../lib/userdoc.jsx";
import { HEARTS, XP } from "../lib/xp.js";
import { normalizeJa } from "../lib/ruby.js";
import { isTypedCorrect, romajiToHiragana } from "../lib/kana.js";
import { Ruby } from "../components/Furigana.jsx";
import Buffalo, { buffaloLine } from "../components/Buffalo.jsx";
import Icon, { Bones, Medal } from "../components/Icon.jsx";
import Stamp from "../components/Stamp.jsx";
import SoundToggle from "../components/SoundToggle.jsx";
import { buzz, play } from "../lib/sound.js";
import { dayKey } from "../lib/srs.js";
import { stampInk } from "../lib/stamps.js";

const PRACTICE_SIZE = 10;
/** Combo counts that get a popup: 3, then every 5. */
const comboMilestone = (n) => n === 3 || (n >= 5 && n % 5 === 0);
// Emulator builds mark the right answers so end-to-end tests can play.
const TEST = import.meta.env.VITE_USE_EMULATORS === "true";

// --- Question views -----------------------------------------------------------

function ChoiceQuestion({ q, response, setResponse, checked }) {
  return (
    <div className="choices">
      {q.choices.map((c, i) => {
        const right = isChoiceCorrect(c, q.answer);
        const cls = checked ? (right ? "correct" : i === response ? "wrong" : "") : i === response ? "selected" : "";
        return (
          <button
            key={i}
            className={`choice-btn ${cls} ${/[\u3040-\u30ff]/.test(c) ? "ja" : ""}`}
            onClick={() => setResponse(i)}
            disabled={!!checked}
            data-correct={TEST && right ? "true" : undefined}
          >
            <span className="choice-key">{i + 1}</span>
            <Ruby text={c} />
          </button>
        );
      })}
    </div>
  );
}

function ReorderQuestion({ q, response, setResponse, checked }) {
  const chosen = response ?? [];
  return (
    <div className="reorder" data-answer={TEST ? normalizeJa(q.answer) : undefined}>
      <div className={`answer-line ${checked ? (checked.correct ? "correct" : "wrong") : ""}`}>
        {chosen.map((pi, k) => (
          <button
            key={`${pi}-${k}`}
            className="piece chosen"
            disabled={!!checked}
            onClick={() => setResponse(chosen.filter((_, j) => j !== k))}
          >
            <Ruby text={q.pieces[pi]} />
          </button>
        ))}
      </div>
      <div className="bank">
        {q.pieces.map((p, i) => {
          const used = chosen.includes(i);
          return (
            <button
              key={i}
              className={`piece ${used ? "used" : ""}`}
              disabled={used || !!checked}
              onClick={() => setResponse([...chosen, i])}
              data-piece={TEST ? normalizeJa(p) : undefined}
            >
              <Ruby text={p} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TypeQuestion({ q, response, setResponse, checked }) {
  const value = response ?? "";
  const kana = /[a-z]/i.test(value) ? romajiToHiragana(value) : "";
  return (
    <div className="type-answer" data-answer={TEST ? q.accept[0] : undefined}>
      <input
        className={`type-input ja ${checked ? (checked.correct ? "correct" : "wrong") : ""}`}
        value={value}
        onChange={(e) => setResponse(e.target.value)}
        disabled={!!checked}
        lang="ja"
        autoFocus
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="done"
        placeholder="在這裡輸入答案"
        aria-label="輸入答案"
        data-testid="type-input"
      />
      {kana && <div className="type-preview ja" aria-live="polite">→ {kana}</div>}
    </div>
  );
}

function MatchQuestion({ q, onSolved }) {
  const [left] = useState(() => shuffle(q.pairs.map((p, i) => ({ text: p.ja, i }))));
  const [right] = useState(() => shuffle(q.pairs.map((p, i) => ({ text: p.zh, i }))));
  const [pick, setPick] = useState({ left: null, right: null });
  const [matched, setMatched] = useState([]);
  const [miss, setMiss] = useState(null);

  const choose = (side, i) => {
    if (matched.includes(i) && pick[side] === null) return;
    const next = { ...pick, [side]: i };
    if (next.left === null || next.right === null) return setPick(next);
    setPick({ left: null, right: null });
    if (next.left === next.right) {
      const done = [...matched, next.left];
      setMatched(done);
      if (done.length === q.pairs.length) onSolved();
    } else {
      setMiss(next);
      setTimeout(() => setMiss(null), 500);
    }
  };

  const cls = (side, i) =>
    matched.includes(i) ? "matched" : miss?.[side] === i ? "wrong" : pick[side] === i ? "selected" : "";

  return (
    <div className="match">
      {[["left", left, "ja"], ["right", right, ""]].map(([side, items, lang]) => (
        <div key={side} className="match-col">
          {items.map(({ text, i }) => (
            <button
              key={i}
              className={`match-btn ${lang} ${cls(side, i)}`}
              disabled={matched.includes(i)}
              onClick={() => choose(side, i)}
              data-pair={TEST ? i : undefined}
            >
              {text}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

// --- Lesson run ---------------------------------------------------------------

function Hearts({ left }) {
  return (
    <div className="hearts" aria-label={`剩下 ${left} 顆愛心`}>
      {Array.from({ length: HEARTS }, (_, i) => (
        <Icon key={i} name="heart" size={18} className={i < left ? "heart" : "heart lost"} />
      ))}
    </div>
  );
}

function Feedback({ q, checked, line, onNext }) {
  return (
    <div className={`feedback ${checked.correct ? "ok" : "bad"}`} role="status">
      {checked.combo > 0 && (
        <div className="combo-pop" key={checked.combo} data-testid="combo">
          <span className="combo-n">{checked.combo}</span>連続！
        </div>
      )}
      <div className="feedback-inner">
        <span className="portrait">
          <Buffalo
            mood={checked.correct ? (checked.combo ? "cheer" : "happy") : "sad"}
            size={58}
            bg="none"
            className={checked.combo ? "wiggle" : ""}
          />
        </span>
        <div className="feedback-text">
          <strong>{checked.correct ? line : "正確答案："}</strong>
          {!checked.correct && q.kind !== "match" && (
            <div className="feedback-answer ja"><Ruby text={q.answer} /></div>
          )}
          {!checked.correct && <div className="small">{line}</div>}
          {q.explanation && <div className="feedback-explain small">{q.explanation}</div>}
        </div>
      </div>
      <button className="button primary block lesson-action" onClick={onNext}>
        繼續
      </button>
    </div>
  );
}

function ResultScreen({ mode, outcome, onRetry, station }) {
  const navigate = useNavigate();
  const { result, correctFirst, total, cleared, bestCombo } = outcome;
  const reachedGoal = result?.reachedGoal;
  const perfect = total > 0 && correctFirst === total;
  const today = dayKey();
  const practice = mode === "practice";
  const title = practice ? "錯題本" : station.title;
  const ink = practice ? "#d23c2a" : stampInk(station.no);

  // 啪! The stamp lands, then the departure chime plays.
  useEffect(() => {
    const t1 = setTimeout(() => play("stamp"), 620);
    const t2 = setTimeout(() => play("depart"), 1000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div className="lesson-end">
      <Buffalo mood="cheer" size={120} />
      <h1>{practice ? "練習完成！" : "過關！"}</h1>
      <p className="muted">{buffaloLine("finish")}</p>

      <div className="result-ticket" data-testid="result-ticket">
        <div className="rt-top">
          <span>巴福柔日語線</span>
          <span>乗車記録</span>
        </div>
        <div className="rt-station">
          {!practice && <small className="rt-no">L{station.no}</small>}
          <strong className="ja">
            {title}
            {!practice && <span className="rt-eki">駅</span>}
          </strong>
        </div>
        <div className="rt-level">{practice ? "復習列車" : `${station.levelTitle}の段`}</div>
        <dl className="rt-rows">
          <div className="rt-row xp">
            <dt>經驗值{result?.doubled && <span className="rt-double"><Icon name="bolt" size={10} />×2</span>}</dt>
            <dd>+{result ? result.gainedXp : outcome.xp} XP</dd>
          </div>
          {result?.gainedBones > 0 && (
            <div className="rt-row bones"><dt>骨頭</dt><dd><Bones>+{result.gainedBones}</Bones></dd></div>
          )}
          <div className="rt-row acc">
            <dt>正確率</dt><dd>{total ? Math.round((correctFirst / total) * 100) : 100}%</dd>
          </div>
          {bestCombo >= 2 && <div className="rt-row combo"><dt>最高連續答對</dt><dd>{bestCombo} 題</dd></div>}
          {result && <div className="rt-row streak"><dt>連續學習</dt><dd>{result.streak} 天</dd></div>}
        </dl>
        <div className="rt-foot">
          <span>{today.replaceAll("-", ".")}</span>
          <span>本日限り有効</span>
        </div>
        <Stamp
          className="rt-stamp"
          title={title}
          no={practice ? undefined : station.no}
          on={today}
          ink={ink}
          tilt={-14}
          size={104}
          label={perfect ? "全問正解" : practice ? "復習" : "通過"}
        />
      </div>

      {result?.finishedUnit && (
        <p className="unit-stamp-note" data-testid="unit-stamp-note">
          L{station.no}「{title}」全線完成！印章收進了<Link to="/me">駅スタンプ帳</Link>
        </p>
      )}
      {practice && <p>移出錯題本 {cleared} 題（連續答對 2 次就會移出）</p>}
      {result && (
        <div className="goal-progress">
          <div className="muted small">今日目標 {Math.min(result.after, result.goal)} / {result.goal} XP</div>
          <div className="meter"><div style={{ width: `${Math.min(100, (result.after / result.goal) * 100)}%` }} /></div>
          {reachedGoal && <p className="goal-reached">達成今天的目標了！<Bones>+{BONES.goal}</Bones></p>}
        </div>
      )}
      {result?.newBadges?.length > 0 && (
        <div className="new-badges">
          {result.newBadges.map((b) => (
            <div key={b.id} className="new-badge">
              <Medal icon={b.icon} tier={b.tier} size={40} />
              <span>獲得徽章「{b.name}」<Bones>+{b.bones}</Bones></span>
            </div>
          ))}
        </div>
      )}
      {outcome.saveError && (
        <p className="error">
          成績沒有存到，請檢查網路。 <button className="link-button" onClick={onRetry}>再存一次</button>
        </p>
      )}
      <button className="button primary block lesson-action" onClick={() => navigate("/")}>繼續</button>
    </div>
  );
}

function LessonRun({ mode, questions, noteId, level, levels, title, station, onRestart }) {
  const { user } = useAuth();
  const userDoc = useUserDoc();
  const [refilling, setRefilling] = useState(false);
  const navigate = useNavigate();
  const [queue, setQueue] = useState(questions);
  const [pos, setPos] = useState(0);
  const [hearts, setHearts] = useState(HEARTS);
  const [response, setResponse] = useState(null);
  const [checked, setChecked] = useState(null);
  const [line, setLine] = useState("");
  const [solved, setSolved] = useState(0);
  const [missed, setMissed] = useState(() => new Set());
  const [phase, setPhase] = useState("play");
  const [earned, setEarned] = useState(0);
  const [outcome, setOutcome] = useState(null);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  // Mistake-book saves still in flight; each resolves to true if the entry was cleared.
  const pending = useRef([]);

  const total = questions.length;
  const item = queue[pos];
  const q = item?.q;

  const save = useCallback(async () => {
    const correctFirst = total - missed.size;
    const cleared = (await Promise.all(pending.current)).filter(Boolean).length;
    const base = { correctFirst, total, cleared, bestCombo };
    if (mode === "lesson") {
      const perfect = missed.size === 0;
      const xp = XP.lesson + (perfect ? XP.perfect : 0);
      try {
        const result = await finishLesson(user.uid, noteId, level, { perfect, xp, unitLevels: levels });
        setOutcome({ ...base, xp, result });
      } catch {
        setOutcome({ ...base, xp, saveError: true });
      }
    } else {
      try {
        const result = await earnXp(user.uid, earned, { bones: BONES.practice, stats: { mistakesCleared: cleared } });
        setOutcome({ ...base, xp: earned, result });
      } catch {
        setOutcome({ ...base, xp: earned, saveError: true });
      }
    }
    setPhase("done");
  }, [bestCombo, earned, level, missed.size, mode, noteId, total, user.uid]);

  /** Sound, vibration and the combo count for an answer; returns the popup number (or 0). */
  const react = useCallback(
    (correct) => {
      if (!correct) {
        setCombo(0);
        play("wrong");
        buzz(80);
        return 0;
      }
      const n = combo + 1;
      setCombo(n);
      setBestCombo((b) => Math.max(b, n));
      const milestone = comboMilestone(n);
      play(milestone ? "combo" : "correct");
      return milestone ? n : 0;
    },
    [combo],
  );

  const canCheck =
    q &&
    !checked &&
    (q.kind === "choice"
      ? response !== null
      : q.kind === "reorder"
        ? response?.length > 0
        : q.kind === "type"
          ? !!response?.trim()
          : false);

  const check = useCallback(() => {
    if (!canCheck) return;
    const correct =
      q.kind === "choice"
        ? isChoiceCorrect(q.choices[response], q.answer)
        : q.kind === "type"
          ? isTypedCorrect(response, q.accept)
          : isReorderCorrect(response.map((i) => q.pieces[i]), q.answer);
    setChecked({ correct, combo: react(correct) });
    setLine(buffaloLine(correct ? "correct" : "wrong"));
    if (mode === "lesson") {
      if (!correct) {
        setHearts((h) => h - 1);
        setMissed((s) => new Set(s).add(q.id));
        recordMistake(user.uid, q, title).catch(() => {});
      }
    } else {
      if (!correct) setMissed((s) => new Set(s).add(q.id));
      if (correct) setEarned((x) => x + XP.mistake);
      pending.current.push(answerMistake(user.uid, item.entry, correct).catch(() => false));
    }
  }, [canCheck, item, mode, q, react, response, title, user.uid]);

  const next = useCallback(() => {
    if (!checked) return;
    const wrong = !checked.correct;
    let nextQueue = queue;
    if (mode === "lesson" && wrong) {
      // Missed questions come back at the end, freshly shuffled.
      const again = q.kind === "choice" ? { ...q, choices: shuffle(q.choices) } : q.kind === "reorder" ? { ...q, pieces: shufflePieces(q.pieces) } : q;
      nextQueue = [...queue, { ...item, q: again }];
      setQueue(nextQueue);
    } else if (!wrong || mode === "practice") {
      setSolved((n) => n + 1);
    }
    setChecked(null);
    setResponse(null);
    if (pos + 1 >= nextQueue.length) {
      setPhase("saving");
    } else {
      setPos(pos + 1);
      // Out of hearts: stop here; a heart refill picks up at the next question.
      if (mode === "lesson" && wrong && hearts <= 0) setPhase("failed");
    }
  }, [checked, hearts, item, mode, pos, q, queue]);

  useEffect(() => {
    if (phase === "saving") save();
  }, [phase, save]);

  // Keyboard: 1–4 pick a choice, Enter checks / continues.
  useEffect(() => {
    const onKey = (e) => {
      if (phase !== "play" || !q || e.isComposing) return;
      if (e.key === "Enter") {
        e.preventDefault();
        if (checked) next();
        else check();
      } else if (!checked && q.kind === "choice" && /^[1-9]$/.test(e.key) && Number(e.key) <= q.choices.length) {
        setResponse(Number(e.key) - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [check, checked, next, phase, q]);

  const leave = () => {
    if (phase !== "play" || pos === 0 || window.confirm("確定要離開嗎？這一關的進度不會保存。")) navigate("/");
  };

  if (phase === "saving") return <div className="lesson"><div className="spinner" /></div>;
  if (phase === "done") {
    return (
      <div className="lesson">
        <ResultScreen mode={mode} outcome={outcome} onRetry={save} station={station} />
      </div>
    );
  }
  if (phase === "failed") {
    return (
      <div className="lesson">
        <div className="lesson-end">
          <Buffalo mood="sad" size={150} />
          <h1>愛心用完了</h1>
          <p className="muted">別灰心！答錯的題目已經收進錯題本，再挑戰一次吧。</p>
          {(userDoc?.inventory?.heartRefill ?? 0) > 0 && (
            <button
              className="button primary block lesson-action refill"
              disabled={refilling}
              onClick={async () => {
                setRefilling(true);
                try {
                  if (await spendHeartRefill(user.uid)) {
                    setHearts(HEARTS);
                    setPhase("play");
                  }
                } catch {
                  window.alert("沒有成功使用，請檢查網路後再試。");
                } finally {
                  setRefilling(false);
                }
              }}
            >
              <Icon name="heart" size={18} /> 使用愛心補充繼續（還有 {userDoc.inventory.heartRefill} 個）
            </button>
          )}
          <button className="button primary block lesson-action" onClick={onRestart}>再挑戰一次</button>
          <Link to="/" className="button block">回到學習路線</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="lesson" data-question-kind={q.kind}>
      <div className="lesson-top">
        <button className="lesson-close" onClick={leave} aria-label="離開"><Icon name="close" size={14} /></button>
        <div className="progress lesson-progress">
          <div style={{ width: `${(solved / total) * 100}%` }} />
        </div>
        {mode === "lesson" ? <Hearts left={hearts} /> : <span className="muted small">{solved}/{total}</span>}
        <SoundToggle className="lesson-sound" />
      </div>

      <div className="lesson-body">
        <div className="lesson-ask">{q.ask}</div>
        {q.prompt && (
          <div className={`lesson-prompt ${q.promptLang === "ja" ? "ja" : ""} ${q.prompt.length <= 8 ? "short" : ""}`}>
            <Ruby text={q.prompt} />
          </div>
        )}
        {q.hint && <div className="lesson-hint">{q.hint}</div>}
        {q.kind === "type" && (
          <TypeQuestion key={`${pos}-${q.id}`} q={q} response={response} setResponse={setResponse} checked={checked} />
        )}
        {q.kind === "choice" && <ChoiceQuestion q={q} response={response} setResponse={setResponse} checked={checked} />}
        {q.kind === "reorder" && <ReorderQuestion q={q} response={response} setResponse={setResponse} checked={checked} />}
        {q.kind === "match" && (
          <MatchQuestion
            key={`${pos}-${q.id}`}
            q={q}
            onSolved={() => {
              setChecked({ correct: true, combo: react(true) });
              setLine(buffaloLine("correct"));
            }}
          />
        )}
      </div>

      {checked ? (
        <Feedback q={q} checked={checked} line={line} onNext={next} />
      ) : (
        q.kind !== "match" && (
          <div className="lesson-footer">
            <button className="button primary block lesson-action" onClick={check} disabled={!canCheck}>
              檢查
            </button>
          </div>
        )
      )}
    </div>
  );
}

// --- Loading ------------------------------------------------------------------

export default function Lesson({ mode = "lesson" }) {
  const { noteId, level } = useParams();
  const { user } = useAuth();
  const [setup, setSetup] = useState(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  // The shared note list; read once per round so the questions don't change
  // under the learner when a note is updated in the background.
  const { notes: liveNotes, error: notesError } = useNotes();
  const notesRef = useRef(liveNotes);
  notesRef.current = liveNotes;
  const notesReady = liveNotes !== null || !!notesError;

  useEffect(() => {
    if (mode !== "practice" && !notesReady) return;
    let live = true;
    setSetup(null);
    (async () => {
      if (mode === "practice") {
        const entries = (await loadMistakes(user.uid)).slice(0, PRACTICE_SIZE).reverse();
        const questions = entries.map((entry) => {
          const q = trimReorder(entry.question);
          const fresh = q.kind === "choice" ? { ...q, choices: shuffle(q.choices) } : q.kind === "reorder" ? { ...q, pieces: shufflePieces(q.pieces) } : q;
          return { q: fresh, entry };
        });
        return { questions, title: "錯題本" };
      }
      const notes = notesRef.current;
      if (!notes) throw new Error("無法載入題目，請重新整理頁面。");
      const note = notes.find((n) => n.id === noteId);
      if (!note) throw new Error("找不到這份筆記。");
      const pool = buildPool(notes);
      const qs = lessonQuestions(level, note, pool);
      return {
        questions: qs.map((q) => ({ q })),
        levels: unitLevels(note, pool).map((l) => l.key),
        title: note.title || note.analysis?.title || "",
        stationNo: notes.indexOf(note) + 1,
      };
    })().then(
      (s) => live && (s.questions.length ? setSetup(s) : setError(mode === "practice" ? "錯題本是空的，太厲害了！" : "這一關沒有題目。")),
      (e) => live && setError(e.message || "無法載入題目，請重新整理頁面。"),
    );
    return () => {
      live = false;
    };
  }, [level, mode, noteId, round, user.uid, notesReady]);

  const levelTitle = useMemo(() => LEVELS.find((l) => l.key === level)?.title, [level]);

  if (error) {
    return (
      <div className="lesson">
        <div className="lesson-end">
          <Buffalo mood={mode === "practice" ? "happy" : "think"} size={130} />
          <p>{error}</p>
          <Link to="/" className="button primary">回到學習路線</Link>
        </div>
      </div>
    );
  }
  if (!setup) return <div className="lesson"><div className="spinner" /></div>;
  return (
    <LessonRun
      key={round}
      mode={mode}
      questions={setup.questions}
      noteId={noteId}
      level={level}
      levels={setup.levels ?? []}
      title={setup.title || levelTitle}
      station={{ no: setup.stationNo ?? 1, title: setup.title || "無題", levelTitle: levelTitle ?? "" }}
      onRestart={() => setRound((r) => r + 1)}
    />
  );
}
