import { NavLink } from "react-router";

import { useAuth } from "../auth/AuthContext";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 font-medium transition-colors ${
    isActive ? "bg-white/15 text-white" : "text-mint-100 hover:bg-white/10"
  }`;

/** Main areas; `upcoming` ones are placeholders for later milestones. */
const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", upcoming: false },
  { to: "/plan", label: "Training Plan", upcoming: false },
  { to: "/activities", label: "Activities", upcoming: false },
  { to: "/garmin", label: "Garmin", upcoming: false },
  { to: "/progress", label: "Progress", upcoming: false },
  { to: "/coach", label: "AI Coach", upcoming: false },
  { to: "/availability", label: "Availability", upcoming: false },
  { to: "/settings", label: "Settings", upcoming: false },
] as const;

export function NavBar() {
  const { status, account, login, register, logout } = useAuth();

  if (status !== "authenticated") {
    return (
      <nav aria-label="Main" className="flex items-center gap-2 text-sm">
        {status === "unauthenticated" && (
          <>
            <button type="button" onClick={() => void login()} className={linkClass({ isActive: false })}>
              Sign in
            </button>
            <button
              type="button"
              onClick={() => void register()}
              className="rounded-lg bg-ember-500 px-3 py-1.5 font-semibold text-white hover:bg-ember-400"
            >
              Create account
            </button>
          </>
        )}
      </nav>
    );
  }

  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-1 text-sm">
      {NAV_ITEMS.map((item) => (
        <NavLink key={item.to} to={item.to} className={linkClass}>
          {item.label}
          {item.upcoming && <span className="ml-1 text-[10px] uppercase text-ember-400">soon</span>}
        </NavLink>
      ))}
      <span className="ml-3 hidden text-mint-100/80 md:inline" title={account?.username ?? ""}>
        {account?.name ?? account?.username}
      </span>
      <button
        type="button"
        onClick={() => void logout()}
        className="ml-2 rounded-lg border border-white/30 px-3 py-1.5 font-medium text-white hover:bg-white/10"
      >
        Sign out
      </button>
    </nav>
  );
}
