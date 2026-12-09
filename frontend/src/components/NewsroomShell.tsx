"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AuthNav } from "@/components/AuthNav";

const navigation = [
  { href: "/dashboard", label: "Dashboard", marker: "D" },
  { href: "/articles", label: "Queue", marker: "Q" },
  { href: "/review", label: "Review & Diff", marker: "R" },
  { href: "/archive", label: "Published Archive", marker: "A" },
  { href: "/sections", label: "Sections", marker: "S" },
  { href: "/alerts", label: "Alerts", marker: "!" },
];

export function NewsroomShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="newsroom-topbar">
        <Link href="/dashboard" className="flex items-center gap-3">
          <span className="masthead-title text-2xl font-semibold">The Current</span>
          <span className="hidden border-l border-hairline pl-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted sm:inline">
            Editorial desk
          </span>
        </Link>
        <AuthNav />
      </header>

      <div className={`newsroom-layout ${collapsed ? "rail-collapsed" : ""}`}>
        <aside className="newsroom-rail" aria-label="Queue and inspector rail">
          <button
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand queue rail" : "Collapse queue rail"}
            aria-expanded={!collapsed}
            className="btn-quiet mb-4 justify-start"
          >
            <span className="font-mono text-xs">{collapsed ? ">>" : "<<"}</span>
            {!collapsed && <span className="ml-2 text-xs uppercase tracking-wide">Collapse rail</span>}
          </button>
          <nav className="space-y-1">
            {navigation.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 border-l-2 px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? "border-accent bg-accent-soft font-semibold text-ink"
                      : "border-transparent text-muted hover:bg-paper hover:text-ink"
                  }`}
                >
                  <span className="w-5 text-center font-mono text-xs">{item.marker}</span>
                  {!collapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
          {!collapsed && (
            <div className="mt-auto border-t border-hairline pt-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Desk checklist
              </p>
              <ul className="mt-3 space-y-2 text-xs leading-5 text-muted">
                <li>Verify names and source links</li>
                <li>Clear copy desk notes</li>
                <li>Confirm publication timing</li>
              </ul>
            </div>
          )}
        </aside>

        <div className="newsroom-main">
          <div className="newsroom-page-heading flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
                Newsroom / {navigation.find((item) => pathname.startsWith(item.href))?.label ?? "Desk"}
              </p>
              <p className="mt-1 text-xs text-muted">
                Reporting, review, and publication in one shared desk.
              </p>
            </div>
            <span className="hidden font-mono text-[10px] text-muted sm:block">
              INTERNAL EDITION
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
