"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Loader2, Search } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { newKey, rowsToDraft } from "@/lib/quiz";
import { createClient } from "@/lib/supabase/client";
import type { QuestionDraft, QuestionRow } from "@/lib/types";

interface QuizItem {
  id: string;
  title: string;
  count: number;
}

/** Pick questions from another of your quizzes and copy them into this one. */
export function CopyQuestionsDialog({
  excludeQuizId,
  onClose,
  onAdd,
}: {
  excludeQuizId?: string;
  onClose: () => void;
  onAdd: (questions: QuestionDraft[]) => void;
}) {
  const [quizzes, setQuizzes] = useState<QuizItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<{ quiz: QuizItem; questions: QuestionDraft[] } | null>(null);
  const [loadingQuiz, setLoadingQuiz] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await createClient()
        .from("quizzes")
        .select("id, title, updated_at, questions(count)")
        .order("updated_at", { ascending: false });
      if (cancelled) return;
      if (error) return setError(friendlyError(error));
      setQuizzes(
        (data ?? [])
          .filter((q) => q.id !== excludeQuizId)
          .map((q) => ({ id: q.id as string, title: q.title as string, count: (q.questions as { count: number }[] | null)?.[0]?.count ?? 0 })),
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [excludeQuizId]);

  async function openQuiz(quiz: QuizItem) {
    setLoadingQuiz(quiz.id);
    setError(null);
    const { data, error } = await createClient().from("questions").select("*").eq("quiz_id", quiz.id).order("position", { ascending: true });
    setLoadingQuiz(null);
    if (error) return setError(friendlyError(error));
    const questions = rowsToDraft({ title: quiz.title, description: "" }, (data ?? []) as QuestionRow[]).questions;
    setOpen({ quiz, questions });
    setPicked(new Set(questions.map((q) => q.key)));
  }

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (quizzes ?? []).filter((q) => !term || q.title.toLowerCase().includes(term));
  }, [quizzes, search]);

  const pickedCount = picked.size;
  const allPicked = !!open && pickedCount === open.questions.length;

  function add() {
    if (!open) return;
    // Fresh keys so the copies are independent of anything already in the builder.
    onAdd(open.questions.filter((q) => picked.has(q.key)).map((q) => ({ ...q, key: newKey(), options: [...q.options], correct: [...q.correct] })));
  }

  return (
    <Modal
      title={open ? open.quiz.title : "Kopjo pyetje nga një kuiz tjetër"}
      description={open ? "Zgjidh pyetjet që do të kopjohen. Origjinali nuk ndryshon." : "Zgjidh kuizin nga i cili do të marrësh pyetje."}
      onClose={onClose}
      footer={
        open ? (
          <>
            <Button variant="secondary" onClick={() => setOpen(null)} className="mr-auto">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Kuizet
            </Button>
            <Button onClick={add} disabled={pickedCount === 0}>
              Kopjo {pickedCount} {pickedCount === 1 ? "pyetje" : "pyetje"}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            Anulo
          </Button>
        )
      }
    >
      {error && (
        <Alert tone="error" className="mb-3">
          {error}
        </Alert>
      )}

      {!open ? (
        quizzes === null && !error ? (
          <div className="flex justify-center py-10 text-muted" role="status">
            <Loader2 className="h-6 w-6 animate-spin" aria-label="Duke u ngarkuar" />
          </div>
        ) : (
          <>
            <label className="relative mb-3 block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Kërko kuizin…"
                aria-label="Kërko kuizin"
                autoFocus
                className="h-11 w-full rounded-xl border-2 border-border bg-surface-2 pl-9 pr-3 focus:border-indigo-500 focus:bg-surface focus:outline-none"
              />
            </label>
            {shown.length === 0 ? (
              <p className="py-8 text-center text-muted">{quizzes?.length ? "Asnjë kuiz me këtë emër." : "Nuk ke kuize të tjera ende."}</p>
            ) : (
              <ul className="space-y-2">
                {shown.map((quiz) => (
                  <li key={quiz.id}>
                    <button
                      type="button"
                      onClick={() => openQuiz(quiz)}
                      disabled={loadingQuiz !== null || quiz.count === 0}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-border p-3 text-left hover:border-indigo-400 disabled:opacity-50"
                    >
                      <span className="min-w-0 truncate font-bold">{quiz.title}</span>
                      <span className="flex shrink-0 items-center gap-2 text-[13px] text-muted">
                        {loadingQuiz === quiz.id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                        {quiz.count} pyetje
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )
      ) : (
        <>
          <button
            type="button"
            onClick={() => setPicked(allPicked ? new Set() : new Set(open.questions.map((q) => q.key)))}
            className="mb-3 text-[14px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            {allPicked ? "Hiq të gjitha" : "Zgjidh të gjitha"}
          </button>
          <ol className="space-y-2">
            {open.questions.map((q, i) => {
              const on = picked.has(q.key);
              return (
                <li key={q.key}>
                  <label
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-3",
                      on ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30" : "border-border",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setPicked((prev) => {
                          const next = new Set(prev);
                          if (next.has(q.key)) next.delete(q.key);
                          else next.add(q.key);
                          return next;
                        })
                      }
                      className="mt-1 h-4 w-4 accent-indigo-600"
                    />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-bold">
                        {i + 1}. {q.text}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        {q.options.map((o, oi) => (
                          <span
                            key={oi}
                            className={
                              q.correct.includes(oi)
                                ? "inline-flex items-center gap-1 rounded-lg bg-lime-100 px-2 py-0.5 text-[12.5px] font-bold text-lime-900 dark:bg-lime-950 dark:text-lime-200"
                                : "rounded-lg bg-surface-2 px-2 py-0.5 text-[12.5px] text-muted"
                            }
                          >
                            {q.correct.includes(oi) && <Check className="h-3 w-3" strokeWidth={3} aria-hidden />}
                            {q.type === "ordering" && `${oi + 1}. `}
                            {optionLabel(o)}
                          </span>
                        ))}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Modal>
  );
}
