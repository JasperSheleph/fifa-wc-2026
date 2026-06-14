import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { SessionProvider, useSession } from "./store/session";
import { SettingsProvider } from "./store/settings";
import { Background } from "./components/Background";
import { PageTransition } from "./components/Motion";
import { NavBar } from "./components/NavBar";
import { Login } from "./pages/Login";
import { Home } from "./pages/Home";
import { Matches } from "./pages/Matches";
import { MyPredictions } from "./pages/MyPredictions";
import { TournamentPicks } from "./pages/TournamentPicks";
import { Rules } from "./pages/Rules";
import { Admin } from "./pages/Admin";

function AnimatedRoutes() {
  const location = useLocation();
  const { session } = useSession();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition><Home /></PageTransition>} />
        <Route path="/matches" element={<PageTransition><Matches /></PageTransition>} />
        <Route path="/mine" element={<PageTransition><MyPredictions /></PageTransition>} />
        <Route path="/tournament" element={<PageTransition><TournamentPicks /></PageTransition>} />
        <Route path="/rules" element={<PageTransition><Rules /></PageTransition>} />
        {session?.is_admin && (
          <Route path="/admin" element={<PageTransition><Admin /></PageTransition>} />
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

function Shell() {
  const { session } = useSession();
  if (!session) return <Login />;
  return (
    <div className="min-h-full pb-20">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-5">
        <AnimatedRoutes />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <SessionProvider>
      <SettingsProvider>
        <HashRouter>
          <Background />
          <Shell />
        </HashRouter>
      </SettingsProvider>
    </SessionProvider>
  );
}
