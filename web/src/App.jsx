import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./lib/auth.jsx";
import { configured } from "./lib/firebase.js";
import { UserDocProvider } from "./lib/userdoc.jsx";
import Login from "./pages/Login.jsx";
import NoAccess from "./pages/NoAccess.jsx";
import Learn from "./pages/Learn.jsx";
import Lesson from "./pages/Lesson.jsx";
import Mistakes from "./pages/Mistakes.jsx";
import NoteList from "./pages/NoteList.jsx";
import NewNote from "./pages/NewNote.jsx";
import NoteDetail from "./pages/NoteDetail.jsx";
import Review from "./pages/Review.jsx";
import Cards from "./pages/Cards.jsx";
import Buffalo from "./components/Buffalo.jsx";

const NAV = [
  { to: "/", label: "學習", icon: "🐾", end: true },
  { to: "/notes", label: "筆記", icon: "📒" },
  { to: "/review", label: "複習", icon: "🃏" },
  { to: "/mistakes", label: "錯題本", icon: "📕" },
];

function NavLinks({ className }) {
  return (
    <nav className={className}>
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end}>
          <span className="nav-icon" aria-hidden="true">{n.icon}</span>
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
      {inLesson ? (
        <Routes>
          <Route path="/learn/:noteId/:level" element={<Lesson mode="lesson" />} />
          <Route path="/practice" element={<Lesson mode="practice" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        <>
          <header className="topbar">
            <Link to="/" className="brand">
              <Buffalo size={34} className="brand-dog" /> <span className="brand-name">日文筆記本</span>
            </Link>
            <NavLinks className="topnav" />
            <div className="topbar-user">
              {user.photoURL && <img src={user.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" />}
              <button className="link-button" onClick={signOut}>登出</button>
            </div>
          </header>
          <main className="page">
            <Routes>
              <Route path="/" element={<Learn />} />
              <Route path="/notes" element={<NoteList />} />
              <Route path="/new" element={<NewNote />} />
              <Route path="/notes/:noteId" element={<NoteDetail />} />
              <Route path="/review" element={<Review />} />
              <Route path="/cards" element={<Cards />} />
              <Route path="/mistakes" element={<Mistakes />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <NavLinks className="bottomnav" />
        </>
      )}
    </UserDocProvider>
  );
}
