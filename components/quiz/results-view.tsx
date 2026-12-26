"use client";

import { useEffect, useState } from "react";
import { LocalTime } from "@/components/ui/local-time";
import { CheckCircle2, Circle, History, LayoutDashboard, RotateCcw, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageSpinner } from "@/components/ui/spinner";
import { optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { OrderResult } from "./order-picker";
import { PracticeMistakes } from "./practice-mistakes";
import { gradeLabel, loadAttempt, type Attempt } from "@/lib/attempt";
import type { QuizResultRow } from "@/lib/types";
import { Explanation } from "@/components/quiz/explanation";

function ScoreRing({ percentage }: { percentage: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const tone = percentage >= 75 ? "text-emerald-500" : percentage >= 50 ? "text-amber-500" : "text-red-500";
  return (
    <div className="relative h-36 w-36 shrink-0">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="10" className="stroke-surface-2" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          stroke="currentColor"
          className={tone}
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, Math.max(0, percentage))) / 100}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-bold tabular-nums">{Math.round(percentage)}%</span>
        <span className="text-[13px] font-bold text-muted">rezultati</span>
      </div>
    </div>
  );
}

function SummaryStat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl bg-surface-2 px-4 py-3">
      <p className="text-[13px] font-bold text-muted">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-display text-2xl font-bold tabular-nums",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
          tone === "bad" && "text-red-600 dark:text-red-400",
        )}
      >
        {value}
      </p>
    </div>
  );
}

