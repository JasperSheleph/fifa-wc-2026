import { Link, NavLink } from "react-router-dom";
import { useSession } from "../store/session";

const tabs = [
  { to: "/", label: "Home", icon: "🏆", end: true },
  { to: "/matches", label: "Matches", icon: "⚽" },
  { to: "/mine", label: "My Picks", icon: "📊" },
  { to: "/tournament", label: "Tourney", icon: "⭐" },
  { to: "/rules", label: "Rules", icon: "📖" },
];

export function NavBar() {
  const { session, logout } = useSession();

  return (
    <>
      {/* top bar */}
      <header className="sticky top-0 z-20 border-b border-white/5 bg-ink-900/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <Link to="/" className="group flex items-center gap-2">
            <img src="./favicon.svg" alt="" className="h-8 w-8 rounded-lg shadow-neon" />
            <div className="leading-none">
              <div className="font-display text-lg font-bold tracking-tight text-accent">Zumaka</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-slate-500">by Jasper</div>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-300">{session?.name}</span>
            <button onClick={logout} className="text-xs text-slate-500 hover:text-slate-300">
              Log out
            </button>
          </div>
        </div>
      </header>

      {/* bottom nav (mobile-first) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-ink-900/85 backdrop-blur-md">
        <div className="mx-auto grid max-w-2xl grid-cols-6">
          {tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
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
                `flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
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
