"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Send } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ANSWER_STYLES, AnswerIcon, optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { isSelectAll, scoreAttempt, storeAttempt, type PlayableQuestion } from "@/lib/attempt";
import { createClient } from "@/lib/supabase/client";
import { OrderPicker, toggleOrder } from "./order-picker";
import { MAX_WRITTEN } from "@/lib/written";



interface Props {
  quizId: string;
  title: string;
  userId: string;
  questions: PlayableQuestion[];
}

/** An ordering question is answered once every option has its place. */
function answeredQuestion(q: PlayableQuestion, picked: number[], text: string) {
  if (q.question_type === "short_answer") return text.trim() !== "";
  return q.question_type === "ordering" ? picked.length === q.options.length : picked.length > 0;
}

export function QuizPlayer({ quizId, title, userId, questions }: Props) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<number[][]>(() => questions.map(() => []));
  const [texts, setTexts] = useState<string[]>(() => questions.map(() => ""));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = questions.length;
  const question = questions[index];
  const picked = answers[index];
  const multi = isSelectAll(question);
  const written = question.question_type === "short_answer";
  const ordering = question.question_type === "ordering";
  const has = (i: number) => answeredQuestion(questions[i], answers[i], texts[i]);
  const answered = has(index);
  const isLast = index === total - 1;
  const answeredCount = questions.filter((_, i) => has(i)).length;
  const progress = Math.round(((index + (answered ? 1 : 0)) / total) * 100);

  const select = useCallback(
    (optionIndex: number) => {
      setAnswers((prev) =>
        prev.map((a, i) => {
          if (i !== index) return a;
          if (ordering) return toggleOrder(a, optionIndex);
          if (!multi) return [optionIndex];
          return a.includes(optionIndex) ? a.filter((x) => x !== optionIndex) : [...a, optionIndex].sort((x, y) => x - y);
        }),
      );
    },
    [index, multi, ordering],
  );

  const submit = useCallback(async () => {
    const firstUnanswered = questions.findIndex((q, i) => !answeredQuestion(q, answers[i], texts[i]));
    if (firstUnanswered >= 0) {
      setError(`Përgjigju pyetjes ${firstUnanswered + 1} përpara se ta dorëzosh.`);
      setIndex(firstUnanswered);
      return;
    }
    setSubmitting(true);
    setError(null);
    const attempt = scoreAttempt(quizId, questions, answers, texts);

    try {
      // A quiz made only of polls has no score to save.
      if (attempt.total === 0) throw new Error("no scored questions");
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
  }, [answers, texts, questions, quizId, router, userId]);

  const next = useCallback(() => {
    if (!answered) return;
    setError(null);
    if (isLast) submit();
    else setIndex((i) => i + 1);
  }, [isLast, answered, submit]);

  // Keyboard: 1–6 / A–F to select, Enter for next, arrow keys to navigate.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (submitting || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      const n = /^[1-6]$/.test(e.key) ? Number(e.key) - 1 : /^[a-f]$/i.test(e.key) ? e.key.toLowerCase().charCodeAt(0) - 97 : -1;
      if (!written && n >= 0 && n < question.options.length) {
        select(n);
      } else if (e.key === "Enter" && target.tagName !== "BUTTON") {
        next();
      } else if (e.key === "ArrowLeft" && index > 0) {
        setIndex((i) => i - 1);
      } else if (e.key === "ArrowRight" && answered && !isLast) {
        setIndex((i) => i + 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, isLast, next, question.options.length, select, answered, submitting, written]);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-4">
          <p className="truncate text-[14px] font-bold text-muted">{title}</p>
          <Link href="/dashboard" className="shrink-0 text-[14px] font-bold text-muted hover:text-fg">
            Dil
          </Link>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-display text-lg font-semibold">
            Pyetja {index + 1} nga {total}
          </span>
          <span className="text-[14px] font-bold text-muted">{answeredCount} të përgjigjura</span>
        </div>
        <div
          className="mt-2.5 h-3 overflow-hidden rounded-full bg-border/70"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Përparimi"
        >
          <div className="h-full rounded-full bg-lime-400 transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <Card className="p-5 sm:p-7">
        <p className="inline-flex rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] font-extrabold text-muted">
          {question.question_type === "true_false"
            ? "E vërtetë apo e gabuar?"
            : question.question_type === "poll"
              ? "Sondazh: zgjidh mendimin tënd"
              : written
                ? "Shkruaj përgjigjen"
                : ordering
                  ? "Kliko përgjigjet me radhë, nga e para te e fundit"
              : multi
                ? "Zgjidh të gjitha përgjigjet e sakta"
                : "Zgjidh përgjigjen"}
        </p>
        <h1 className="mt-2 whitespace-pre-wrap text-2xl font-semibold leading-snug sm:text-3xl">{question.question_text}</h1>
        {question.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={question.image_url}
            alt=""
            referrerPolicy="no-referrer"
            className="mt-4 max-h-72 w-full rounded-xl border border-border bg-surface-2 object-contain"
          />
        )}

        {written ? (
          <input
            key={index}
            autoFocus
            value={texts[index]}
            onChange={(e) => setTexts((all) => all.map((t, i) => (i === index ? e.target.value : t)))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                next();
              }
            }}
            disabled={submitting}
            maxLength={MAX_WRITTEN}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Shkruaj këtu…"
            aria-label="Përgjigja jote"
            className="mt-6 h-16 w-full rounded-2xl border-2 border-border bg-surface-2 px-5 font-display text-2xl font-semibold focus:border-indigo-500 focus:bg-surface focus:outline-none focus:ring-4 focus:ring-indigo-500/15"
          />
        ) : ordering ? (
          <div className="mt-6">
            <OrderPicker options={question.options} order={picked} onToggle={select} disabled={submitting} />
          </div>
        ) : (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2" role={multi ? "group" : "radiogroup"} aria-label="Përgjigjet">
          {question.options.map((option, i) => {
            const active = picked.includes(i);
            const style = ANSWER_STYLES[i];
            return (
              <button
                key={i}
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={active}
                onClick={() => select(i)}
                disabled={submitting}
                className={cn(
                  "relative flex min-h-20 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-display text-lg font-semibold transition-[transform,opacity] active:translate-y-[3px] active:shadow-none",
                  style.tile,
                  style.text,
                  answered && !active && !multi && "opacity-45",
                  active && "ring-4 ring-ink/70 ring-offset-2 ring-offset-surface dark:ring-white/80",
                )}
              >
                <AnswerIcon index={i} className="h-10 w-10" />
                <span className="min-w-0 flex-1 break-words">{optionLabel(option)}</span>
                {multi ? (
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[3px] border-white",
                      active ? "bg-white text-ink" : "bg-transparent",
                    )}
                  >
                    {active && <Check className="h-5 w-5" strokeWidth={3.5} />}
                  </span>
                ) : (
                  active && (
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-ink">
                      <Check className="h-5 w-5" strokeWidth={3.5} />
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
        )}
      </Card>

      <div className="mt-6 flex items-center justify-between gap-3">
        <Button variant="secondary" onClick={() => setIndex((i) => i - 1)} disabled={index === 0 || submitting}>
          <ArrowLeft className="h-4 w-4" aria-hidden /> Mbrapa
        </Button>
        <Button onClick={next} disabled={!answered} loading={submitting}>
          {isLast ? (
            <>
              {!submitting && <Send className="h-4 w-4" aria-hidden />} Dorëzo
            </>
          ) : (
            <>
              Pyetja tjetër <ArrowRight className="h-4 w-4" aria-hidden />
            </>
          )}
        </Button>
      </div>
      <p className="mt-4 hidden text-center text-[13px] text-muted sm:block">
        {written
          ? "Këshillë: shkronjat e mëdha dhe ë/ç nuk ndikojnë. Shtyp Enter për të vazhduar."
          : `Këshillë: shtyp 1–${question.options.length} për të ${ordering ? "vendosur radhën" : multi ? "shënuar përgjigjet" : "zgjedhur"} dhe Enter për të vazhduar.`}
      </p>
    </div>
  );
}
