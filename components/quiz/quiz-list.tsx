"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarDays, Copy, FileUp, HelpCircle, Library, Pencil, Play, PlusCircle, Search, Trash2 } from "lucide-react";
import { HostLiveButton } from "@/components/live/host-live-button";
import { QuizAvatar } from "@/components/quiz/quiz-avatar";
import { Alert } from "@/components/ui/alert";
import { Menu } from "@/components/ui/menu";
import { buttonClasses, LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/form";
import { friendlyError } from "@/lib/errors";
import { formatDate } from "@/lib/quiz";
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
      setError(friendlyError(e, "Could not duplicate the quiz."));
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
      setError(error ? friendlyError(error) : "The quiz could not be deleted. It may already have been removed.");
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
        title="No quizzes yet"
        description="Create your first quiz from scratch or import one from a JSON, CSV or Excel file."
        action={
          <>
            <LinkButton href="/quizzes/create">
              <PlusCircle className="h-4 w-4" aria-hidden /> Create quiz
            </LinkButton>
            <LinkButton href="/quizzes/import" variant="secondary">
              <FileUp className="h-4 w-4" aria-hidden /> Import quiz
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
            placeholder="Search quizzes by title…"
            aria-label="Search quizzes by title"
            className="pl-9"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-12 text-center text-sm text-muted">
          No quizzes match “{query}”.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((quiz) => (
            <Card key={quiz.id} className="group/card flex flex-col transition-shadow duration-150 hover:shadow-raised">
              <div className="flex-1 p-5">
                <div className="flex items-start gap-3.5">
                  <QuizAvatar id={quiz.id} title={quiz.title} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/quizzes/${quiz.id}/play`} className="block">
                      <h3 className="line-clamp-1 font-semibold tracking-tight text-fg hover:text-indigo-600 dark:hover:text-indigo-400">
                        {quiz.title}
                      </h3>
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" aria-hidden />
                        {quiz.question_count} {quiz.question_count === 1 ? "question" : "questions"}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                        {formatDate(quiz.created_at)}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="mt-3.5 line-clamp-2 min-h-10 text-[13.5px] leading-5 text-muted">
                  {quiz.description || <span className="text-muted/60">No description</span>}
                </p>
              </div>
              <div className="flex items-center gap-2 border-t border-border px-4 py-3">
                <Link
                  href={`/quizzes/${quiz.id}/play`}
                  className={buttonClasses("primary", "sm", quiz.question_count === 0 ? "pointer-events-none opacity-50" : "")}
                  aria-disabled={quiz.question_count === 0}
                >
                  <Play className="h-3.5 w-3.5" aria-hidden /> Play
                </Link>
                <HostLiveButton quizId={quiz.id} disabled={quiz.question_count === 0} onError={setError} />
                <div className="ml-auto flex items-center gap-0.5">
                  <Link
                    href={`/quizzes/${quiz.id}/edit`}
                    className={buttonClasses("ghost", "icon-sm")}
                    aria-label={`Edit ${quiz.title}`}
                    title="Edit quiz"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Link>
                  <Menu
                    label={`More actions for ${quiz.title}`}
                    items={[
                      { label: duplicating === quiz.id ? "Duplicating…" : "Duplicate", icon: Copy, onSelect: () => duplicate(quiz), disabled: duplicating !== null },
                      { label: "Delete", icon: Trash2, onSelect: () => setPendingDelete(quiz), danger: true },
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
        title="Delete quiz?"
        description={
          <>
            “{pendingDelete?.title}” and all of its questions and results will be permanently deleted. This cannot be undone.
          </>
        }
        confirmLabel="Delete quiz"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
