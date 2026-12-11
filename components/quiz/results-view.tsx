"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Circle, History, LayoutDashboard, RotateCcw, XCircle } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageSpinner } from "@/components/ui/spinner";
import { cn } from "@/lib/cn";
import { gradeLabel, loadAttempt, type Attempt } from "@/lib/attempt";
import { formatDateTime } from "@/lib/quiz";
import type { QuizResultRow } from "@/lib/types";

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "good" | "bad" }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl font-semibold tabular-nums",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
          tone === "bad" && "text-red-600 dark:text-red-400",
        )}
      >
        {value}
      </p>
    </Card>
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
        <RotateCcw className="h-4 w-4" aria-hidden /> Restart quiz
      </LinkButton>
      <LinkButton href="/dashboard" variant="secondary">
        <LayoutDashboard className="h-4 w-4" aria-hidden /> Back to dashboard
      </LinkButton>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-muted">{title}</p>
          <h1 className="text-2xl font-semibold tracking-tight">
            {summary ? gradeLabel(summary.percentage) : "Results"}
          </h1>
          {!attempt && latest && <p className="mt-1 text-sm text-muted">Showing your latest saved result.</p>}
        </div>
        {actions}
      </div>

      {attempt && !attempt.saved && (
        <Alert tone="warning">Your result could not be saved to your history, but your answers are shown below.</Alert>
      )}

      {summary ? (
        <>
          <Card className="p-5 sm:p-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm text-muted">Final score</p>
                <p className="text-4xl font-semibold tabular-nums">
                  {summary.score}
                  <span className="text-2xl text-muted"> / {summary.total}</span>
                </p>
              </div>
              <p className="text-3xl font-semibold tabular-nums text-indigo-600 dark:text-indigo-400">
                {Number(summary.percentage).toFixed(summary.percentage % 1 === 0 ? 0 : 1)}%
              </p>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className={cn(
                  "h-full rounded-full",
                  summary.percentage >= 75 ? "bg-emerald-500" : summary.percentage >= 50 ? "bg-amber-500" : "bg-red-500",
                )}
                style={{ width: `${summary.percentage}%` }}
              />
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <Stat label="Total questions" value={summary.total} />
            <Stat label="Correct" value={summary.score} tone="good" />
            <Stat label="Incorrect" value={summary.total - summary.score} tone="bad" />
            <Stat label="Percentage" value={`${Math.round(summary.percentage)}%`} />
          </div>
        </>
      ) : (
        <Alert tone="info">You have not completed this quiz yet. Press “Restart quiz” to play it.</Alert>
      )}

      {attempt && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Answer review</h2>
          <div className="space-y-3">
            {attempt.items.map((item, i) => (
              <Card key={i} className={cn("border-l-4 p-4 sm:p-5", item.isCorrect ? "border-l-emerald-500" : "border-l-red-500")}>
                <div className="flex items-start gap-3">
                  {item.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-label="Correct" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-label="Incorrect" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      <span className="text-muted">{i + 1}.</span> {item.question}
                    </p>
                    <ul className="mt-3 space-y-1.5">
                      {item.options.map((option, oi) => {
                        const isCorrect = option === item.correct;
                        const isSelected = option === item.selected;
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
                            <span className="min-w-0 break-words">{option}</span>
                            {isSelected && <span className="ml-auto shrink-0 text-xs font-medium">Your answer</span>}
                            {isCorrect && !isSelected && <span className="ml-auto shrink-0 text-xs font-medium">Correct answer</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <History className="h-5 w-5 text-muted" aria-hidden /> Previous attempts
          </h2>
          <Card className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 text-right font-medium">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-3">{formatDateTime(r.created_at)}</td>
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
