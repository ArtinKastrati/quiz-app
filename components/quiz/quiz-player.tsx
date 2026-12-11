"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { scoreAttempt, storeAttempt, type PlayableQuestion } from "@/lib/attempt";
import { createClient } from "@/lib/supabase/client";

const LETTERS = "ABCDEF";

interface Props {
  quizId: string;
  title: string;
  userId: string;
  questions: PlayableQuestion[];
}

export function QuizPlayer({ quizId, title, userId, questions }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map(() => null));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = questions.length;
  const question = questions[index];
  const selected = answers[index];
  const isLast = index === total - 1;
  const answeredCount = answers.filter((a) => a !== null).length;
  const progress = Math.round(((index + (selected !== null ? 1 : 0)) / total) * 100);

  const select = useCallback(
    (optionIndex: number) => {
      setAnswers((prev) => prev.map((a, i) => (i === index ? optionIndex : a)));
    },
    [index],
  );

  const submit = useCallback(async () => {
    if (answers.some((a) => a === null)) {
      const firstUnanswered = answers.findIndex((a) => a === null);
      setError(`Please answer question ${firstUnanswered + 1} before submitting.`);
      setIndex(firstUnanswered);
      return;
    }
    setSubmitting(true);
    setError(null);
    const attempt = scoreAttempt(quizId, questions, answers);

    try {
      const { error } = await createClient().from("quiz_results").insert({
        quiz_id: quizId,
        user_id: userId,
        score: attempt.score,
        total_questions: attempt.total,
        percentage: attempt.percentage,
      });
      attempt.saved = !error;
    } catch {
      attempt.saved = false;
    }

    storeAttempt(attempt);
    router.push(`/quizzes/${quizId}/results`);
    router.refresh();
  }, [answers, questions, quizId, router, userId]);

  const next = useCallback(() => {
    if (selected === null) return;
    setError(null);
    if (isLast) submit();
    else setIndex((i) => i + 1);
  }, [isLast, selected, submit]);

  // Keyboard: 1–6 / A–F to select, Enter for next, arrow keys to navigate.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (submitting || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      const n = /^[1-6]$/.test(e.key) ? Number(e.key) - 1 : /^[a-f]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
      if (n >= 0 && n < question.options.length) {
        select(n);
      } else if (e.key === "Enter" && target.tagName !== "BUTTON") {
        next();
      } else if (e.key === "ArrowLeft" && index > 0) {
        setIndex((i) => i - 1);
      } else if (e.key === "ArrowRight" && selected !== null && !isLast) {
        setIndex((i) => i + 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, isLast, next, question.options.length, select, selected, submitting]);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-4">
          <p className="truncate text-[13px] font-medium text-muted">{title}</p>
          <Link href="/dashboard" className="shrink-0 text-[13px] font-medium text-muted hover:text-fg">
            Exit
          </Link>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="font-semibold">
            Question {index + 1} of {total}
          </span>
          <span className="text-muted">{answeredCount} answered</span>
        </div>
        <div
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-border/70"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Quiz progress"
        >
          <div className="h-full rounded-full bg-indigo-600 transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <Card className="p-5 sm:p-7">
        <p className="inline-flex rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-muted ring-1 ring-inset ring-border">
          {question.question_type === "true_false" ? "True or false" : "Multiple choice"}
        </p>
        <h1 className="mt-2 whitespace-pre-wrap text-lg font-semibold leading-snug sm:text-xl">{question.question_text}</h1>
        {question.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={question.image_url}
            alt=""
            referrerPolicy="no-referrer"
            className="mt-4 max-h-72 w-full rounded-xl border border-border bg-surface-2 object-contain"
          />
        )}

        <div className="mt-6 space-y-2.5" role="radiogroup" aria-label="Answer options">
          {question.options.map((option, i) => {
            const active = selected === i;
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => select(i)}
                disabled={submitting}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors",
                  active
                    ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500 dark:bg-indigo-950/40"
                    : "border-border hover:border-indigo-300 hover:bg-surface-2",
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-semibold",
                    active ? "border-indigo-600 bg-indigo-600 text-white" : "border-border text-muted",
                  )}
                >
                  {active ? <Check className="h-4 w-4" /> : LETTERS[i]}
                </span>
                <span className="min-w-0 break-words">{option}</span>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button variant="secondary" onClick={() => setIndex((i) => i - 1)} disabled={index === 0 || submitting}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Previous
        </Button>
        <Button onClick={next} disabled={selected === null} loading={submitting}>
          {isLast ? (
            <>
              {!submitting && <Send className="h-4 w-4" aria-hidden />} Submit quiz
            </>
          ) : (
            <>
              Next question <ArrowRight className="h-4 w-4" aria-hidden />
            </>
          )}
        </Button>
      </div>
      <p className="mt-4 hidden text-center text-xs text-muted sm:block">
        Tip: press 1–{question.options.length} to choose an answer and Enter to continue.
      </p>
    </div>
  );
}
