import { Link, Outlet } from "react-router";

import { DevBanner } from "./DevBanner";
import { Logo } from "./Logo";
import { NavBar } from "./NavBar";

export function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="bg-pine-900">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <Link to="/" aria-label="RunCloud home">
            <Logo />
          </Link>
          <NavBar />
        </div>
      </header>
      <DevBanner />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        RunCloud – AI running coach · Cloud Computing course project
      </footer>
    </div>
  );
}
