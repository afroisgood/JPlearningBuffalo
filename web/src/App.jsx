import { Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth.jsx";
import { configured } from "./lib/firebase.js";
import Login from "./pages/Login.jsx";
import NoAccess from "./pages/NoAccess.jsx";
import NoteList from "./pages/NoteList.jsx";
import NewNote from "./pages/NewNote.jsx";
import NoteDetail from "./pages/NoteDetail.jsx";
import Review from "./pages/Review.jsx";
import Cards from "./pages/Cards.jsx";

export default function App() {
  const { state, user, signOut } = useAuth();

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

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">あ</span> <span className="brand-name">日文筆記本</span>
        </Link>
        <nav className="topnav">
          <NavLink to="/" end>筆記</NavLink>
          <NavLink to="/review">複習</NavLink>
          <NavLink to="/cards">單字卡</NavLink>
        </nav>
        <div className="topbar-user">
          {user.photoURL && <img src={user.photoURL} alt="" className="avatar" referrerPolicy="no-referrer" />}
          <button className="link-button" onClick={signOut}>登出</button>
        </div>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<NoteList />} />
          <Route path="/new" element={<NewNote />} />
          <Route path="/notes/:noteId" element={<NoteDetail />} />
          <Route path="/review" element={<Review />} />
          <Route path="/cards" element={<Cards />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
