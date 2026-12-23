import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { uploadJpeg } from "../lib/storage.js";
import { useAuth } from "../lib/auth.jsx";
import { resizeImage } from "../lib/image.js";
import { readablePhoto } from "../lib/heic.js";
import { todayKey } from "../lib/dates.js";
import Icon from "../components/Icon.jsx";
import { DEFAULT_DAILY_LIMIT, MAX_IMAGES, MAX_TEXT_CHARS } from "../lib/constants.js";

export default function NewNote() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const cameraInput = useRef(null);
  const galleryInput = useRef(null);
  const [files, setFiles] = useState([]); // { file, url }
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [quota, setQuota] = useState(null); // { used, limit }

  useEffect(() => {
    Promise.all([
      getDoc(doc(db, "users", user.uid, "usage", todayKey())),
      getDoc(doc(db, "config", "settings")),
    ]).then(
      ([usage, settings]) =>
        setQuota({
          used: usage.get("count") ?? 0,
          limit: settings.get("dailyLimit") ?? DEFAULT_DAILY_LIMIT,
        }),
      () => setQuota(null),
    );
  }, [user.uid]);

  // Free the preview URLs when leaving the page.
  const filesRef = useRef(files);
  filesRef.current = files;
  useEffect(() => () => filesRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const addFiles = async (list) => {
    setError("");
    const picked = Array.from(list ?? []).filter(
      (f) => f.type.startsWith("image/") || f.type === "" || /\.(heic|heif)$/i.test(f.name),
    );
    const room = MAX_IMAGES - filesRef.current.length;
    if (picked.length > room) setError(`每篇筆記最多 ${MAX_IMAGES} 張照片。`);
    const chosen = picked.slice(0, room);
    if (!chosen.length) return;

    // HEIC photos are turned into JPEG first where the browser cannot read them.
    setBusy("讀取照片…");
    const added = [];
    const failed = [];
    for (const f of chosen) {
      try {
        const file = await readablePhoto(f);
        added.push({ file, url: URL.createObjectURL(file) });
      } catch (e) {
        failed.push(e.message);
      }
    }
    setBusy("");
    if (failed.length) setError(failed.join(" "));
    setFiles((prev) => [...prev, ...added]);
  };

  const remove = (i) => {
    URL.revokeObjectURL(files[i].url);
    setFiles((prev) => prev.filter((_, j) => j !== i));
  };
  const move = (i, d) =>
    setFiles((prev) => {
      const next = [...prev];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });

  const textLength = text.trim().length;
  const hasPhotos = files.length > 0;
  const hasText = textLength > 0;
  // Photos count one each toward the daily limit; text alone counts as one,
  // and text added to photos counts nothing.
  const cost = hasPhotos ? files.length : hasText ? 1 : 0;
  const remaining = quota ? Math.max(0, quota.limit - quota.used) : null;
  const overQuota = remaining !== null && cost > remaining;
  const ready = (hasPhotos || hasText) && textLength <= MAX_TEXT_CHARS;

  const submit = async () => {
    if (!ready || busy) return;
    setError("");
    const noteRef = doc(collection(db, "users", user.uid, "notes"));
    try {
      setBusy(hasPhotos ? "建立筆記…" : "儲存筆記…");
      await setDoc(noteRef, {
        status: "uploading",
        source: hasPhotos ? (hasText ? "mixed" : "photo") : "text",
        ...(hasText ? { text: text.trim() } : {}),
        title: title.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!hasPhotos) {
        await updateDoc(noteRef, { status: "queued", updatedAt: serverTimestamp() });
        navigate(`/notes/${noteRef.id}`, { replace: true });
        return;
      }

      // Shrink photos one at a time (a full-size photo takes a lot of memory)
      // and upload each in the background while the next one is shrunk.
      let sent = 0;
      const uploads = [];
      setBusy(`上傳照片 0 / ${files.length}…`);
      for (let i = 0; i < files.length; i++) {
        const blob = await resizeImage(files[i].file);
        const path = `users/${user.uid}/notes/${noteRef.id}/${i}.jpg`;
        const upload = uploadJpeg(path, blob).then(() => {
          sent += 1;
          setBusy(`上傳照片 ${sent} / ${files.length}…`);
          return { path, contentType: "image/jpeg" };
        });
        upload.catch(() => {}); // reported by Promise.all below, even if a later photo fails first
        uploads.push(upload);
      }
      const images = await Promise.all(uploads);

      await updateDoc(noteRef, { images, status: "queued", updatedAt: serverTimestamp() });
      navigate(`/notes/${noteRef.id}`, { replace: true });
    } catch (e) {
      // Drop the half-made note; its uploaded photos are removed with it.
      deleteDoc(noteRef).catch(() => {});
      setError(e.message?.startsWith("無法") ? e.message : hasPhotos ? "上傳失敗，請檢查網路後再試一次。" : "儲存失敗，請檢查網路後再試一次。");
      setBusy("");
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>新增筆記</h1>
      </div>

      <h2 className="form-section">照片 <span className="muted small">選填</span></h2>
      <div className="upload-actions">
        <button className="button big" onClick={() => cameraInput.current.click()} disabled={!!busy}>
          <Icon name="camera" size={22} /> 拍照
        </button>
        <button className="button big" onClick={() => galleryInput.current.click()} disabled={!!busy}>
          <Icon name="image" size={20} /> 從相簿選擇
        </button>
        <input
          ref={cameraInput}
          type="file"
          accept="image/*,.heic,.heif"
          capture="environment"
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={galleryInput}
          type="file"
          accept="image/*,.heic,.heif"
          multiple
          hidden
          data-testid="gallery-input"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <p className="muted small">
        同一份筆記有好幾頁可以一起上傳（最多 {MAX_IMAGES} 張），會依順序合併分析。
      </p>

      {files.length > 0 && (
        <ol className="previews">
          {files.map((f, i) => (
            <li key={f.url}>
              <img src={f.url} alt={`第 ${i + 1} 張`} />
              <span className="preview-index">{i + 1}</span>
              <div className="preview-tools">
                <button onClick={() => move(i, -1)} disabled={i === 0 || !!busy} aria-label="往前移">←</button>
                <button onClick={() => remove(i)} disabled={!!busy} aria-label="移除"><Icon name="close" size={14} /></button>
                <button onClick={() => move(i, 1)} disabled={i === files.length - 1 || !!busy} aria-label="往後移">→</button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <label className="field note-text">
        <span className="form-section">文字 <span className="muted small">選填</span></span>
        <textarea
          value={text}
          rows={hasPhotos ? 5 : 10}
          placeholder={
            hasPhotos
              ? "想補充的內容可以打在這裡，例如照片裡看不清楚的字、老師口頭說的重點。"
              : "也可以只打字不拍照，中日文混著寫也可以。例如：\n〜てしまう：（不小心）…了\n宿題を忘れてしまった。我把作業忘了。"
          }
          onChange={(e) => setText(e.target.value)}
          disabled={!!busy}
          data-testid="note-text"
        />
        <span className={`muted small char-count ${textLength > MAX_TEXT_CHARS ? "error" : ""}`}>
          {textLength} / {MAX_TEXT_CHARS} 字
        </span>
      </label>

      <label className="field">
        <span>標題（選填，留空由 AI 命名）</span>
        <input
          type="text"
          value={title}
          maxLength={80}
          placeholder="例如：大家的日本語 第12課"
          onChange={(e) => setTitle(e.target.value)}
          disabled={!!busy}
        />
      </label>

      {quota && (
        <p className={`muted small ${overQuota ? "error" : ""}`}>
          今日還可以分析 {remaining} 張（每天 {quota.limit} 張）。只有文字的筆記算 1 張，跟照片一起送出的文字不另外計算。
        </p>
      )}
      {!hasPhotos && !hasText && <p className="muted small">照片和文字至少要有一項。</p>}
      {error && <p className="error">{error}</p>}

      <button
        className="button primary block"
        onClick={submit}
        disabled={!ready || !!busy || overQuota}
        data-testid="submit-note"
      >
        {busy || (hasPhotos ? `上傳並分析（${files.length} 張${hasText ? "＋文字" : ""}）` : "儲存並分析")}
      </button>
    </>
  );
}
