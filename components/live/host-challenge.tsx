"use client";

import Link from "next/link";
import { LocalTime } from "@/components/ui/local-time";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, CalendarClock, Check, Copy, LayoutDashboard, Square, Users } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Brand } from "@/components/brand";
import { Stage } from "./stage";
import { JoinQrCode } from "./join-qr-code";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { HOST_GAME_COLUMNS, useLiveSync, type HostGame as HostGameRow, type LivePlayer } from "@/lib/live";
import { createClient } from "@/lib/supabase/client";
import { fetchPlayers } from "@/lib/avatars";
import { MissingStudents } from "@/components/classes/missing-students";
import { PlayerAvatar } from "./avatar";

function timeLeft(endsAt: string, now: number) {
  const ms = new Date(endsAt).getTime() - now;
  if (ms <= 0) return "Mbyllur";
  const mins = Math.floor(ms / 60000);
  const days = Math.floor(mins / 1440);
  const hours = Math.floor((mins % 1440) / 60);
  if (days > 0) return `edhe ${days} ditë e ${hours} orë`;
  if (hours > 0) return `edhe ${hours} orë e ${mins % 60} min`;
  return `edhe ${Math.max(1, mins)} min`;
}

/** Host view of a self-paced challenge: share the code, watch progress. */
export function HostChallenge({ initialGame }: { initialGame: HostGameRow }) {
  const [game, setGame] = useState(initialGame);
  const [players, setPlayers] = useState<LivePlayer[]>([]);
  const [answered, setAnswered] = useState<Record<string, { answered: number; correct: number }>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const refresh = useCallback(async () => {
    const supabase = createClient();
    const [g, p, a] = await Promise.all([
      supabase.from("live_games").select(HOST_GAME_COLUMNS).eq("id", initialGame.id).maybeSingle(),
      fetchPlayers(supabase, initialGame.id),
      supabase.from("live_answers").select("player_id, is_correct").eq("game_id", initialGame.id),
    ]);
    if (g.data) setGame(g.data as HostGameRow);
    if (p.data) setPlayers(p.data as LivePlayer[]);
    if (a.data) {
      const map: Record<string, { answered: number; correct: number }> = {};
      for (const row of a.data as { player_id: string; is_correct: boolean | null }[]) {
        const entry = (map[row.player_id] ??= { answered: 0, correct: 0 });
        if (row.is_correct === null) continue; // poll answers are not right or wrong
        entry.answered += 1;
        if (row.is_correct) entry.correct += 1;
      }
      setAnswered(map);
    }
  }, [initialGame.id]);

  useLiveSync(initialGame.id, refresh, 5000);

  useEffect(() => {
    setOrigin(window.location.origin);
    setNow(Date.now());
    refresh();
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const total = game.questions.length;
  const closed = game.status === "finished" || (now !== null && game.ends_at !== null && new Date(game.ends_at).getTime() <= now);
  const finishedCount = players.filter((p) => p.finished_at).length;
  const joinLink = origin ? `${origin}/join?code=${game.code}` : "";

  const avgAccuracy = useMemo(() => {
    const totals = Object.values(answered).reduce((acc, v) => ({ a: acc.a + v.answered, c: acc.c + v.correct }), { a: 0, c: 0 });
    return totals.a ? Math.round((totals.c / totals.a) * 100) : null;
  }, [answered]);

  async function endChallenge() {
    setBusy(true);
    setError(null);
    const { error } = await createClient().rpc("host_end_game", { p_game_id: game.id });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    refresh();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(joinLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Nuk u kopjua. Zgjidhe lidhjen dhe kopjoje vetë.");
    }
  }

  return (
    <Stage theme={game.theme}>
      <ConfirmDialog
        open={confirmEnd}
        title="Ta mbyll sfidën?"
        description="Kush nuk ka mbaruar nuk do të mund të vazhdojë."
        confirmLabel="Mbyll sfidën"
        loading={busy}
        onCancel={() => setConfirmEnd(false)}
        onConfirm={async () => {
          await endChallenge();
          setConfirmEnd(false);
        }}
      />
      <header className="flex h-16 festive:h-20 festive:pt-5 items-center justify-between gap-4 border-b border-white/[0.06] px-4 sm:px-8">
        <Brand light />
        <p className="hidden min-w-0 truncate text-sm font-medium text-muted sm:block">{game.quiz_title}</p>
        {!closed ? (
          <Button variant="ghost" size="sm" onClick={() => setConfirmEnd(true)} disabled={busy}>
            <Square className="h-3.5 w-3.5" aria-hidden /> Mbyll sfidën
          </Button>
        ) : (
          <span />
        )}
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-6 sm:px-6 lg:py-10">
        {error && (
          <Alert tone="error" className="mb-4">
            {error}
          </Alert>
        )}

        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-indigo-950/40 backdrop-blur sm:p-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full bg-indigo-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-200 ring-1 ring-inset ring-indigo-400/30">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden /> {game.test_mode ? "Test me afat" : "Sfidë me afat"}
              </p>
              <h1 className="mt-3 truncate text-2xl font-semibold tracking-tight text-white sm:text-3xl">{game.quiz_title}</h1>
              {game.ends_at && (
                <p className="mt-1 text-sm text-muted">
                  {closed ? "Mbyllur" : <>E hapur deri më <LocalTime iso={game.ends_at} /></>}
                  {!closed && now !== null && <span className="ml-2 font-medium text-white">· {timeLeft(game.ends_at, now)}</span>}
                </p>
              )}
              {!closed && (
                <>
                  <p className="mt-6 font-display text-lg font-semibold text-lime-300">Kodi i lojës</p>
                  <p className="mt-1 text-6xl font-bold tracking-[0.15em] tabular-nums text-white">{game.code}</p>
                  {joinLink && (
                    <div className="mt-4 flex max-w-md items-center gap-2">
                      <input
                        readOnly
                        value={joinLink}
                        onFocus={(e) => e.target.select()}
                        className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.06] px-3 text-sm text-white"
                        aria-label="Lidhja për të hyrë"
                      />
                      <Button variant="secondary" size="sm" onClick={copyLink}>
                        {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                        {copied ? "U kopjua" : "Kopjo lidhjen"}
                      </Button>
                    </div>
                  )}
                  <p className="mt-3 max-w-md text-sm text-muted">
                    Ndaje kodin ose lidhjen. Nxënësit përgjigjen me ritmin e tyre
                    {game.test_mode ? ". Rezultatet i shohin vetëm kur ta mbyllësh testin ose kur të kalojë afati." : " dhe shohin menjëherë nëse e gjetën."}
                  </p>
                </>
              )}
            </div>
            {!closed && joinLink && <JoinQrCode url={joinLink} />}
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-6 sm:grid-cols-4">
            {[
              { label: "Lojtarë", value: players.length },
              { label: "Mbaruan", value: finishedCount },
              { label: "Pyetje", value: total },
              { label: "Saktësia", value: avgAccuracy === null ? "–" : `${avgAccuracy}%` },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-white/[0.04] px-4 py-3 ring-1 ring-inset ring-white/[0.06]">
                <dt className="text-xs text-muted">{s.label}</dt>
                <dd className="mt-0.5 text-2xl font-semibold tabular-nums text-white">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted">
            <Users className="h-4 w-4" aria-hidden /> Përparimi
          </h2>
          {game.class_id && (
            <MissingStudents gameId={game.id} classId={game.class_id} joined={players.length} label={closed ? "Nuk hynë" : "Ende pa hyrë"} className="mb-4 rounded-2xl bg-white/[0.04] px-5 py-3 text-white/85" />
          )}
          {players.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center text-muted">
              Ende s'ka hyrë askush. Faqja përditësohet vetë.
            </p>
          ) : (
            <ol className="space-y-2">
              {players.map((p, i) => {
                const stats = answered[p.id] ?? { answered: 0, correct: 0 };
                const done = p.finished_at ? total : Math.max(0, p.current_index);
                const pct = Math.round((done / total) * 100);
                return (
                  <li key={p.id} className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-3">
                    {!game.test_mode && <span className="w-6 text-center font-semibold text-muted">{i + 1}</span>}
                    <PlayerAvatar avatar={p.avatar} nickname={p.nickname} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="truncate font-medium text-white">{p.nickname}</span>
                        <span className="shrink-0 text-xs text-muted">
                          {p.finished_at ? "Mbaroi" : p.current_index < 0 ? "Nuk ka filluar" : `Pyetja ${p.current_index + 1} nga ${total}`}
                          {stats.answered > 0 && ` · ${stats.correct}/${stats.answered} të sakta`}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className={cn("h-full rounded-full transition-all", p.finished_at ? "bg-emerald-500" : "bg-indigo-500")}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    {!game.test_mode && <span className="w-16 text-right font-semibold tabular-nums text-white">{p.score}</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="mt-10 flex flex-wrap justify-center gap-2">
          <Link href={`/reports/${game.id}`} className={buttonClasses("secondary")}>
            <BarChart3 className="h-4 w-4" aria-hidden /> Raporti i plotë
          </Link>
          <Link href="/dashboard" className={buttonClasses("secondary")}>
            <LayoutDashboard className="h-4 w-4" aria-hidden /> Kryefaqja
          </Link>
        </div>
      </main>
    </Stage>
  );
}
