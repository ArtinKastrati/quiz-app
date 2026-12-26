"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, ExternalLink, FileUp, Globe, LayoutDashboard, Library, Loader2, LogOut, Menu, Plus, Users, X } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonClasses } from "@/components/ui/button";
import { StringLights } from "@/components/festive/scenery";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";
import { FestiveToggle } from "@/components/festive/festive-toggle";
import { ThemeToggle } from "./theme-toggle";

const SECTIONS = [
  {
    label: null,
    items: [{ href: "/dashboard", label: "Kryefaqja", icon: LayoutDashboard }],
  },
  {
    label: "Kuizet",
    items: [
      { href: "/quizzes", label: "Kuizet e mia", icon: Library },
      { href: "/library", label: "Biblioteka publike", icon: Globe },
      { href: "/quizzes/import", label: "Importo kuiz", icon: FileUp },
    ],
  },
  {
    label: "Klasa",
    items: [
      { href: "/classes", label: "Klasat", icon: Users },
      { href: "/reports", label: "Raportet", icon: BarChart3 },
    ],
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
      <div className="flex h-16 items-center justify-between pl-5 pr-3 lg:festive:h-20 lg:festive:pt-4">
        <Brand />
        <FestiveToggle className="mr-9 lg:mr-0" />
      </div>

      <div className="px-3 pt-2">
        <Link href="/quizzes/create" onClick={onNavigate} className={buttonClasses("primary", "md", "w-full")}>
          <Plus className="h-4 w-4" strokeWidth={3} aria-hidden /> Krijo kuiz
        </Link>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Kryesore">
        {SECTIONS.map((section, si) => (
          <div key={si}>
            {section.label && (
              <p className="mb-1.5 px-3 text-[12px] font-extrabold uppercase tracking-wider text-muted/80">{section.label}</p>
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
                      "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-bold transition-colors",
                      active ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" : "text-muted hover:bg-surface-2 hover:text-fg",
                    )}
                  >
                    <Icon
                      className={cn("h-[18px] w-[18px]", active ? "text-indigo-600 dark:text-indigo-300" : "text-muted group-hover:text-fg")}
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
            className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-bold text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <ExternalLink className="h-[18px] w-[18px] text-muted group-hover:text-fg" aria-hidden />
            Faqja e lojtarëve
          </a>
        </div>
      </nav>

      <div className="border-t-2 border-border p-3">
        <div className="flex items-center gap-1 rounded-xl py-1">
          <Link
            href="/account"
            onClick={onNavigate}
            aria-current={isActive(pathname, "/account") ? "page" : undefined}
            title="Llogaria"
            className={cn(
              "flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-surface-2",
              isActive(pathname, "/account") && "bg-indigo-100 dark:bg-indigo-950",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lime-300 font-display text-[15px] font-bold text-ink">
              {initial}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-bold text-fg">{email}</span>
              <span className="block text-[12px] text-muted">Llogaria</span>
            </span>
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={signOut}
            disabled={signingOut}
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-60"
            aria-label="Dil"
            title="Dil nga llogaria"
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
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 border-r-2 border-border bg-sidebar lg:block">
        <StringLights swags={2} className="festive-only hidden festive:flex" />
        <SidebarContent email={email} />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b-2 border-border bg-surface/90 px-4 backdrop-blur-md lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg"
          aria-label="Hap menunë"
          aria-expanded={open}
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menuja">
          <div className="absolute inset-0 bg-indigo-950/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85%] border-r border-border bg-sidebar shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-3.5 rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg"
              aria-label="Mbyll menunë"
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
