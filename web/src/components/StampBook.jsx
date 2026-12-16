// The station stamp book (駅スタンプ帳): one page per six stations, flipped with arrows.

import { useState } from "react";
import { Link } from "react-router-dom";
import Stamp from "./Stamp.jsx";
import Icon from "./Icon.jsx";
import { stampInk, stampTilt } from "../lib/stamps.js";

const PER_PAGE = 6;

export default function StampBook({ stamps }) {
  const done = stamps.filter((s) => s.done).length;
  const pages = Math.max(1, Math.ceil(stamps.length / PER_PAGE));
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState("next");
  const shown = stamps.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);
  const all = stamps.length >= 3 && done === stamps.length;

  const go = (d) => {
    setDir(d > 0 ? "next" : "prev");
    setPage((p) => Math.min(pages - 1, Math.max(0, p + d)));
  };

  return (
    <section className="stamp-book" data-testid="stamp-book">
      <header className="stamp-book-head">
        <span className="retro-title">駅スタンプ帳</span>
        <span className="stamp-count">{done} / {stamps.length} 駅</span>
      </header>
      {stamps.length === 0 ? (
        <p className="muted small stamp-empty">
          完成一個單元的三關，就能在這裡蓋上那一站的印章。<Link to="/">去學習</Link>
        </p>
      ) : (
        <>
          <ol key={page} className={`stamp-page flip-${dir}`}>
            {shown.map((s) => (
              <li key={s.noteId} className={`stamp-slot ${s.done ? "got" : ""}`} data-done={s.done ? "true" : undefined}>
                {s.done ? (
                  <Stamp title={s.title} no={s.no} on={s.on} ink={stampInk(s.no)} tilt={stampTilt(s.no)} size={104} />
                ) : (
                  <div className="stamp-missing" aria-label={`${s.title} 還沒蓋章`}>
                    <span>L{s.no}</span>
                    <small>未到站</small>
                  </div>
                )}
                <span className="stamp-name">{s.title}{s.perfect && <span className="stamp-perfect" title="三關都全對"><Icon name="star" size={9} label="三關都全對" /></span>}</span>
              </li>
            ))}
          </ol>
          {pages > 1 && (
            <nav className="stamp-nav">
              <button className="button small" onClick={() => go(-1)} disabled={page === 0} aria-label="上一頁">◀</button>
              <span className="muted small">{page + 1} / {pages}</span>
              <button className="button small" onClick={() => go(1)} disabled={page === pages - 1} aria-label="下一頁">▶</button>
            </nav>
          )}
          {all && <p className="stamp-all">全線制霸！所有車站都蓋到章了</p>}
        </>
      )}
    </section>
  );
}
