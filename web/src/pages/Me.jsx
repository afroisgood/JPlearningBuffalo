import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { db } from "../lib/firebase.js";
import { useAuth } from "../lib/auth.jsx";
import { useUserDoc } from "../lib/userdoc.jsx";
import { stationStamps } from "../lib/stamps.js";
import StampBook from "../components/StampBook.jsx";
import { BADGES } from "../lib/economy.js";
import { currentStreak } from "../lib/xp.js";
import Buffalo from "../components/Buffalo.jsx";
import ProfileForm from "../components/ProfileForm.jsx";
import Icon, { Bones, Medal } from "../components/Icon.jsx";

export default function Me() {
  const { user } = useAuth();
  const userDoc = useUserDoc();
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState(null);

  useEffect(() => {
    let live = true;
    getDocs(query(collection(db, "users", user.uid, "notes"), orderBy("createdAt", "asc"))).then(
      (snap) => live && setNotes(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => live && setNotes([]),
    );
    return () => {
      live = false;
    };
  }, [user.uid]);
  const stamps = useMemo(() => (notes ? stationStamps(notes, userDoc) : null), [notes, userDoc]);

  if (!userDoc) return <div className="spinner" />;

  const s = userDoc.stats ?? {};
  const earned = BADGES.filter((b) => userDoc.badges?.[b.id]).length;

  return (
    <>
      {editing || !userDoc.nickname ? (
        <section className="card">
          <ProfileForm userDoc={userDoc} onDone={() => setEditing(false)} />
        </section>
      ) : (
        <section className="me-head">
          <Buffalo mood="happy" size={96} />
          <div>
            <h1>{userDoc.nickname}</h1>
            <button className="link-button small" onClick={() => setEditing(true)}>修改暱稱和頭像</button>
          </div>
        </section>
      )}

      <section className="me-stats">
        <div><strong>{userDoc.xp ?? 0}</strong><span>總經驗值</span></div>
        <div><strong><Icon name="flame" size={18} className="ic-flame" />{currentStreak(userDoc)}</strong><span>連續天數</span></div>
        <div><strong><Icon name="bone" size={18} />{userDoc.bones ?? 0}</strong><span>骨頭</span></div>
        <div><strong>{s.lessons ?? 0}</strong><span>過關次數</span></div>
        <div><strong>{s.units ?? 0}</strong><span>完成單元</span></div>
        <div><strong>{s.cards ?? 0}</strong><span>單字卡複習</span></div>
      </section>

      {stamps ? <StampBook stamps={stamps} /> : <div className="spinner" />}

      <h2 className="section-title">徽章 <span className="muted small">{earned} / {BADGES.length}</span></h2>
      <ul className="badge-grid">
        {BADGES.map((b) => {
          const got = userDoc.badges?.[b.id];
          return (
            <li key={b.id} className={`badge-tile ${got ? "got" : ""}`} title={b.desc}>
              <Medal icon={b.icon} tier={b.tier} locked={!got} size={48} />
              <strong>{b.name}</strong>
              <span className="muted small">{b.desc}</span>
              <span className="small">{got ? <><Icon name="check" size={9} className="ic-ok" /> {got}</> : <Bones>+{b.bones}</Bones>}</span>
            </li>
          );
        })}
      </ul>

      <div className="me-links">
        <Link to="/cards" className="button">管理單字卡</Link>
        <Link to="/mistakes" className="button">錯題本</Link>
      </div>
    </>
  );
}
