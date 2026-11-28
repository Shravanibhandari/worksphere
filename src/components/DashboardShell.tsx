import type { ReactNode } from "react";
import { ROLE_CONFIG, type Role } from "@/lib/roles";
import { LogoutButton } from "./LogoutButton";
import { Sidebar } from "./Sidebar";

// Server Component: it only arranges the page. Interactive bits are separate Client Components.
export function DashboardShell({ role, userName, children }: { role: Role; userName: string; children: ReactNode }) {
  const config = ROLE_CONFIG[role];
  return (
    <div className="min-h-screen md:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to main content
      </a>
      <aside className={`${config.accentClass} p-4 text-white md:w-60 md:shrink-0`}>
        <p className="text-lg font-semibold">WorkSphere</p>
        <p className="mb-4 text-sm text-white/80">{config.label}</p>
        <Sidebar items={config.nav} />
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-between border-b border-line bg-white px-4 py-3 md:px-8">
          <p className="text-sm text-slate-700">
            Signed in as <span className="font-medium text-ink">{userName}</span>
          </p>
          <LogoutButton />
        </header>
        <main id="main" className="mx-auto max-w-4xl px-4 py-6 md:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
