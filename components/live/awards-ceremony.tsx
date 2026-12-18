"use client";

import { useEffect, useMemo, useState } from "react";
import { computeAwards, type AwardAnswer, type AwardPlayer } from "@/lib/awards";
import { sounds } from "@/lib/sound";
import { createClient } from "@/lib/supabase/client";
import { PlayerAvatar } from "./avatar";

const CARD_GAP_MS = 700;

/** "Çmimet e klasës": fun awards for the class after the podium, one card at a time. */
export function AwardsCeremony({ gameId, players, totalQuestions }: { gameId: string; players: AwardPlayer[]; totalQuestions: number }) {
  const [answers, setAnswers] = useState<AwardAnswer[] | null>(null);
  useEffect(() => {
    let alive = true;
    createClient()
      .from("live_answers")
      .select("player_id, question_index, is_correct, points, response_ms")
      .eq("game_id", gameId)
      .then(({ data }) => {
        if (alive) setAnswers((data as AwardAnswer[] | null) ?? []);
      });
    return () => {
      alive = false;
    };
  }, [gameId]);

  const awards = useMemo(() => (answers ? computeAwards(players, answers, totalQuestions) : []), [answers, players, totalQuestions]);

  // A soft chime as each card flips in.
  useEffect(() => {
    const timers = awards.map((_, i) => window.setTimeout(() => sounds.join(), 400 + i * CARD_GAP_MS));
    return () => timers.forEach(window.clearTimeout);
  }, [awards]);

  if (!awards.length) return null;
  return (
    <section className="mt-12 w-full max-w-5xl" aria-label="Çmimet e klasës">
      <h2 className="animate-enter text-center font-display text-3xl font-bold text-white">
        <span aria-hidden>🏆 </span>Çmimet e klasës
      </h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {awards.map((a, i) => (
          <li
            key={a.key}
            className="flex animate-card-flip items-center gap-4 rounded-3xl bg-white p-4 text-ink shadow-[0_6px_0_0_rgb(0_0_0/0.25)]"
            style={{ animationDelay: `${400 + i * CARD_GAP_MS}ms` }}
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ffe27a] to-[#f59e0b] text-3xl shadow-[0_3px_0_0_#b45309]" aria-hidden>
              {a.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-bold leading-tight">{a.title}</p>
              <p className="text-[13px] font-semibold leading-snug text-ink/60">{a.reason}</p>
              <p className="mt-1.5 flex items-center gap-2">
                <PlayerAvatar avatar={a.player.avatar} nickname={a.player.nickname} size="sm" className="[&>span:first-child]:bg-ink/5" />
                <span className="min-w-0 truncate font-display text-lg font-bold">{a.player.nickname}</span>
              </p>
              <p className="text-[13px] font-bold text-[#0b7469]">{a.detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
