"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { LocalTime } from "@/components/ui/local-time";
import { BookOpenCheck, Check, Crown, FileSpreadsheet, FileText, Radio, SlidersHorizontal, Timer, Trash2, Users, X } from "lucide-react";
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
import { DEFAULT_LIMITS, gradeFor, loadLimits, saveLimits, type GradeLimits } from "@/lib/grades";
import type { LiveQuestion } from "@/lib/live";
import { exportReportCsv, exportReportXlsx, HARD_BELOW, hardQuestions, pickedOptions, playerPct, questionStats, reportCorrects, scoredPlayed, snapshotToPayload, type GameReport } from "@/lib/report";
import { MissingStudents } from "@/components/classes/missing-students";
import { WrittenAnswers } from "@/components/live/written-answers";
import { GradeLimitsForm } from "./grade-limits";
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

export function ReportView({ report, classId = null }: { report: GameReport; classId?: string | null }) {
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [limits, setLimits] = useState<GradeLimits>(DEFAULT_LIMITS);
  const [editLimits, setEditLimits] = useState(false);
  const [marking, setMarking] = useState(false);
  const [revising, setRevising] = useState(false);
  const test = Boolean(report.game.test_mode);

  // Saved on this device, so only known in the browser.
  useEffect(() => setLimits(loadLimits()), []);

  async function mark(index: number, text: string, right: boolean) {
    setMarking(true);
    setDeleteError(null);
    const { error } = await createClient().rpc("host_mark_written", { p_game_id: report.game.id, p_index: index, p_text: text, p_right: right });
    setMarking(false);
    if (error) setDeleteError(friendlyError(error, "Përgjigja nuk u ndryshua."));
    else router.refresh();
  }

  /** New quiz with only the questions the class found hard. */
  async function makeRevision() {
    setRevising(true);
    setDeleteError(null);
    try {
      const supabase = createClient();
      const { data: game, error } = await supabase.from("live_games").select("questions").eq("id", report.game.id).single();
      if (error) throw error;
      const { data: id, error: saveError } = await supabase.rpc("save_quiz", {
        p_quiz_id: null,
        p_title: `Përsëritje: ${report.game.quiz_title}`.slice(0, 200),
        p_description: "Pyetjet që klasa i kishte më të vështira.",
        p_questions: snapshotToPayload(game.questions as LiveQuestion[], hard),
      });
      if (saveError) throw saveError;
      router.push(`/quizzes/${id as string}/edit`);
    } catch (e) {
      setRevising(false);
      setDeleteError(friendlyError(e, "Kuizi i përsëritjes nuk u krijua."));
    }
  }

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
  const hard = useMemo(() => hardQuestions(report), [report]);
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
                <span>{test ? "Test" : "Sfidë"} deri më <LocalTime iso={report.game.ends_at} /></span>
              </>
            )}
            {test && report.game.mode !== "challenge" && (
              <>
                <span className="text-border-strong">·</span>
                <span>Test</span>
              </>
            )}
            <StatusBadge status={report.game.status} />
          </span>
        }
        actions={
          <>
            {classId && (
              <LinkButton href={`/classes/${classId}`} variant="secondary">
                <Users className="h-4 w-4" aria-hidden /> Libri i notave
              </LinkButton>
            )}
            {report.game.status !== "finished" && (
              <LinkButton href={`/live/host/${report.game.id}`} variant="secondary">
                <Radio className="h-4 w-4" aria-hidden /> Hap lojën
              </LinkButton>
            )}
            <Button variant="secondary" onClick={() => exportReportCsv(report, limits)} disabled={players.length === 0}>
              <FileText className="h-4 w-4" aria-hidden /> CSV
            </Button>
            <Button
              onClick={async () => {
                setExporting(true);
                try {
                  await exportReportXlsx(report, limits);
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

      {classId && (
        <MissingStudents
          gameId={report.game.id}
          classId={classId}
          joined={players.length}
          playedAt={report.game.created_at}
          label="Mungonin"
          className="mb-4 rounded-2xl border-2 border-border bg-surface px-4 py-3"
        />
      )}

      {hard.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border-2 border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-900 dark:bg-amber-950/30">
          <div>
            <p className="font-bold">
              {hard.length === 1 ? "Një pyetje ishte e vështirë për klasën" : `${hard.length} pyetje ishin të vështira për klasën`}
            </p>
            <p className="text-[14px] text-muted">
              Nën {HARD_BELOW}% përgjigje të sakta: {hard.map((i) => `P${i + 1}`).join(", ")}. Bëji një kuiz të ri për përsëritje.
            </p>
          </div>
          <Button variant="secondary" onClick={makeRevision} loading={revising} className="shrink-0">
            {!revising && <BookOpenCheck className="h-4 w-4" aria-hidden />} Krijo kuiz përsëritjeje
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Lojtarë" value={players.length} />
        <Stat label="Pyetje të luajtura" value={`${played} / ${report.questions.length}`} />
        {test ? (
          <Stat label="Nota mesatare" value={players.length && scored ? (players.reduce((s, p) => s + gradeFor(playerPct(report, p), limits), 0) / players.length).toFixed(1).replace(".", ",") : "—"} />
        ) : (
          <Stat label="Pikë mesatare" value={avgScore} />
        )}
        <Stat label="Saktësia mesatare" value={`${accuracy}%`} />
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        {/* Leaderboard */}
        <Card className="overflow-hidden">
          <CardHeader
            title={test ? "Rezultatet" : "Renditja"}
            description="Pikët, saktësia dhe nota e çdo lojtari"
            action={
              <Button variant="secondary" size="sm" onClick={() => setEditLimits((o) => !o)} aria-expanded={editLimits}>
                <SlidersHorizontal className="h-4 w-4" aria-hidden /> Kufijtë e notave
              </Button>
            }
          />
          {editLimits && (
            <GradeLimitsForm
              limits={limits}
              onClose={() => setEditLimits(false)}
              onSave={(next) => {
                setLimits(next);
                saveLimits(next);
                setEditLimits(false);
              }}
            />
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2/50 text-left text-xs font-medium text-muted">
                  <th className="px-5 py-2.5 font-medium">#</th>
                  <th className="px-3 py-2.5 font-medium">Lojtari</th>
                  <th className="px-3 py-2.5 text-right font-medium">Pikët</th>
                  <th className="px-3 py-2.5 text-right font-medium">Të sakta</th>
                  <th className="px-3 py-2.5 text-center font-medium">Nota</th>
                  <th className="px-5 py-2.5 text-right font-medium">Koha mes.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {players.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-2.5 tabular-nums text-muted">{p.rank}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        {p.rank === 1 && !test && <Crown className="h-3.5 w-3.5 text-amber-500" aria-hidden />}
                        {p.nickname}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{p.score}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {p.correct}
                      <span className="text-muted"> / {scored}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {scored > 0 ? (
                        <span className="font-display text-[17px] font-bold tabular-nums" title={`${playerPct(report, p)}% të sakta`}>
                          {gradeFor(playerPct(report, p), limits)}
                        </span>
                      ) : (
                        "—"
                      )}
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
                    {q.correctIndexes.length > 1 && !q.written && !q.ordering && (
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
                {q.written ? (
                  <div className="mt-3">
                    <WrittenAnswers groups={q.groups} busy={marking} onMark={(text, right) => mark(q.index, text, right)} />
                    <p className="mt-2 text-xs text-muted">
                      Pranohet: <span className="font-semibold">{q.options.join(" / ")}</span>
                    </p>
                  </div>
                ) : q.ordering ? (
                  <ol className="mt-3 space-y-1.5" aria-label="Radha e saktë">
                    {reportCorrects(q).map((option, i) => (
                      <li key={i} className="flex items-center gap-3 text-[13px]">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 font-bold">{i + 1}</span>
                        <span className="min-w-0 flex-1 whitespace-pre-wrap break-words font-bold">{option}</span>
                        <span className="shrink-0 tabular-nums text-muted">
                          {q.inPlace[i]} nga {q.answered} në vend
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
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
                )}
                {q.first_votes && (
                  <p className="mt-2 text-xs font-semibold text-muted">
                    Klasa votoi dy herë: para diskutimit {q.first_votes.right} nga {q.first_votes.answered} të sakta, pastaj {q.correctCount} nga {q.answered}.
                  </p>
                )}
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
                              title={`${a.text ?? pickedOptions(a).map((i) => optionLabel(q.options[i] ?? "")).join(q.ordering ? " → " : " + ")} · ${(a.response_ms / 1000).toFixed(1)}s · +${a.points}`}
                              className={cn(
                                "inline-flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-semibold",
                                q.poll
                                  ? "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
                                  : a.is_correct
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                    : "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300",
                              )}
                            >
                              {q.written ? null : pickedOptions(a).map((i) => i + 1).join(q.ordering ? "·" : "+")}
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
