import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { photoUrl } from "../lib/storage.js";
import { useAuth } from "../lib/auth.jsx";
import { formatDate } from "../lib/dates.js";
import { deleteNoteWithCards, MAX_TITLE, reanalyzeNote, renameNote } from "../lib/cards.js";
import { MAX_IMAGES, MAX_TEXT_CHARS } from "../lib/constants.js";
import PhotoPicker, { uploadPhotos, usePhotos } from "../components/PhotoPicker.jsx";
import { Ruby, RubyBlock, stripRuby } from "../components/Furigana.jsx";
import Icon from "../components/Icon.jsx";

const TABS = [
  { id: "notes", label: "整理筆記" },
  { id: "grammar", label: "文法" },
  { id: "vocab", label: "單字" },
  { id: "corrections", label: "訂正" },
  { id: "quiz", label: "練習題" },
  { id: "original", label: "原文" },
];

function Photos({ images }) {
  const [urls, setUrls] = useState([]);
  useEffect(() => {
    let live = true;
    Promise.all((images ?? []).map((i) => photoUrl(i.path).catch(() => null))).then((u) => live && setUrls(u));
    return () => {
      live = false;
    };
  }, [images]);
  if (!images?.length) return null;
  return (
    <div className="photos">
      {urls.map((u, i) =>
        u ? (
          <a key={i} href={u} target="_blank" rel="noreferrer">
            <img src={u} alt={`第 ${i + 1} 張`} />
          </a>
        ) : (
          <div key={i} className="photo-missing" />
        ),
      )}
    </div>
  );
}

/**
 * An analysis that has run longer than this has stopped (the server gives up
 * after 9 minutes). Must match the stale time in firestore.rules.
 */
const STUCK_MS = 15 * 60 * 1000;

const isStuck = (note, now = Date.now()) =>
  note.status === "analyzing" && note.updatedAt?.toMillis && now - note.updatedAt.toMillis() > STUCK_MS;

function Pending({ status }) {
  const text = {
    uploading: "照片上傳中…",
    queued: "排隊等待分析…",
    analyzing: "AI 正在分析筆記，大約需要 1 分鐘…",
  }[status];
  return (
    <div className="pending">
      <div className="spinner" />
      <p>{text}</p>
      <p className="muted small">可以先離開這個頁面，分析完成後會自動顯示在筆記列表。</p>
    </div>
  );
}

function QuizItem({ q, index }) {
  const [picked, setPicked] = useState(null);
  const [shown, setShown] = useState(false);
  const typeLabel = { choice: "選擇", fill: "填空", reorder: "重組", translate: "中翻日" }[q.type];
  const pickable = q.type === "choice" || (q.type === "fill" && q.choices.length > 1);
  const answered = shown || picked !== null;

  return (
    <li className="quiz-item">
      <div className="quiz-head">
        <span className="tag">{typeLabel}</span> 第 {index + 1} 題
      </div>
      <p className="quiz-prompt"><Ruby text={q.prompt} /></p>

      {pickable && (
        <div className="quiz-choices">
          {q.choices.map((c, i) => {
            const correct = stripRuby(c) === stripRuby(q.answer);
            const cls = picked === null ? "" : correct ? "correct" : picked === i ? "wrong" : "";
            return (
              <button key={i} className={`choice ${cls}`} onClick={() => setPicked(i)} disabled={picked !== null}>
                <Ruby text={c} />
              </button>
            );
          })}
        </div>
      )}
      {q.type === "reorder" && (
        <div className="quiz-pieces">
          {q.choices.map((c, i) => (
            <span key={i} className="piece"><Ruby text={c} /></span>
          ))}
        </div>
      )}

      {!answered && !pickable && (
        <button className="button small" onClick={() => setShown(true)}>看答案</button>
      )}
      {answered && (
        <div className="quiz-answer">
          <div><strong>答案：</strong><Ruby text={q.answer} /></div>
          {q.explanation && <div className="muted">{q.explanation}</div>}
        </div>
      )}
    </li>
  );
}

