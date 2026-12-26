"use client";

import { useState } from "react";
import { ArrowRight, Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ANSWER_STYLES, AnswerIcon, optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import { MAX_WRITTEN, matchesWritten } from "@/lib/written";
import { Explanation } from "./explanation";
import { QuestionText } from "./question-text";

export interface PracticeQuestion {
  text: string;
  written: boolean;
  /** Options, or the accepted answers of a written question. */
  options: string[];
  /** Indexes of the right options. */
  correct: number[];
  /** Every right option has to be picked. */
  selectAll: boolean;
  explanation?: string | null;
  imageUrl?: string | null;
}

/**
 * Goes over the questions someone got wrong until each one is right. A
 * question answered wrongly comes back at the end. Nothing is saved or scored.
 */
export function PracticeMistakes({ questions, className }: { questions: PracticeQuestion[]; className?: string }) {
  // Questions still to get right; null when not practising.
  const [queue, setQueue] = useState<number[] | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [text, setText] = useState("");
  const [checked, setChecked] = useState<boolean | null>(null);

  if (!questions.length) return null;

  function start() {
    setQueue(questions.map((_, i) => i));
    setPicks([]);
    setText("");
    setChecked(null);
  }

  if (!queue) {
    return (
      <div className={cn("flex justify-center", className)}>
        <Button size="lg" onClick={start}>
          <RotateCcw className="h-5 w-5" aria-hidden /> Ushtro gabimet ({questions.length})
        </Button>
      </div>
    );
  }

  if (!queue.length) {
    return (
      <div className={cn("rounded-3xl bg-lime-300 p-6 text-center text-ink", className)} role="status">
        <p className="font-display text-2xl font-bold">I ktheve të gjitha në të sakta!</p>
        <p className="mt-1 font-semibold">Tani i di edhe pyetjet që i kishe gabim.</p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={start}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Edhe një herë
        </Button>
      </div>
    );
  }

  const q = questions[queue[0]];
  const answered = q.written ? text.trim() !== "" : picks.length > 0;

  function check(selected: number[] = picks) {
    if (checked !== null) return;
    setChecked(
      q.written
        ? matchesWritten(text, q.options)
        : q.selectAll
          ? selected.length === q.correct.length && q.correct.every((i) => selected.includes(i))
          : q.correct.includes(selected[0]),
    );
  }

  function next() {
    setQueue((list) => {
      const [first, ...rest] = list ?? [];
      return checked ? rest : [...rest, first];
    });
    setPicks([]);
    setText("");
    setChecked(null);
  }

  return (
    <section className={cn("rounded-3xl bg-white p-5 text-ink shadow-[0_5px_0_0_rgb(0_0_0/0.18)]", className)} aria-label="Ushtro gabimet">
      <p className="text-[14px] font-bold text-ink/60">
        Të mësuara: {questions.length - queue.length} nga {questions.length}
      </p>
      <p className="mt-1 font-display text-xl font-semibold leading-snug">
        <QuestionText text={q.text} />
      </p>
      {q.selectAll && <p className="mt-1 text-[14px] font-bold text-ink/60">Zgjidh të gjitha përgjigjet e sakta</p>}
      {q.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={q.imageUrl} alt="" referrerPolicy="no-referrer" className="mt-3 max-h-48 w-full rounded-2xl object-contain" />
      )}
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (checked !== null) next();
          else if (answered) check();
        }}
      >
        {q.written ? (
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            readOnly={checked !== null}
            maxLength={MAX_WRITTEN}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Shkruaj përgjigjen…"
            aria-label="Përgjigja jote"
            className="h-14 w-full rounded-2xl border-2 border-ink/20 bg-white px-4 font-display text-xl font-semibold focus:border-indigo-500 focus:outline-none"
          />
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.map((option, i) => {
              const picked = picks.includes(i);
              const right = checked !== null && q.correct.includes(i);
              return (
                <button
                  key={i}
                  type="button"
                  disabled={checked !== null}
                  aria-pressed={picked}
                  onClick={() => {
                    if (q.selectAll) return setPicks((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
                    setPicks([i]);
                    check([i]);
                  }}
                  className={cn(
                    "flex min-h-14 items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left font-semibold",
                    right ? "border-lime-500 bg-lime-100" : checked !== null && picked ? "border-red-400 bg-red-100" : picked ? "border-indigo-500 bg-indigo-50" : "border-ink/15 bg-white",
                    checked === null && "hover:border-ink/40",
                  )}
                >
                  <AnswerIcon index={i} className={cn("h-8 w-8", ANSWER_STYLES[i].tile.split(" ")[0], ANSWER_STYLES[i].text)} iconClassName="h-4 w-4" />
                  <span className="min-w-0 flex-1 break-words">{optionLabel(option)}</span>
                </button>
              );
            })}
          </div>
        )}
        {checked !== null && (
          <div className="mt-4" role="status">
            <p className={cn("flex items-center gap-2 font-display text-lg font-bold", checked ? "text-lime-800" : "text-red-700")}>
              {checked ? <Check className="h-5 w-5" strokeWidth={3} aria-hidden /> : <X className="h-5 w-5" strokeWidth={3} aria-hidden />}
              {checked ? "E saktë!" : "Jo ende. Kjo pyetje kthehet në fund."}
            </p>
            {!checked && q.written && (
              <p className="mt-1">
                Përgjigja e saktë: <span className="font-bold">{q.options.join(" / ")}</span>
              </p>
            )}
            <Explanation variant="stage" text={q.explanation} className="mt-2 bg-amber-50 shadow-none" />
          </div>
        )}
        <div className="mt-4 flex justify-end">
          {checked !== null ? (
            <Button type="submit">
              Vazhdo <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          ) : (
            (q.written || q.selectAll) && (
              <Button type="submit" disabled={!answered}>
                Kontrollo
              </Button>
            )
          )}
        </div>
      </form>
    </section>
  );
}
