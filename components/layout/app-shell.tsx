"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, ExternalLink, FileUp, LayoutDashboard, Library, Loader2, LogOut, Menu, PlusCircle, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";
import { ThemeToggle } from "./theme-toggle";

const SECTIONS = [
  {
    label: null,
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Library",
    items: [
      { href: "/quizzes", label: "My quizzes", icon: Library },
      { href: "/quizzes/create", label: "Create quiz", icon: PlusCircle },
      { href: "/quizzes/import", label: "Import quiz", icon: FileUp },
    ],
  },
  {
    label: "Live",
    items: [{ href: "/reports", label: "Reports", icon: BarChart3 }],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/quizzes") {
    return pathname === "/quizzes" || /^\/quizzes\/[0-9a-f-]{36}/i.test(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarContent({ email, onNavigate }: { email: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const initial = (email[0] ?? "?").toUpperCase();

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Brand />
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-3" aria-label="Main">
        {SECTIONS.map((section, si) => (
          <div key={si}>
            {section.label && (
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{section.label}</p>
            )}
            <div className="space-y-0.5">
              {section.items.map(({ href, label, icon: Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors",
                      active
                        ? "bg-surface text-fg shadow-card ring-1 ring-border"
                        : "text-muted hover:bg-surface-2 hover:text-fg",
                    )}
                  >
                    <Icon
                      className={cn("h-4 w-4", active ? "text-indigo-600 dark:text-indigo-400" : "text-muted group-hover:text-fg")}
                      aria-hidden
                    />
                    {label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        <div className="-mt-5">
          <a
            href="/join"
            target="_blank"
            rel="noreferrer"
            className="group flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <ExternalLink className="h-4 w-4 text-muted group-hover:text-fg" aria-hidden />
            Player join page
          </a>
        </div>
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-[13px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-fg" title={email}>
              {email}
            </p>
            <p className="text-[11px] text-muted">Signed in</p>
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-60"
            aria-label="Sign out"
            title="Sign out"
          >
            {signingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({ email, children }: { email: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r border-border bg-sidebar lg:block">
        <SidebarContent email={email} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur-md lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg"
          aria-label="Open menu"
          aria-expanded={open}
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-border bg-sidebar shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3.5 rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent email={email} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
