import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./lib/auth.jsx";
import { configured } from "./lib/firebase.js";
import { UserDocProvider } from "./lib/userdoc.jsx";
import { NotesProvider } from "./lib/notes.jsx";
import Login from "./pages/Login.jsx";
import NoAccess from "./pages/NoAccess.jsx";
import Learn from "./pages/Learn.jsx";

import Buffalo from "./components/Buffalo.jsx";
import BadgeToast from "./components/BadgeToast.jsx";
import Icon from "./components/Icon.jsx";
import { applyStreakFreeze } from "./lib/game.js";

// Pages other than the home page load on first visit, keeping the first
// download small (photo pages also bring in the Storage SDK).
const Lesson = lazy(() => import("./pages/Lesson.jsx"));
const Mistakes = lazy(() => import("./pages/Mistakes.jsx"));
const NoteList = lazy(() => import("./pages/NoteList.jsx"));
const NewNote = lazy(() => import("./pages/NewNote.jsx"));
const NoteDetail = lazy(() => import("./pages/NoteDetail.jsx"));
const Review = lazy(() => import("./pages/Review.jsx"));
const Cards = lazy(() => import("./pages/Cards.jsx"));
const Leaderboard = lazy(() => import("./pages/Leaderboard.jsx"));
const Shop = lazy(() => import("./pages/Shop.jsx"));
const Me = lazy(() => import("./pages/Me.jsx"));

const NAV = [
  { to: "/", label: "學習", icon: "learn", end: true },
  { to: "/notes", label: "筆記", icon: "notes" },
  { to: "/rank", label: "排行榜", icon: "trophy" },
  { to: "/shop", label: "商店", icon: "bone" },
  { to: "/me", label: "我的", icon: "user" },
];

/** Spends streak freezes on days missed since the last visit. */
function StreakKeeper({ uid }) {
  useEffect(() => {
    applyStreakFreeze(uid).catch(() => {});
  }, [uid]);
  return null;
}

function NavLinks({ className }) {
  return (
    <nav className={className}>
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end}>
          <Icon name={n.icon} className="nav-icon" />
          <span className="nav-label">{n.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export default function App() {
  const { state, user, signOut } = useAuth();
  const location = useLocation();

  if (!configured) {
    return (
      <main className="center-page">
        <h1>尚未設定 Firebase</h1>
        <p>請在 web/src/firebase-config.js 填入 Firebase 專案設定（見 docs/SETUP.md）。</p>
      </main>
    );
  }
  if (state === "loading") return <main className="center-page"><div className="spinner" /></main>;
  if (state === "signedOut") return <Login />;
  if (state === "denied") return <NoAccess />;

  // Lessons take the whole screen, without the navigation.
  const inLesson = /^\/(learn|practice)(\/|$)/.test(location.pathname);

  return (
    <UserDocProvider uid={user.uid}>
      <NotesProvider uid={user.uid}>
        <StreakKeeper uid={user.uid} />
        <BadgeToast quiet={inLesson} />
        {inLesson ? (
          <Suspense fallback={<div className="lesson"><div className="spinner" /></div>}>
            <Routes>
              <Route path="/learn/:noteId/:level" element={<Lesson mode="lesson" />} />
              <Route path="/practice" element={<Lesson mode="practice" />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        ) : (
          <>
            <header className="topbar">
              <Link to="/" className="brand">
                <Buffalo size={38} className="brand-dog" />
                <span className="brand-text">
                  <span className="brand-name">日文筆記本</span>
                  <span className="brand-sub">NIHONGO LINE</span>
                </span>
              </Link>
              <NavLinks className="topnav" />
              <div className="topbar-user">
                {user.photoURL && <img src={user.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" />}
                <button className="link-button" onClick={signOut}>登出</button>
              </div>
            </header>
            <main className="page">
              <Suspense fallback={<div className="spinner" />}>
                <Routes>
                  <Route path="/" element={<Learn />} />
                  <Route path="/notes" element={<NoteList />} />
                  <Route path="/new" element={<NewNote />} />
                  <Route path="/notes/:noteId" element={<NoteDetail />} />
                  <Route path="/review" element={<Review />} />
                  <Route path="/cards" element={<Cards />} />
                  <Route path="/mistakes" element={<Mistakes />} />
                  <Route path="/rank" element={<Leaderboard />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/me" element={<Me />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </main>
            <NavLinks className="bottomnav" />
          </>
        )}
      </NotesProvider>
    </UserDocProvider>
  );
}