function Analysis({ a, tab }) {
  if (tab === "notes") {
    return a.sections.map((s, i) => (
      <section key={i} className="card">
        <h3><Ruby text={s.heading} /></h3>
        <RubyBlock text={s.body} />
      </section>
    ));
  }
  if (tab === "grammar") {
    if (!a.grammar.length) return <p className="muted">這份筆記沒有找到文法點。</p>;
    return a.grammar.map((g, i) => (
      <section key={i} className="card">
        <div className="card-title-row">
          <h3>{g.pattern}</h3>
          {g.jlpt !== "不明" && <span className={`level level-${g.jlpt}`}>{g.jlpt}</span>}
        </div>
        <p className="meaning">{g.meaning}</p>
        <p><span className="label">接續</span>{g.connection}</p>
        <p>{g.explanation}</p>
        <ul className="examples">
          {g.examples.map((e, j) => (
            <li key={j}>
              <div className="ja"><Ruby text={e.ja} /></div>
              <div className="muted">{e.zh}</div>
            </li>
          ))}
        </ul>
      </section>
    ));
  }
  if (tab === "vocab") {
    if (!a.vocab.length) return <p className="muted">這份筆記沒有整理出單字。</p>;
    return (
      <div className="card table-card">
        <table className="vocab">
          <thead>
            <tr><th>單字</th><th>意思</th><th>詞性</th><th>等級</th></tr>
          </thead>
          <tbody>
            {a.vocab.map((v, i) => (
              <tr key={i}>
                <td className="ja">
                  {v.reading && v.reading !== v.word ? (
                    <ruby>{v.word}<rp>(</rp><rt>{v.reading}</rt><rp>)</rp></ruby>
                  ) : (
                    v.word
                  )}
                </td>
                <td>{v.meaning}</td>
                <td className="muted">{v.partOfSpeech}</td>
                <td>{v.jlpt !== "不明" && <span className={`level level-${v.jlpt}`}>{v.jlpt}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (tab === "corrections") {
    if (!a.corrections.length) return <p className="muted"><Icon name="check" size={9} className="ic-ok" /> 沒有發現錯誤。</p>;
    return a.corrections.map((c, i) => (
      <section key={i} className="card correction">
        <div><span className="wrong-text">{c.original}</span> → <span className="right-text">{c.corrected}</span></div>
        <p className="muted">{c.explanation}</p>
      </section>
    ));
  }
  if (tab === "quiz") {
    if (!a.quiz.length) return <p className="muted">沒有產生練習題。</p>;
    return (
      <ol className="quiz">
        {a.quiz.map((q, i) => <QuizItem key={i} q={q} index={i} />)}
      </ol>
    );
  }
  return <pre className="card transcript">{a.transcript}</pre>;
}

/** The note's title, with a button that turns it into a field for renaming. */
function NoteTitle({ uid, note, locked }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const shown = note.title || note.analysis?.title || "";

  const start = () => {
    setValue(shown);
    setError("");
    setEditing(true);
  };
  const save = async (e) => {
    e.preventDefault();
    if (value.trim() === shown) return setEditing(false);
    setSaving(true);
    setError("");
    try {
      await renameNote(uid, note.id, value);
      setEditing(false);
    } catch (err) {
      setError(err.message?.includes("名稱") ? err.message : "改名失敗，請檢查網路後再試一次。");
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    return (
      <form className="title-edit" onSubmit={save}>
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
          maxLength={MAX_TITLE}
          aria-label="筆記名稱"
          autoFocus
          disabled={saving}
        />
        <div className="title-edit-actions">
          <button className="button primary small" disabled={saving || !value.trim()}>{saving ? "儲存中…" : "儲存"}</button>
          <button type="button" className="button small" onClick={() => setEditing(false)} disabled={saving}>取消</button>
        </div>
        {error && <p className="error small">{error}</p>}
      </form>
    );
  }
  return (
    <div className="title-row">
      <h1>{shown || "（未命名筆記）"}</h1>
      {!locked && (
        <button className="title-rename" onClick={start} aria-label="改名稱" title="改名稱" data-testid="rename-note">
          <Icon name="pencil" size={16} />
          <span>改名</span>
        </button>
      )}
    </div>
  );
}

/** Add photos, add or change the note's typed text, and analyze the note again. */
function Supplement({ uid, note }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState("");
  const [error, setError] = useState("");
  const had = note.images?.length ?? 0;
  const photos = usePhotos(MAX_IMAGES - had);
  const total = had + photos.files.length;
  const cost = total || 1;
  const length = text.trim().length;

  const start = () => {
    setText(note.text ?? "");
    setError("");
    setOpen(true);
  };
  const submit = async () => {
    if (!confirm(`要重新分析這篇筆記嗎？會用掉 ${cost} 張今天的分析額度，題目和整理內容會換成新的。`)) return;
    setError("");
    try {
      let added = [];
      if (photos.files.length) {
        added = await uploadPhotos(uid, note.id, photos.files, {
          prefix: `${Date.now().toString(36)}-`,
          onProgress: (sent, n) => setSaving(`上傳照片 ${sent} / ${n}…`),
        });
      }
      setSaving("送出中…");
      await reanalyzeNote(uid, note, text, added);
      setOpen(false);
    } catch (e) {
      setError(e.message?.match(/^無法|文字|空白/) ? e.message : "送出失敗，請檢查網路後再試一次。");
    } finally {
      setSaving("");
    }
  };

  if (!open) {
    return (
      <section className="supplement">
        {note.reanalyzeError && (
          <p className="error small" data-testid="reanalyze-error">上次重新分析失敗：{note.reanalyzeError.message}</p>
        )}
        <button className="button block" onClick={start} data-testid="supplement-open">
          <Icon name="pencil" size={16} /> 補充照片或文字、重新出題
        </button>
      </section>
    );
  }
  return (
    <section className="supplement card">
      <h2>補充照片或文字</h2>
      <p className="muted small">
        AI 會把原本的照片、新加的照片和文字合在一起重新分析，重新整理筆記、單字和文法，並產生新的題目。單字卡的複習進度和闖關紀錄都會保留，新單字會加進單字卡。
      </p>

      <h3 className="form-section">
        加照片 <span className="muted small">選填，目前 {had} 張，最多 {MAX_IMAGES} 張</span>
      </h3>
      {had < MAX_IMAGES ? (
        <PhotoPicker photos={photos} disabled={!!saving} startIndex={had} />
      ) : (
        <p className="muted small">照片已經 {MAX_IMAGES} 張，不能再加了。</p>
      )}

      <label className="field note-text">
        <span className="form-section">文字 <span className="muted small">{had ? "選填" : ""}</span></span>
        <textarea
          value={text}
          rows={6}
          onChange={(e) => setText(e.target.value)}
          placeholder="例如照片裡看不清楚的字、老師口頭說的重點、想多練的例句。"
          disabled={!!saving}
          data-testid="supplement-text"
        />
        <span className={`muted small char-count ${length > MAX_TEXT_CHARS ? "error" : ""}`}>{length} / {MAX_TEXT_CHARS} 字</span>
      </label>
      <p className="muted small">
        重新分析會用掉 {cost} 張今天的分析額度{total ? `（照片共 ${total} 張，每張算 1 張；文字不另外計算）` : ""}。
      </p>
      {(error || photos.error) && <p className="error small">{error || photos.error}</p>}
      <div className="supplement-actions">
        <button
          className="button primary"
          onClick={submit}
          disabled={!!saving || photos.reading || length > MAX_TEXT_CHARS || (!total && !length)}
          data-testid="supplement-submit"
        >
          {saving || "重新分析"}
        </button>
        <button className="button" onClick={() => setOpen(false)} disabled={!!saving}>取消</button>
      </div>
    </section>
  );
}

export default function NoteDetail() {
  const { noteId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [note, setNote] = useState(undefined);
  const [tab, setTab] = useState("notes");
  const [furigana, setFurigana] = useState(true);

  const noteRef = doc(db, "users", user.uid, "notes", noteId);

  useEffect(
    () => onSnapshot(noteRef, (s) => setNote(s.exists() ? { id: s.id, ...s.data() } : null), () => setNote(null)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user.uid, noteId],
  );

  if (note === undefined) return <div className="spinner" />;
  if (note === null) {
    return (
      <div className="empty">
        <p>找不到這篇筆記。</p>
        <Link to="/notes" className="button">回到筆記列表</Link>
      </div>
    );
  }

  const retry = () => updateDoc(noteRef, { status: "queued", updatedAt: serverTimestamp() });
  const remove = async () => {
    if (!confirm("確定要刪除這篇筆記、照片和它的單字卡嗎？")) return;
    await deleteNoteWithCards(user.uid, noteId);
    navigate("/notes", { replace: true });
  };

  const a = note.analysis;
  const stuck = isStuck(note);

  return (
    <>
      <Link to="/notes" className="back">← 筆記列表</Link>
      <div className="note-head">
        <NoteTitle uid={user.uid} note={note} locked={note.status === "analyzing" && !stuck} />
        <div className="note-card-meta">
          <span>{formatDate(note.createdAt)}</span>
          {note.jlptLevels?.map((l) => <span key={l} className={`level level-${l}`}>{l}</span>)}
        </div>
      </div>

      <Photos images={note.images} />
      {note.status !== "done" && note.text && (
        <pre className="card transcript typed-note">{note.text}</pre>
      )}

      {["uploading", "queued", "analyzing"].includes(note.status) && !stuck && <Pending status={note.status} />}

      {stuck && (
        <div className="alert">
          <p>分析好像中斷了，已經超過 15 分鐘沒有結果。可以重新分析，或刪除這篇筆記。</p>
          <button className="button primary small" onClick={retry}>重新分析</button>
        </div>
      )}

      {note.status === "error" && (
        <div className="alert">
          <p>{note.errorMessage || "分析失敗。"}</p>
          {note.errorCode !== "forbidden" && note.errorCode !== "invalid" && (note.images?.length > 0 || !!note.text) && (
            <button className="button primary small" onClick={retry}>重新分析</button>
          )}
        </div>
      )}

      {note.status === "done" && note.reanalyzeError && (
        <div className="alert">
          <p>重新分析失敗：{note.reanalyzeError.message}</p>
          <p className="small">下面是上一次的分析結果。</p>
        </div>
      )}

      {note.status === "done" && a && (
        <>
          {a.warnings?.length > 0 && (
            <div className="alert soft">
              {a.warnings.map((w, i) => <p key={i} className="warn-line"><Icon name="warning" size={18} /> {w}</p>)}
            </div>
          )}
          <nav className="tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`tab ${tab === t.id ? "active" : ""}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {t.id === "corrections" && a.corrections.length > 0 && (
                  <span className="badge">{a.corrections.length}</span>
                )}
              </button>
            ))}
          </nav>
          {note.cardCount > 0 && (
            <p className="cards-note muted small">
              已建立 {note.cardCount} 張單字卡 · <Link to="/review">去複習</Link> · <Link to="/" state={{ focus: note.id }}>到學習路線闖關</Link>
            </p>
          )}
          <label className="toggle">
            <input type="checkbox" checked={furigana} onChange={(e) => setFurigana(e.target.checked)} />
            顯示假名注音
          </label>
          <div className={`analysis ${furigana ? "" : "hide-furigana"}`}>
            <Analysis a={a} tab={tab} />
          </div>
          <Supplement key={note.analyzedAt?.toMillis?.() ?? 0} uid={user.uid} note={note} />
        </>
      )}

      <div className="danger-zone">
        <button className="link-button danger" onClick={remove} disabled={note.status === "analyzing" && !stuck}>
          刪除這篇筆記
        </button>
      </div>
    </>
  );
}
