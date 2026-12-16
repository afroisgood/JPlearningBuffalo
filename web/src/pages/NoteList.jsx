import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { getDownloadURL, ref } from "firebase/storage";
import { db, storage } from "../lib/firebase.js";
import { useAuth } from "../lib/auth.jsx";
import { JLPT_LEVELS, STATUS_LABEL } from "../lib/constants.js";
import { formatDate } from "../lib/dates.js";
import { ensureCards } from "../lib/cards.js";
import Icon from "../components/Icon.jsx";

function Thumb({ path, typed }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (path) getDownloadURL(ref(storage, path)).then(setUrl, () => setUrl(null));
  }, [path]);
  if (typed) {
    return (
      <div className="thumb thumb-text" aria-hidden="true">
        <Icon name="notes" size={30} />
      </div>
    );
  }
  return <div className="thumb">{url && <img src={url} alt="" loading="lazy" />}</div>;
}

export default function NoteList() {
  const { user } = useAuth();
  const [notes, setNotes] = useState(null);
  const [error, setError] = useState("");
  const [level, setLevel] = useState("all");
  const [search, setSearch] = useState("");

  // Turn finished notes into flashcards (including notes from before cards existed).
  const cardKey = (notes ?? []).map((n) => `${n.id}:${n.cardCount ?? ""}`).join(",");
  useEffect(() => {
    (notes ?? []).forEach((n) => ensureCards(user.uid, n).catch(() => {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardKey, user.uid]);

  useEffect(() => {
    const q = query(collection(db, "users", user.uid, "notes"), orderBy("createdAt", "desc"));
    return onSnapshot(
      q,
      (snap) => setNotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setError("無法載入筆記，請重新整理頁面。"),
    );
  }, [user.uid]);

  const term = search.trim().toLowerCase();
  const shown = (notes ?? []).filter(
    (n) =>
      (level === "all" || n.jlptLevels?.includes(level)) &&
      (!term ||
        n.title?.toLowerCase().includes(term) ||
        n.analysis?.transcript?.toLowerCase().includes(term)),
  );

  return (
    <>
      <div className="page-head">
        <h1>我的筆記</h1>
        <Link to="/new" className="button primary">＋ 新增筆記</Link>
      </div>

      <div className="filters">
        <input
          type="search"
          className="search"
          placeholder="搜尋標題或內容"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="chips" role="group" aria-label="JLPT 等級">
          {["all", ...JLPT_LEVELS].map((l) => (
            <button
              key={l}
              className={`chip ${level === l ? "active" : ""}`}
              onClick={() => setLevel(l)}
            >
              {l === "all" ? "全部" : l}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {notes === null && !error && <div className="spinner" />}
      {notes?.length === 0 && (
        <div className="empty">
          <p>還沒有筆記。</p>
          <p className="muted">拍一張日文筆記或直接打字輸入，AI 會幫你整理文法和單字。</p>
          <Link to="/new" className="button primary">新增第一份筆記</Link>
        </div>
      )}
      {notes?.length > 0 && shown.length === 0 && <p className="muted">沒有符合條件的筆記。</p>}

      <ul className="note-list">
        {shown.map((n) => (
          <li key={n.id}>
            <Link to={`/notes/${n.id}`} className="note-card">
              <Thumb path={n.images?.[0]?.path} typed={n.source === "text"} />
              <div className="note-card-body">
                <div className="note-card-title">{n.title || "（未命名筆記）"}</div>
                <div className="note-card-meta">
                  <span>{formatDate(n.createdAt)}</span>
                  {n.images?.length > 1 && <span>{n.images.length} 張</span>}
                  {n.source === "text" && <span>文字筆記</span>}
                  {n.jlptLevels?.map((l) => (
                    <span key={l} className={`level level-${l}`}>{l}</span>
                  ))}
                  {n.status !== "done" && (
                    <span className={`status status-${n.status}`}>{STATUS_LABEL[n.status] ?? n.status}</span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
