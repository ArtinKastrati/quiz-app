"use client";

import Link from "next/link";
import { LocalTime } from "@/components/ui/local-time";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, Copy, FileUp, HelpCircle, Library, Pencil, Play, PlusCircle, Search, Trash2 } from "lucide-react";
import { HostLiveButton } from "@/components/live/host-live-button";
import { QuizCover } from "@/components/quiz/quiz-avatar";
import { Alert } from "@/components/ui/alert";
import { Menu } from "@/components/ui/menu";
import { buttonClasses, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { QuizSummary } from "@/lib/types";

export function QuizList({ quizzes: initial, searchable = true }: { quizzes: QuizSummary[]; searchable?: boolean }) {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState(initial);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<QuizSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [duplicating, setDuplicating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Keep in sync when the server sends fresh data (router.refresh()).
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial) {
    setLastInitial(initial);
    setQuizzes(initial);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? quizzes.filter((quiz) => quiz.title.toLowerCase().includes(q)) : quizzes;
  }, [quizzes, query]);

  async function duplicate(quiz: QuizSummary) {
    setDuplicating(quiz.id);
    setError(null);
    try {
      const { error } = await createClient().rpc("duplicate_quiz", { p_quiz_id: quiz.id });
      if (error) throw error;
      router.refresh();
    } catch (e) {
      setError(friendlyError(e, "Kuizi nuk u dyfishua."));
    } finally {
      setDuplicating(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    let error: unknown = null;
    let count: number | null = null;
    try {
      const res = await createClient().from("quizzes").delete({ count: "exact" }).eq("id", pendingDelete.id);
      error = res.error;
      count = res.count;
    } catch (e) {
      error = e;
    }
    setDeleting(false);

    if (error || count === 0) {
      setError(error ? friendlyError(error) : "Kuizi nuk u fshi. Mund të jetë fshirë tashmë.");
      setPendingDelete(null);
      router.refresh();
      return;
    }
    setQuizzes((list) => list.filter((q) => q.id !== pendingDelete.id));
    setPendingDelete(null);
    router.refresh();
  }

  if (quizzes.length === 0) {
    return (
      <EmptyState
        icon={Library}
        title="Ende asnjë kuiz"
        description="Krijo kuizin e parë nga e para ose importoje nga një skedar JSON, CSV ose Excel."
        action={
          <>
            <LinkButton href="/quizzes/create">
              <PlusCircle className="h-4 w-4" aria-hidden /> Krijo kuiz
            </LinkButton>
            <LinkButton href="/quizzes/import" variant="secondary">
              <FileUp className="h-4 w-4" aria-hidden /> Importo kuiz
            </LinkButton>
          </>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      {error && <Alert tone="error">{error}</Alert>}

      {searchable && (
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kërko kuize sipas titullit…"
            aria-label="Kërko kuize sipas titullit"
            className="pl-10"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-border bg-surface px-4 py-12 text-center text-muted">
          Asnjë kuiz nuk përputhet me “{query}”.
        </p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((quiz) => (
            <Card key={quiz.id} className="group/card flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-raised">
              <Link href={`/quizzes/${quiz.id}/edit`} aria-label={`Ndrysho ${quiz.title}`}>
                <QuizCover id={quiz.id} title={quiz.title}>
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-1 text-[13px] font-extrabold text-white backdrop-blur-sm">
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden />
                    {quiz.question_count} pyetje
                  </span>
                </QuizCover>
              </Link>
              <div className="flex-1 px-5 pb-3 pt-4">
                <Link href={`/quizzes/${quiz.id}/edit`} className="block">
                  <h3 className="line-clamp-1 text-xl font-semibold text-fg hover:text-indigo-600 dark:hover:text-indigo-400">{quiz.title}</h3>
                </Link>
                <p className="mt-1 line-clamp-2 min-h-10 text-[14px] leading-5 text-muted">
                  {quiz.description || <span className="text-muted/60">Pa përshkrim</span>}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-muted">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                  <LocalTime iso={quiz.created_at} withTime={false} />
                </p>
              </div>
              <div className="flex items-center gap-2 px-4 pb-4">
                <HostLiveButton quizId={quiz.id} disabled={quiz.question_count === 0} variant="primary" />
                <Link
                  href={`/quizzes/${quiz.id}/play`}
                  className={buttonClasses("secondary", "sm", quiz.question_count === 0 ? "pointer-events-none opacity-50" : "")}
                  aria-disabled={quiz.question_count === 0}
                  title="Luaje vetë për ta provuar"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden /> Provo
                </Link>
                <div className="ml-auto flex items-center gap-0.5">
                  <Link
                    href={`/quizzes/${quiz.id}/edit`}
                    className={buttonClasses("ghost", "icon-sm")}
                    aria-label={`Ndrysho ${quiz.title}`}
                    title="Ndrysho kuizin"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Link>
                  <Menu
                    label={`Më shumë veprime për ${quiz.title}`}
                    items={[
                      { label: duplicating === quiz.id ? "Duke dyfishuar…" : "Dyfisho", icon: Copy, onSelect: () => duplicate(quiz), disabled: duplicating !== null },
                      { label: "Fshi", icon: Trash2, onSelect: () => setPendingDelete(quiz), danger: true },
                    ]}
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Ta fshij kuizin?"
        description={
          <>
            “{pendingDelete?.title}” bashkë me pyetjet dhe rezultatet do të fshihen përgjithmonë. Kjo nuk kthehet pas.
          </>
        }
        confirmLabel="Fshi kuizin"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
