import { NavLink } from "react-router";

/** Areas planned for later milestones; shown as disabled placeholders for now. */
const UPCOMING = ["Plan", "Calendar", "Activities", "Progress", "Coach"] as const;

export function NavBar() {
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-1 text-sm">
      <NavLink
        to="/"
        end
        className={({ isActive }) =>
          `rounded-lg px-3 py-1.5 font-medium transition-colors ${
            isActive ? "bg-white/15 text-white" : "text-mint-100 hover:bg-white/10"
          }`
        }
      >
        Home
      </NavLink>
      {UPCOMING.map((label) => (
        <span
          key={label}
          aria-disabled="true"
          title="Coming in a later milestone"
          className="cursor-not-allowed rounded-lg px-3 py-1.5 text-mint-100/50"
        >
          {label}
        </span>
      ))}
    </nav>
  );
}
