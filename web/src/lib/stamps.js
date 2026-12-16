// Station stamps (駅スタンプ): one per unit, collected when all its levels are passed.

import { buildPool, unitLevels } from "./lessons.js";
import { dayKey } from "./srs.js";

const millis = (t) => (typeof t?.toMillis === "function" ? t.toMillis() : t instanceof Date ? t.getTime() : null);

/**
 * Every unit along the route (notes in route order), with whether its stamp
 * is collected. Notes that can't be studied (still analyzing, failed) have no
 * station. { noteId, no, title, done, perfect, on }
 */
export function stationStamps(notes, userDoc) {
  const pool = buildPool(notes);
  const out = [];
  notes.forEach((note, i) => {
    const levels = unitLevels(note, pool);
    if (!levels.length) return;
    const unit = userDoc?.lessons?.[note.id] ?? {};
    const done = levels.every((l) => unit[l.key]?.done);
    const times = levels.map((l) => millis(unit[l.key]?.at)).filter((t) => t !== null);
    out.push({
      noteId: note.id,
      no: i + 1,
      title: note.title || note.analysis?.title || "無題",
      done,
      perfect: done && levels.every((l) => unit[l.key]?.perfect),
      on: done && times.length ? dayKey(new Date(Math.max(...times))) : "",
    });
  });
  return out;
}

/** Facts about the stamp book used by badges. */
export function stampContext(stamps) {
  return { stationsTotal: stamps.length, stationsDone: stamps.filter((s) => s.done).length };
}

/** Ink colours for stamps, picked by station number. */
export const STAMP_INKS = ["#d23c2a", "#1d2a4a", "#2a8c82", "#7a3e8c", "#b5651d"];
export const stampInk = (no) => STAMP_INKS[(no - 1) % STAMP_INKS.length];

/** A small, steady tilt per station so stamps look hand-pressed. */
export const stampTilt = (no) => ((no * 37) % 21) - 10;
