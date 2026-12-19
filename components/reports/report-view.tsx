"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { LocalTime } from "@/components/ui/local-time";
import { Check, Crown, FileSpreadsheet, FileText, Radio, Timer, Trash2, Users, X } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BackLink } from "@/components/ui/back-link";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ANSWER_STYLES, AnswerIcon, optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import { exportReportCsv, exportReportXlsx, pickedOptions, questionStats, scoredPlayed, type GameReport } from "@/lib/report";
import { StatusBadge } from "./status-badge";
import { QuestionText } from "@/components/quiz/question-text";


function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="p-4">
      <p className="text-[13px] font-extrabold text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums">{value}</p>
    </Card>
  );
}

export function ReportView({ report }: { report: GameReport }) {
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function deleteReport() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await createClient().rpc("host_delete_game", { p_game_id: report.game.id });
      if (error) throw error;
      router.replace("/reports");
      router.refresh();
    } catch (e) {
      setDeleting(false);
      setConfirmDelete(false);
      setDeleteError(friendlyError(e, "Raporti nuk u fshi."));
    }
  }
  const stats = useMemo(() => questionStats(report), [report]);
  const played = report.game.questions_played;
  const scored = scoredPlayed(report);
  const players = report.players;

  const avgScore = players.length ? Math.round(players.reduce((s, p) => s + p.score, 0) / players.length) : 0;
  const accuracy =
    players.length && scored ? Math.round((players.reduce((s, p) => s + p.correct, 0) / (players.length * scored)) * 100) : 0;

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
        eyebrow={<BackLink href="/reports">Raportet</BackLink>}
        title={report.game.quiz_title}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
            <LocalTime iso={report.game.created_at} />
            <span className="text-border-strong">·</span>
            <span>Kodi {report.game.code}</span>
            {report.game.mode === "challenge" && report.game.ends_at && (
              <>
                <span className="text-border-strong">·</span>
                <span>Sfidë deri më <LocalTime iso={report.game.ends_at} /></span>
              </>
            )}
            <StatusBadge status={report.game.status} />
          </span>
        }
        actions={
          <>
            {report.game.status !== "finished" && (
              <LinkButton href={`/live/host/${report.game.id}`} variant="secondary">
                <Radio className="h-4 w-4" aria-hidden /> Hap lojën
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
              {!exporting && <FileSpreadsheet className="h-4 w-4" aria-hidden />} Excel
            </Button>
            <Button
              variant="secondary"
              onClick={() => setConfirmDelete(true)}
              aria-label="Fshi raportin"
              title="Fshi raportin"
              className="text-red-600 hover:text-red-700 dark:text-red-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </Button>
          </>
        }
      />

      {deleteError && (
        <Alert tone="error" className="mb-4">
          {deleteError}
        </Alert>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Ta fshij raportin?"
        description={
          report.game.status === "finished"
            ? "Lojtarët dhe të gjitha përgjigjet e kësaj loje do të fshihen përgjithmonë. Kuizi mbetet."
            : "Kjo lojë është ende e hapur: lojtarët do të nxirren jashtë dhe rezultatet do të fshihen përgjithmonë. Kuizi mbetet."
        }
        confirmLabel="Fshi raportin"
        loading={deleting}
        onConfirm={deleteReport}
        onCancel={() => setConfirmDelete(false)}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Lojtarë" value={players.length} />
        <Stat label="Pyetje të luajtura" value={`${played} / ${report.questions.length}`} />
        <Stat label="Pikë mesatare" value={avgScore} />
        <Stat label="Saktësia mesatare" value={`${accuracy}%`} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Leaderboard */}
        <Card className="overflow-hidden">
          <CardHeader title="Renditja" description="Pikët dhe saktësia e çdo lojtari" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 text-left text-xs font-medium text-muted">
                  <th className="px-5 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Lojtari</th>
                  <th className="px-3 py-2.5 text-right font-medium">Pikët</th>
                  <th className="px-3 py-2.5 text-right font-medium">Të sakta</th>
                  <th className="px-5 py-2.5 text-right font-medium">Koha mes.</th>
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
                      <span className="text-muted"> / {scored}</span>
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
          <CardHeader title="Pyetjet" description="Si u përgjigj klasa në çdo pyetje" />
          <ul className="divide-y divide-border">
            {stats.map((q) => (
              <li key={q.index} className="px-5 py-4">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-[13.5px] font-medium leading-5">
                    <span className="text-muted">{q.index + 1}. </span>
                    <QuestionText text={q.text} />
                    {q.correctIndexes.length > 1 && (
                      <span className="ml-1.5 text-xs font-bold text-muted">
                        ({q.select_all ? "duheshin të gjitha" : `${q.correctIndexes.length} të sakta`})
                      </span>
                    )}
                  </p>
                  {q.poll ? (
                    <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900">
                      Sondazh
                    </span>
                  ) : (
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
                    {q.pctCorrect}% të saktë
                  </span>
                  )}
                </div>
                <div className="mt-3 space-y-1.5">
                  {q.options.map((option, i) => {
                    const pct = players.length ? (q.counts[i] / players.length) * 100 : 0;
                    const isCorrect = q.correctIndexes.includes(i);
                    return (
                      <div key={i} className="flex items-center gap-3 text-[13px]">
                        <span
                          className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md", ANSWER_STYLES[i].tile.split(" ")[0], ANSWER_STYLES[i].text)}
                        >
                          {isCorrect ? <Check className="h-4 w-4" strokeWidth={3.5} /> : <AnswerIcon index={i} className="h-full w-full bg-transparent" iconClassName="h-3.5 w-3.5" />}
                        </span>
                        <span className={cn("w-32 shrink-0 truncate sm:w-40", isCorrect ? "font-bold" : "text-muted")}>{optionLabel(option)}</span>
                        <span className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <span
                            className={cn("absolute inset-y-0 left-0 rounded-full", isCorrect ? "bg-lime-500" : "bg-border-strong")}
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className="w-6 shrink-0 text-right tabular-nums text-muted">{q.counts[i]}</span>
                      </div>
                    );
                  })}
                </div>
                {q.answered < players.length && (
                  <p className="mt-2 text-xs text-muted">{players.length - q.answered} nuk u përgjigjën</p>
                )}
              </li>
            ))}
            {stats.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted">Nuk u luajt asnjë pyetje.</li>}
          </ul>
        </Card>
      </div>

      {/* Answer grid */}
      {players.length > 0 && played > 0 && (
        <Card className="mt-6 overflow-hidden">
          <CardHeader title="Përgjigjet sipas lojtarit" description="Përgjigja e çdo lojtari në çdo pyetje" />
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 text-xs font-medium text-muted">
                  <th className="sticky left-0 bg-surface px-5 py-2.5 text-left font-medium">Lojtari</th>
                  {stats.map((q) => (
                    <th key={q.index} className="px-2 py-2.5 text-center font-medium" title={q.text}>
                      P{q.index + 1}
                    </th>
                  ))}
                  <th className="px-5 py-2.5 text-right font-medium">Pikët</th>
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
                              title={`${pickedOptions(a).map((i) => optionLabel(q.options[i] ?? "")).join(" + ")} · ${(a.response_ms / 1000).toFixed(1)}s · +${a.points}`}
                              className={cn(
                                "inline-flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold",
                                q.poll
                                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                                  : a.is_correct
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                    : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300",
                              )}
                            >
                              {pickedOptions(a).map((i) => i + 1).join("+")}
                              {q.poll ? null : a.is_correct ? <Check className="h-3 w-3" strokeWidth={3} /> : <X className="h-3 w-3" strokeWidth={3} />}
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
              <Users className="h-3.5 w-3.5" aria-hidden /> Kalo miun mbi një përgjigje për të parë tekstin, kohën dhe pikët.
            </span>
            <span className="inline-flex items-center gap-1">
              <Timer className="h-3.5 w-3.5" aria-hidden /> Koha bazë: {report.game.time_limit} sek për pyetje
            </span>
          </p>
        </Card>
      )}
    </>
  );
}