export function ResultsView({ quizId, title, history }: { quizId: string; title: string; history: QuizResultRow[] }) {
  const [attempt, setAttempt] = useState<Attempt | null | undefined>(undefined);

  useEffect(() => {
    setAttempt(loadAttempt(quizId));
  }, [quizId]);

  if (attempt === undefined) return <PageSpinner />;

  // Without a fresh attempt in this tab, summarise the latest saved result.
  const latest = history[0];
  const summary = attempt
    ? { score: attempt.score, total: attempt.total, percentage: attempt.percentage }
    : latest
      ? { score: latest.score, total: latest.total_questions, percentage: latest.percentage }
      : null;

  const actions = (
    <div className="flex flex-wrap gap-2">
      <LinkButton href={`/quizzes/${quizId}/play`}>
        <RotateCcw className="h-4 w-4" aria-hidden /> Luaj përsëri
      </LinkButton>
      <LinkButton href="/dashboard" variant="secondary">
        <LayoutDashboard className="h-4 w-4" aria-hidden /> Kryefaqja
      </LinkButton>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold text-muted">{title}</p>
          <h1 className="text-4xl font-bold">
            {summary ? gradeLabel(summary.percentage) : "Rezultatet"}
          </h1>
          {!attempt && latest && <p className="mt-1 text-muted">Po shfaqet rezultati yt i fundit i ruajtur.</p>}
        </div>
        {actions}
      </div>

      {attempt && !attempt.saved && (
        <Alert tone="warning">Rezultati nuk u ruajt në historik, por përgjigjet e tua shfaqen më poshtë.</Alert>
      )}

      {summary ? (
        <Card className="flex flex-col items-center gap-6 p-6 sm:flex-row sm:p-8">
          <ScoreRing percentage={summary.percentage} />
          <div className="w-full flex-1">
            <p className="text-[14px] font-bold text-muted">Rezultati përfundimtar</p>
            <p className="mt-0.5 text-3xl font-semibold tracking-tight tabular-nums">
              {summary.score}
              <span className="text-xl font-medium text-muted"> / {summary.total} të sakta</span>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              <SummaryStat label="Pyetje gjithsej" value={summary.total} />
              <SummaryStat label="Të sakta" value={summary.score} tone="good" />
              <SummaryStat label="Të gabuara" value={summary.total - summary.score} tone="bad" />
              <SummaryStat label="Përqindja" value={`${Number(summary.percentage).toFixed(summary.percentage % 1 === 0 ? 0 : 1)}%`} />
            </div>
          </div>
        </Card>
      ) : (
        <Alert tone="info">Nuk e ke përfunduar ende këtë kuiz. Kliko “Luaj përsëri” për ta luajtur.</Alert>
      )}

      {attempt && (
        <section>
          <PracticeMistakes
            className="mb-8"
            questions={attempt.items
              .filter((i) => !i.poll && !i.isCorrect)
              .map((i) => ({
                text: i.question,
                written: Boolean(i.written),
                options: i.options,
                ordering: i.ordering,
                correct: i.ordering ? i.correct.map((c) => i.options.indexOf(c)) : i.options.map((o, oi) => (i.written || i.correct.includes(o) ? oi : -1)).filter((x) => x >= 0),
                selectAll: Boolean(i.selectAll),
                explanation: i.explanation,
              }))}
          />
          <h2 className="mb-3 text-2xl font-bold">Përgjigjet e tua</h2>
          <div className="space-y-3">
            {attempt.items.map((item, i) => (
              <Card key={i} className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-2 text-xs font-semibold text-muted ring-1 ring-inset ring-border">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium leading-6">
                        {item.question}
                        {item.selectAll && <span className="ml-2 text-xs font-bold text-muted">(zgjidh të gjitha)</span>}
                      </p>
                      {item.poll ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900">
                          Sondazh
                        </span>
                      ) : item.isCorrect ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> E saktë
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900">
                          <XCircle className="h-3.5 w-3.5" aria-hidden /> E gabuar
                        </span>
                      )}
                    </div>
                    {item.written ? (
                      <div className="mt-3 space-y-1 text-sm">
                        <p>
                          <span className="text-muted">Shkruajte:</span> <span className={cn("font-semibold", !item.isCorrect && "text-red-700 dark:text-red-300")}>{item.selected[0] ?? "—"}</span>
                        </p>
                        <p>
                          <span className="text-muted">Pranohet:</span> <span className="font-semibold text-emerald-700 dark:text-emerald-300">{item.correct.join(" / ")}</span>
                        </p>
                      </div>
                    ) : item.ordering ? (
                      <OrderResult correct={item.correct} mine={item.selected} className="mt-3" />
                    ) : (
                    <ul className="mt-3 space-y-1.5">
                      {item.options.map((option, oi) => {
                        const isCorrect = item.correct.includes(option);
                        const isSelected = item.selected.includes(option);
                        if (item.poll) {
                          return (
                            <li
                              key={oi}
                              className={cn(
                                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                                isSelected ? "bg-amber-50 font-semibold text-amber-900 dark:bg-amber-950/40 dark:text-amber-100" : "text-muted",
                              )}
                            >
                              <Circle className={cn("h-4 w-4 shrink-0", isSelected ? "fill-current" : "opacity-40")} aria-hidden />
                              <span className="min-w-0 break-words">{optionLabel(option)}</span>
                              {isSelected && <span className="ml-auto shrink-0 text-xs font-medium">Zgjedhja jote</span>}
                            </li>
                          );
                        }
                        return (
                          <li
                            key={oi}
                            className={cn(
                              "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                              isCorrect && "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
                              isSelected && !isCorrect && "bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200",
                              !isCorrect && !isSelected && "text-muted",
                            )}
                          >
                            {isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                            ) : isSelected ? (
                              <XCircle className="h-4 w-4 shrink-0" aria-hidden />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 opacity-40" aria-hidden />
                            )}
                            <span className="min-w-0 break-words">{optionLabel(option)}</span>
                            {isSelected && <span className="ml-auto shrink-0 text-xs font-medium">Përgjigja jote</span>}
                            {isCorrect && !isSelected && <span className="ml-auto shrink-0 text-xs font-medium">Përgjigja e saktë</span>}
                          </li>
                        );
                      })}
                    </ul>
                    )}
                    <Explanation text={item.explanation} className="mt-3" />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold tracking-tight">
            <History className="h-5 w-5 text-muted" aria-hidden /> Provat e mëparshme
          </h2>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 text-left text-xs font-medium text-muted">
                  <th className="px-4 py-3 font-bold">Data</th>
                  <th className="px-4 py-3 font-bold">Pikët</th>
                  <th className="px-4 py-3 text-right font-bold">Përqindja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-3"><LocalTime iso={r.created_at} /></td>
                    <td className="px-4 py-3 tabular-nums">
                      {r.score} / {r.total_questions}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{Math.round(r.percentage)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      )}
    </div>
  );
}
