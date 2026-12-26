"use client";

import { useState } from "react";
import { BarChart3, Check, ChevronDown, ListChecks, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ANSWER_STYLES, AnswerIcon, optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { friendlyError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/client";
import type { PlayerCredentials } from "@/lib/live";
import { QuestionText } from "@/components/quiz/question-text";
import { Explanation } from "@/components/quiz/explanation";
import { OrderResult } from "@/components/quiz/order-picker";
import { PracticeMistakes } from "@/components/quiz/practice-mistakes";

interface ReviewItem {
  index: number;
  text: string;
  type: string;
  options: string[];
  select_all: boolean;
  correct_indexes: number[];
  picked: number[] | null;
  is_correct: boolean | null;
  points: number;
  explanation?: string | null;
  /** From migration 0015. */
  image_url?: string | null;
  answer_text?: string | null;
}

/** After the game: the player's own answers next to the correct ones. */
export function PlayerReview({ creds, test = false }: { creds: PlayerCredentials; test?: boolean }) {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (open) return setOpen(false);
    setOpen(true);
    if (items) return;
    setLoading(true);
    setError(null);
    const { data, error } = await createClient().rpc("player_review", { p_player_id: creds.player_id, p_token: creds.token });
    setLoading(false);
    if (error) return setError(friendlyError(error));
    setItems((data as ReviewItem[]) ?? []);
  }

  const scored = items?.filter((i) => i.type !== "poll") ?? [];
  const right = scored.filter((i) => i.is_correct).length;

  return (
    <div className="mt-8">
      <Button variant="secondary" size="lg" className="mx-auto flex" onClick={toggle} loading={loading} aria-expanded={open}>
        {!loading && <ListChecks className="h-5 w-5" aria-hidden />}
        {open ? "Fshih përgjigjet" : "Shiko përgjigjet e mia"}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} aria-hidden />
      </Button>

      {open && error && <p className="mt-4 rounded-2xl bg-white/10 p-4 text-center text-white">{error}</p>}

      {open && items && (
        <div className="mt-5 animate-enter">
          {scored.length > 0 && (
            <p className="mb-3 text-center font-display text-xl text-white">
              Të sakta: <span className="font-bold text-lime-300">{right}</span> nga {scored.length}
            </p>
          )}
          <PracticeMistakes
            className="mb-5"
            questions={scored
              .filter((i) => !i.is_correct)
              .map((i) => ({
                text: i.text,
                written: i.type === "short_answer",
                ordering: i.type === "ordering",
                options: i.options,
                correct: i.correct_indexes,
                selectAll: i.select_all,
                explanation: i.explanation,
                imageUrl: i.image_url,
              }))}
          />
          <ol className="space-y-3">
            {items.map((item) => {
              const poll = item.type === "poll";
              const picked = item.picked ?? [];
              return (
                <li key={item.index} className="rounded-3xl bg-white p-4 text-ink shadow-[0_5px_0_0_rgb(0_0_0/0.25)]">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                        poll ? "bg-amber-300 text-[#2a1800]" : item.is_correct ? "bg-lime-400 text-ink" : "bg-[#ff6145] text-white",
                      )}
                      aria-label={poll ? "Sondazh" : item.is_correct ? "E saktë" : item.picked ? "Gabim" : "Pa përgjigje"}
                    >
                      {poll ? <BarChart3 className="h-4 w-4" /> : item.is_correct ? <Check className="h-5 w-5" strokeWidth={3} /> : <X className="h-5 w-5" strokeWidth={3} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-semibold leading-snug">
                        {item.index + 1}. <QuestionText text={item.text} />
                      </p>
                      <p className="mt-0.5 text-[13px] font-bold text-ink/55">
                        {poll ? "Sondazh" : !item.picked ? "Nuk u përgjigje" : test ? (item.is_correct ? "E saktë" : "E gabuar") : item.is_correct ? `+${item.points} pikë` : "0 pikë"}
                        {item.select_all && " · duheshin të gjitha"}
                      </p>
                    </div>
                  </div>
                  {item.type === "short_answer" ? (
                    <div className="mt-3 space-y-1.5 text-[15px] font-semibold">
                      {item.answer_text && <p className={cn("rounded-xl px-3 py-2", item.is_correct ? "bg-lime-100 text-lime-950" : "bg-red-100 text-red-900")}>Shkruajte: {item.answer_text}</p>}
                      {!item.is_correct && <p className="rounded-xl bg-lime-100 px-3 py-2 text-lime-950">Përgjigja e saktë: {item.options.join(" / ")}</p>}
                    </div>
                  ) : item.type === "ordering" ? (
                    <OrderResult correct={item.correct_indexes.map((i) => item.options[i])} mine={picked.map((i) => item.options[i])} className="mt-3" />
                  ) : (
                  <ul className="mt-3 grid gap-1.5">
                    {item.options.map((option, i) => {
                      const isRight = item.correct_indexes.includes(i);
                      const mine = picked.includes(i);
                      return (
                        <li
                          key={i}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-[15px] font-semibold",
                            isRight ? "bg-lime-100 text-lime-950" : mine ? (poll ? "bg-amber-100 text-amber-950" : "bg-red-100 text-red-900") : "bg-ink/5 text-ink/60",
                          )}
                        >
                          <AnswerIcon index={i} className={cn("h-7 w-7 shrink-0", ANSWER_STYLES[i].tile.split(" ")[0], ANSWER_STYLES[i].text)} iconClassName="h-4 w-4" />
                          <span className="min-w-0 flex-1 break-words">{optionLabel(option)}</span>
                          {mine && <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-[11px] font-bold text-white">Ti</span>}
                          {isRight && <Check className="h-4 w-4 shrink-0 text-lime-700" strokeWidth={3} aria-label="E saktë" />}
                        </li>
                      );
                    })}
                  </ul>
                  )}
                  <Explanation variant="stage" text={item.explanation} className="mt-2 bg-amber-50 shadow-none" />
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
