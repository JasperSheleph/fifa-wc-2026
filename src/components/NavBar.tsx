import { NavLink } from "react-router-dom";
import { useSession } from "../store/session";

const tabs = [
  { to: "/matches", label: "Matches", icon: "⚽" },
  { to: "/mine", label: "My Picks", icon: "📋" },
  { to: "/leaderboard", label: "Ranks", icon: "🏆" },
  { to: "/tournament", label: "Tourney", icon: "⭐" },
];

export function NavBar() {
  const { session, logout } = useSession();

  return (
    <>
      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-white/5 bg-ink-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="font-display text-lg font-bold tracking-tight">
            <span className="text-accent">WC26</span> Predictor
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-300">{session?.name}</span>
            <button onClick={logout} className="text-xs text-slate-500 hover:text-slate-300">
              Log out
            </button>
          </div>
        </div>
      </header>

      {/* bottom nav (mobile-first) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-ink-900/90 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                  isActive ? "text-accent" : "text-slate-500 hover:text-slate-300"
                }`
              }
            >
              <span className="text-base">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
          {session?.is_admin ? (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                  isActive ? "text-accent" : "text-slate-500 hover:text-slate-300"
                }`
              }
            >
              <span className="text-base">🛠</span>
              Admin
            </NavLink>
          ) : (
            <span className="py-2.5" />
          )}
        </div>
      </nav>
    </>
  );
}
