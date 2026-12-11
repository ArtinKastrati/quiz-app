"use client";

import { useMemo, useState } from "react";
import { Check, Crown, FileSpreadsheet, FileText, Radio, Timer, Users, X } from "lucide-react";
import { BackLink } from "@/components/ui/back-link";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/quiz";
import { exportReportCsv, exportReportXlsx, questionStats, type GameReport } from "@/lib/report";
import { StatusBadge } from "./status-badge";

const LETTERS = "ABCDEF";

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
    </Card>
  );
}

export function ReportView({ report }: { report: GameReport }) {
  const [exporting, setExporting] = useState(false);
  const stats = useMemo(() => questionStats(report), [report]);
  const played = report.game.questions_played;
  const players = report.players;

  const avgScore = players.length ? Math.round(players.reduce((s, p) => s + p.score, 0) / players.length) : 0;
  const accuracy =
    players.length && played ? Math.round((players.reduce((s, p) => s + p.correct, 0) / (players.length * played)) * 100) : 0;

  // answers[playerId][questionIndex]
  const grid = useMemo(() => {
    const m = new Map<string, Map<number, GameReport["answers"][number]>>();
    report.answers.forEach((a) => {
      if (!m.has(a.player_id)) m.set(a.player_id, new Map());
      m.get(a.player_id)!.set(a.question_index, a);
    });
    return m;
  }, [report.answers]);

  return (
    <>
      <PageHeader
        eyebrow={<BackLink href="/reports">Reports</BackLink>}
        title={report.game.quiz_title}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{formatDateTime(report.game.created_at)}</span>
            <span className="text-border-strong">·</span>
            <span>Code {report.game.code}</span>
            {report.game.mode === "challenge" && report.game.ends_at && (
              <>
                <span className="text-border-strong">·</span>
                <span>Challenge until {formatDateTime(report.game.ends_at)}</span>
              </>
            )}
            <StatusBadge status={report.game.status} />
          </span>
        }
        actions={
          <>
            {report.game.status !== "finished" && (
              <LinkButton href={`/live/host/${report.game.id}`} variant="secondary">
                <Radio className="h-4 w-4" aria-hidden /> Open game
              </LinkButton>
            )}
            <Button variant="secondary" onClick={() => exportReportCsv(report)} disabled={players.length === 0}>
              <FileText className="h-4 w-4" aria-hidden /> CSV
            </Button>
            <Button
              onClick={async () => {
                setExporting(true);
                try {
                  await exportReportXlsx(report);
                } finally {
                  setExporting(false);
                }
              }}
              loading={exporting}
              disabled={players.length === 0}
            >
              {!exporting && <FileSpreadsheet className="h-4 w-4" aria-hidden />} Export to Excel
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Players" value={players.length} />
        <Stat label="Questions played" value={`${played} / ${report.questions.length}`} />
        <Stat label="Average score" value={avgScore} />
        <Stat label="Average accuracy" value={`${accuracy}%`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Leaderboard */}
        <Card className="overflow-hidden">
          <CardHeader title="Leaderboard" description="Final scores and accuracy per player" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 text-left text-xs font-medium text-muted">
                  <th className="px-5 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Player</th>
                  <th className="px-3 py-2.5 text-right font-medium">Score</th>
                  <th className="px-3 py-2.5 text-right font-medium">Correct</th>
                  <th className="px-5 py-2.5 text-right font-medium">Avg. time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {players.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-2.5 tabular-nums text-muted">{p.rank}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        {p.rank === 1 && <Crown className="h-3.5 w-3.5 text-amber-500" aria-hidden />}
                        {p.nickname}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{p.score}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {p.correct}
                      <span className="text-muted"> / {played}</span>
                    </td>
                    <td className="px-5 py-2.5 text-right tabular-nums text-muted">
                      {p.avg_ms != null ? `${(p.avg_ms / 1000).toFixed(1)}s` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Question breakdown */}
        <Card className="overflow-hidden">
          <CardHeader title="Questions" description="How the class answered each question" />
          <ul className="divide-y divide-border">
            {stats.map((q) => (
              <li key={q.index} className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-[13.5px] font-medium leading-5">
                    <span className="text-muted">{q.index + 1}. </span>
                    {q.text}
                  </p>
                  <span
                    className={cn(
                      "shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-inset",
                      q.pctCorrect >= 70
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900"
                        : q.pctCorrect >= 40
                          ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900"
                          : "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-900",
                    )}
                  >
                    {q.pctCorrect}% correct
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  {q.options.map((option, i) => {
                    const pct = players.length ? (q.counts[i] / players.length) * 100 : 0;
                    const isCorrect = i === q.correctIndex;
                    return (
                      <div key={i} className="flex items-center gap-3 text-[13px]">
                        <span
                          className={cn(
                            "flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-semibold",
                            isCorrect ? "bg-emerald-500 text-white" : "bg-surface-2 text-muted ring-1 ring-inset ring-border",
                          )}
                        >
                          {isCorrect ? <Check className="h-3 w-3" strokeWidth={3} /> : LETTERS[i]}
                        </span>
                        <span className={cn("w-32 shrink-0 truncate sm:w-40", isCorrect ? "font-medium" : "text-muted")}>{option}</span>
                        <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <span
                            className={cn("absolute inset-y-0 left-0 rounded-full", isCorrect ? "bg-emerald-500" : "bg-border-strong")}
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="w-6 shrink-0 text-right tabular-nums text-muted">{q.counts[i]}</span>
                      </div>
                    );
                  })}
                </div>
                {q.answered < players.length && (
                  <p className="mt-2 text-xs text-muted">{players.length - q.answered} did not answer</p>
                )}
              </li>
            ))}
            {stats.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">No questions were played.</li>}
          </ul>
        </Card>
      </div>

      {/* Answer grid */}
      {players.length > 0 && played > 0 && (
        <Card className="mt-6 overflow-hidden">
          <CardHeader title="Answers by player" description="Every player's answer to every question" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 text-xs font-medium text-muted">
                  <th className="sticky left-0 bg-surface px-5 py-2.5 text-left font-medium">Player</th>
                  {stats.map((q) => (
                    <th key={q.index} className="px-2 py-2.5 text-center font-medium" title={q.text}>
                      Q{q.index + 1}
                    </th>
                  ))}
                  <th className="px-5 py-2.5 text-right font-medium">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {players.map((p) => (
                  <tr key={p.id}>
                    <td className="sticky left-0 max-w-40 truncate bg-surface px-5 py-2 font-medium">{p.nickname}</td>
                    {stats.map((q) => {
                      const a = grid.get(p.id)?.get(q.index);
                      return (
                        <td key={q.index} className="px-2 py-2 text-center">
                          {a ? (
                            <span
                              title={`${q.options[a.option_index]} · ${(a.response_ms / 1000).toFixed(1)}s · +${a.points}`}
                              className={cn(
                                "inline-flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold",
                                a.is_correct
                                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                  : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300",
                              )}
                            >
                              {LETTERS[a.option_index]}
                              {a.is_correct ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
                            </span>
                          ) : (
                            <span className="text-muted/60">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-5 py-2 text-right font-semibold tabular-nums">{p.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="flex flex-wrap items-center gap-4 border-t border-border px-5 py-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" aria-hidden /> Hover an answer to see the option, time and points.
            </span>
            <span className="inline-flex items-center gap-1">
              <Timer className="h-3.5 w-3.5" aria-hidden /> Time limit: {report.game.time_limit}s per question
            </span>
          </p>
        </Card>
      )}
    </>
  );
}
