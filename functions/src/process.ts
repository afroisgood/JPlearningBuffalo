import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { logger } from "firebase-functions";
import { describeError, type Analyzer, type NoteImage } from "./claude.js";

export const MAX_IMAGES_PER_NOTE = 6;
/** Longest typed note, in characters. */
export const MAX_TEXT_CHARS = 8000;
export const DEFAULT_DAILY_LIMIT = 10;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface StoredImage {
  path: string;
  contentType: string;
}

export interface Deps {
  db: Firestore;
  /** Reads an object from Cloud Storage. */
  download: (path: string) => Promise<Buffer>;
  /** Returns the user's sign-in email, or undefined. */
  getEmail: (uid: string) => Promise<string | undefined>;
  analyzer: Analyzer;
  now?: Date;
}

/** The calendar day in Taiwan, used to key daily usage. */
export function dateKey(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function validImages(value: unknown, uid: string, noteId: string): StoredImage[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_IMAGES_PER_NOTE) return null;
  const prefix = `users/${uid}/notes/${noteId}/`;
  for (const img of value) {
    if (
      !img ||
      typeof img.path !== "string" ||
      !img.path.startsWith(prefix) ||
      img.path.includes("..") ||
      !ALLOWED_TYPES.includes(img.contentType)
    ) {
      return null;
    }
  }
  return value as StoredImage[];
}

/** A typed note's text, trimmed, or null if it is empty or too long. */
export function validText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= 1 && text.length <= MAX_TEXT_CHARS ? text : null;
}

/**
 * What a queued note holds: photos, typed text, or both. Returns an error
 * message the user can read when neither is usable.
 */
export function noteContent(
  data: { images?: unknown; text?: unknown },
  uid: string,
  noteId: string,
): { images: StoredImage[]; text: string | null } | { error: string } {
  const rawImages = Array.isArray(data.images) ? data.images : [];
  const hasText = typeof data.text === "string" && data.text.trim() !== "";
  const images = rawImages.length ? validImages(rawImages, uid, noteId) : [];
  if (!images) return { error: `照片資料有誤，每篇筆記最多 ${MAX_IMAGES_PER_NOTE} 張照片。` };
  const text = hasText ? validText(data.text) : null;
  if (hasText && !text) return { error: `筆記文字最多 ${MAX_TEXT_CHARS} 個字。` };
  if (!images.length && !text) return { error: "筆記裡沒有照片也沒有文字。" };
  return { images, text };
}

/** Photos count one each; text alone counts as one; text with photos is free. */
export const noteCost = (c: { images: unknown[]; text: string | null }) => (c.images.length ? c.images.length : 1);

/**
 * The note update for a failed analysis. A note that already has an analysis
 * (it was being analyzed again) goes back to "done" and keeps it, with the
 * error in reanalyzeError; otherwise it becomes an "error" note.
 */
export function failUpdate(hasAnalysis: boolean, code: string, message: string) {
  return hasAnalysis
    ? { status: "done", reanalyzeError: { code, message } }
    : { status: "error", errorCode: code, errorMessage: message };
}

async function fail(ref: FirebaseFirestore.DocumentReference, hasAnalysis: boolean, code: string, message: string) {
  await ref.update({ ...failUpdate(hasAnalysis, code, message), updatedAt: FieldValue.serverTimestamp() });
}

/**
 * Analyzes a note whose status is "queued": checks the allowlist and daily
 * limit, sends its photos and/or typed text to Claude and stores the result
 * on the note. See noteCost for how it counts toward the daily limit.
 */
export async function processQueuedNote(deps: Deps, uid: string, noteId: string): Promise<void> {
  const { db } = deps;
  const noteRef = db.doc(`users/${uid}/notes/${noteId}`);

  const email = (await deps.getEmail(uid))?.toLowerCase();
  const allowed = email ? (await db.doc(`allowlist/${email}`).get()).exists : false;
  if (!allowed) {
    const hasAnalysis = !!(await noteRef.get()).get("analysis");
    await fail(noteRef, hasAnalysis, "forbidden", "這個帳號不在白名單中，無法使用分析功能。");
    return;
  }

  const day = dateKey(deps.now ?? new Date());
  const usageRef = db.doc(`users/${uid}/usage/${day}`);

  // Claim the note and reserve quota in one transaction, so a note is never
  // analyzed twice and the daily limit holds under concurrent uploads.
  const claim = await db.runTransaction(async (tx) => {
    const [note, usage, settings] = await Promise.all([
      tx.get(noteRef),
      tx.get(usageRef),
      tx.get(db.doc("config/settings")),
    ]);
    if (!note.exists || note.get("status") !== "queued") return { kind: "skip" as const };

    const content = noteContent({ images: note.get("images"), text: note.get("text") }, uid, noteId);
    const hasAnalysis = !!note.get("analysis");
    if ("error" in content) {
      tx.update(noteRef, { ...failUpdate(hasAnalysis, "invalid", content.error), updatedAt: FieldValue.serverTimestamp() });
      return { kind: "skip" as const };
    }
    const { images, text } = content;
    const cost = noteCost(content);

    const limit = Number(settings.get("dailyLimit") ?? DEFAULT_DAILY_LIMIT);
    const used = Number(usage.get("count") ?? 0);
    if (used + cost > limit) {
      const message = `已達今日分析上限（每天 ${limit} 張，今天已用 ${used} 張）。明天再試，或請管理員調整上限。`;
      tx.update(noteRef, { ...failUpdate(hasAnalysis, "limit", message), updatedAt: FieldValue.serverTimestamp() });
      return { kind: "skip" as const };
    }

    tx.set(usageRef, { count: used + cost }, { merge: true });
    tx.update(noteRef, {
      status: "analyzing",
      errorCode: FieldValue.delete(),
      errorMessage: FieldValue.delete(),
      reanalyzeError: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return {
      kind: "claimed" as const,
      hasAnalysis,
      images,
      text,
      cost,
      title: note.get("title") as string | undefined,
    };
  });

  if (claim.kind === "skip") return;

  try {
    const images: NoteImage[] = await Promise.all(
      claim.images.map(async (img) => ({
        mediaType: img.contentType as NoteImage["mediaType"],
        base64: (await deps.download(img.path)).toString("base64"),
      })),
    );

    const result = await deps.analyzer({ images, text: claim.text ?? undefined }, claim.title?.trim() || undefined);
    // Typed text is kept as the user wrote it: it is the whole transcript of
    // a text-only note, and follows the photos' transcript otherwise.
    if (claim.text) {
      result.analysis.transcript = claim.images.length
        ? `${result.analysis.transcript.trim()}\n\n--- 打字補充 ---\n${claim.text}`
        : claim.text;
    }

    await noteRef.update({
      status: "done",
      title: claim.title?.trim() || result.analysis.title,
      jlptLevels: result.analysis.jlptLevels,
      analysis: result.analysis,
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      analyzedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    const message = describeError(err);
    logger.error("analysis failed", {
      uid,
      noteId,
      message,
      error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    });
    // Give the quota back: the user did not get a result.
    await usageRef.set({ count: FieldValue.increment(-claim.cost) }, { merge: true });
    await fail(noteRef, claim.hasAnalysis, "failed", message);
  }
}
