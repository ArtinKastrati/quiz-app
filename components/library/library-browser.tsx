"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowDownUp, Globe, HelpCircle, Library, Loader2, Search, User, Users } from "lucide-react";
import { QuizCover } from "@/components/quiz/quiz-avatar";
import { Alert } from "@/components/ui/alert";
import { Button, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { LEVELS, LIBRARY_QUERY_KEY, SUBJECTS, levelLabel, readFilters, subjectLabel, usesLabel, writeFilters, type LibraryFilters, type PublicQuiz } from "@/lib/library";
import { createClient } from "@/lib/supabase/client";

const selectClass = "h-11 rounded-xl border-2 border-border bg-surface px-3 text-[14px] font-bold focus:border-indigo-500 focus:outline-none";

/** Quizzes published by every teacher: search, filter, open. */
export function LibraryBrowser() {
  const params = useSearchParams();
  const [filters, setFilters] = useState<LibraryFilters>(() => readFilters(new URLSearchParams(params.toString())));
  const [items, setItems] = useState<PublicQuiz[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Only the newest request may fill the list.
  const request = useRef(0);

  async function load(f: LibraryFilters, offset: number) {
    const mine = ++request.current;
    setLoading(true);
    setError(null);
    const { data, error } = await createClient().rpc("public_quizzes", {
      p_search: f.search.trim(),
      p_subject: f.subject,
      p_level: f.level,
      p_sort: f.sort,
      p_offset: offset,
    });
    if (mine !== request.current) return;
    setLoading(false);
    if (error) return setError(friendlyError(error));
    const page = data as { total: number; items: PublicQuiz[] };
    setTotal(page.total);
    setItems((old) => {
      if (!offset || !old) return page.items;
      const seen = new Set(old.map((q) => q.id));
      return [...old, ...page.items.filter((q) => !seen.has(q.id))];
    });
  }

  const first = useRef(true);
  useEffect(() => {
    // Wait for a pause in typing, but load at once when the page opens.
    const id = window.setTimeout(
      () => {
        const query = writeFilters(filters);
        window.history.replaceState(null, "", `/library${query}`);
        try {
          sessionStorage.setItem(LIBRARY_QUERY_KEY, query);
        } catch {}
        load(filters, 0);
      },
      first.current ? 0 : 300,
    );
    first.current = false;
    return () => window.clearTimeout(id);
  }, [filters]);

  const set = (patch: Partial<LibraryFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const filtered = Boolean(filters.search.trim() || filters.subject || filters.level);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative w-full lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={filters.search}
            onChange={(e) => set({ search: e.target.value })}
            maxLength={80}
            placeholder="Kërko një temë, p.sh. thyesat"
            aria-label="Kërko në bibliotekë"
            className="pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
          <select value={filters.level ?? ""} onChange={(e) => set({ level: e.target.value || null })} className={selectClass} aria-label="Klasa">
            <option value="">Çdo klasë</option>
            {LEVELS.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2">
            <ArrowDownUp className="h-4 w-4 text-muted" aria-hidden />
            <span className="sr-only">Rendit sipas</span>
            <select value={filters.sort} onChange={(e) => set({ sort: e.target.value === "new" ? "new" : "popular" })} className={selectClass}>
              <option value="popular">Më të përdorurit</option>
              <option value="new">Më të rejat</option>
            </select>
          </label>
        </div>
      </div>

      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0" role="group" aria-label="Lënda">
        {([[null, "Të gjitha"], ...SUBJECTS] as [string | null, string][]).map(([k, label]) => (
          <button
            key={k ?? "all"}
            type="button"
            onClick={() => set({ subject: k })}
            aria-pressed={filters.subject === k}
            className={cn(
              "shrink-0 rounded-full border-2 px-3.5 py-1.5 text-[14px] font-bold transition-colors",
              filters.subject === k ? "border-indigo-600 bg-indigo-600 text-white" : "border-border bg-surface text-muted hover:border-indigo-300 hover:text-fg",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <Alert tone="error">
          {error}{" "}
          <button type="button" onClick={() => load(filters, 0)} className="font-bold underline">
            Provo përsëri
          </button>
        </Alert>
      )}

      {items === null && !error ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-2 text-muted" role="status">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Duke u ngarkuar…
        </div>
      ) : items && items.length === 0 && !loading && !error ? (
        filtered ? (
          <EmptyState
            icon={Search}
            title="Asnjë kuiz për këtë kërkim"
            description="Provo një fjalë tjetër, ose hiq filtrat për të parë gjithçka."
            action={
              <Button variant="secondary" onClick={() => setFilters({ search: "", subject: null, level: null, sort: filters.sort })}>
                Hiqi filtrat
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Globe}
            title="Biblioteka pret kuizin e parë"
            description="Publiko një nga kuizet e tua dhe ndihmo mësuesit e tjerë: te karta e kuizit, hap menunë ••• dhe zgjidh “Bëje publik”."
            action={
              <LinkButton href="/quizzes">
                <Library className="h-4 w-4" aria-hidden /> Kuizet e mia
              </LinkButton>
            }
          />
        )
      ) : items && items.length > 0 ? (
        <>
          <p className="text-[14px] font-bold text-muted" aria-live="polite">
            {total} {total === 1 ? "kuiz" : "kuize"}
          </p>
          <ul className={cn("grid gap-5 transition-opacity sm:grid-cols-2 xl:grid-cols-3", loading && "opacity-60")}>
            {items.map((q) => (
              <li key={q.id}>
                <Card className="group/card relative flex h-full flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-raised">
                  <QuizCover id={q.id} title={q.title}>
                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/40 px-2.5 py-1 text-[13px] font-extrabold text-white">
                      <HelpCircle className="h-3.5 w-3.5" aria-hidden /> {q.question_count} pyetje
                    </span>
                  </QuizCover>
                  <div className="flex flex-1 flex-col px-5 pb-4 pt-4">
                    <h3 className="line-clamp-2 text-xl font-semibold">
                      {/* The whole card is the link */}
                      <Link href={`/library/${q.id}`} className="after:absolute after:inset-0 after:rounded-[inherit] hover:text-indigo-600 dark:hover:text-indigo-400">
                        {q.title}
                      </Link>
                    </h3>
                    {q.description && <p className="mt-1 line-clamp-2 text-[14px] leading-5 text-muted">{q.description}</p>}
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[12.5px] font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{subjectLabel(q.subject)}</span>
                      <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[12.5px] font-bold text-muted">{levelLabel(q.level)}</span>
                    </div>
                    <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-[13px] font-bold text-muted">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <User className="h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span className="truncate">{q.mine ? "Ti" : q.author}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" aria-hidden /> {usesLabel(q.uses)}
                      </span>
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
          {items.length < total && (
            <div className="flex justify-center pt-2">
              <Button variant="secondary" onClick={() => load(filters, items.length)} loading={loading}>
                Shfaq më shumë
              </Button>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
