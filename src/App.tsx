import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { SessionProvider, useSession } from "./store/session";
import { NavBar } from "./components/NavBar";
import { Login } from "./pages/Login";
import { Matches } from "./pages/Matches";
import { MyPredictions } from "./pages/MyPredictions";
import { Leaderboard } from "./pages/Leaderboard";
import { TournamentPicks } from "./pages/TournamentPicks";
import { Admin } from "./pages/Admin";

function Shell() {
  const { session } = useSession();

  if (!session) return <Login />;

  return (
    <div className="min-h-full pb-20">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <Routes>
          <Route path="/matches" element={<Matches />} />
          <Route path="/mine" element={<MyPredictions />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/tournament" element={<TournamentPicks />} />
          {session.is_admin && <Route path="/admin" element={<Admin />} />}
          <Route path="*" element={<Navigate to="/matches" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <HashRouter>
        <Shell />
      </HashRouter>
    </SessionProvider>
  );
}
