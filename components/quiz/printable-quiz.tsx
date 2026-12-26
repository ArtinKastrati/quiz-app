"use client";

import { useState } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import type { QuizDraft } from "@/lib/types";
import { QuestionText } from "@/components/quiz/question-text";

const LETTERS = "abcdef";

/**
 * A plain, printable version of a quiz: a test sheet for students, with an
 * optional answer key on its own page at the end. The toolbar is not printed.
 */
export function PrintableQuiz({ draft }: { draft: QuizDraft }) {
  const [key, setKey] = useState<"none" | "page" | "inline">("page");
  const [nameLine, setNameLine] = useState(true);
  const [images, setImages] = useState(true);
  const scored = draft.questions.filter((q) => q.type !== "poll");

  return (
    <div className="min-h-screen bg-neutral-100 text-black print:bg-white">
      {/* Toolbar (screen only) */}
      <div className="sticky top-0 z-10 border-b border-neutral-300 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[52rem] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 text-[14px]">
          <span className="font-display text-lg font-semibold">Printo kuizin</span>
          <label className="flex items-center gap-2">
            Përgjigjet:
            <select value={key} onChange={(e) => setKey(e.target.value as typeof key)} className="h-9 rounded-lg border border-neutral-300 bg-white px-2">
              <option value="page">Në faqe të veçantë në fund</option>
              <option value="inline">Të shënuara te pyetjet</option>
              <option value="none">Pa përgjigje</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={nameLine} onChange={(e) => setNameLine(e.target.checked)} className="h-4 w-4" /> Rreshti për emrin
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={images} onChange={(e) => setImages(e.target.checked)} className="h-4 w-4" /> Fotot
          </label>
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.close()} title="Mbyll këtë faqe">
              <X className="h-4 w-4" aria-hidden /> Mbyll
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden /> Printo ose ruaj PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Sheet */}
      <article className="mx-auto my-6 max-w-[52rem] bg-white px-10 py-10 shadow-sm print:my-0 print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="border-b-2 border-black pb-4">
          <h1 className="text-3xl font-bold text-black">{draft.title}</h1>
          {draft.description && <p className="mt-1 text-[15px] text-neutral-700">{draft.description}</p>}
          <p className="mt-1 text-[13px] text-neutral-600">
            {draft.questions.length} pyetje
            {scored.length !== draft.questions.length && ` (${scored.length} me pikë)`}
          </p>
          {nameLine && (
            <div className="mt-5 grid grid-cols-[2fr_1fr_1fr] gap-6 text-[14px]">
              <span className="border-b border-black pb-1">Emri:</span>
              <span className="border-b border-black pb-1">Klasa:</span>
              <span className="border-b border-black pb-1">Data:</span>
            </div>
          )}
        </header>

        <ol className="mt-6 space-y-6">
          {draft.questions.map((q, n) => {
            const many = q.type === "multiple_choice" && q.correct.length > 1;
            return (
              <li key={q.key} className="break-inside-avoid">
                <p className="text-[16px] font-semibold leading-snug">
                  {n + 1}. <QuestionText text={q.text} />
                  <span className="ml-2 text-[12.5px] font-normal italic text-neutral-600">
                    {q.type === "poll"
                      ? "(sondazh: thuaj mendimin tënd)"
                      : many && q.selectAll
                        ? "(zgjidh të gjitha përgjigjet e sakta)"
                        : many
                          ? "(mund të ketë më shumë se një të saktë)"
                          : ""}
                    {q.points === 2 && " · pikë të dyfishta"}
                  </span>
                </p>
                {images && q.imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={q.imageUrl} alt="" referrerPolicy="no-referrer" className="mt-2 max-h-48 max-w-[60%] rounded border border-neutral-300 object-contain" />
                )}
                {q.type === "short_answer" && (
                  <p className="mt-6 max-w-xl border-b border-black text-[15px] font-bold" aria-label="Vendi për përgjigjen">
                    {key === "inline" ? q.options.join(" / ") : "\u00a0"}
                  </p>
                )}
                {q.type !== "short_answer" && (
                <ul className={cn("mt-2 grid gap-x-8 gap-y-1.5 pl-5", q.options.length > 2 && q.options.every((o) => o.length < 40) ? "grid-cols-2" : "grid-cols-1")}>
                  {q.options.map((o, i) => {
                    const right = key === "inline" && q.correct.includes(i);
                    return (
                      <li key={i} className="flex items-baseline gap-2 text-[15px]">
                        <span
                          className={cn(
                            "inline-flex h-4 w-4 shrink-0 translate-y-0.5 items-center justify-center border border-black text-[11px] font-bold",
                            many ? "rounded-sm" : "rounded-full",
                            right && "bg-black text-white",
                          )}
                          aria-hidden
                        >
                          {right ? "✓" : ""}
                        </span>
                        <span className={cn(right && "font-bold underline")}>
                          {LETTERS[i]}) {optionLabel(o)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
                )}
              </li>
            );
          })}
        </ol>

        {key === "page" && scored.length > 0 && (
          <section className="mt-10 border-t-2 border-dashed border-neutral-400 pt-6 print:mt-0 print:break-before-page print:border-0 print:pt-0">
            <h2 className="text-2xl font-bold text-black">Përgjigjet e sakta</h2>
            <p className="text-[13px] text-neutral-600">{draft.title}</p>
            <ol className="mt-4 grid grid-cols-2 gap-x-10 gap-y-1.5 text-[15px] sm:grid-cols-3">
              {draft.questions.map((q, n) =>
                q.type === "poll" ? null : (
                  <li key={q.key}>
                    <span className="font-semibold">{n + 1}.</span> {q.type === "short_answer" ? q.options.join(" / ") : q.correct.map((i) => `${LETTERS[i]}) ${optionLabel(q.options[i])}`).join(", ")}
                    {q.type !== "short_answer" && q.correct.length > 1 && <span className="text-[12px] text-neutral-600">{q.selectAll ? " (të gjitha)" : " (njëra)"}</span>}
                  </li>
                ),
              )}
            </ol>
            {draft.questions.some((q) => q.type !== "poll" && q.explanation.trim()) && (
              <>
                <h3 className="mt-6 text-lg font-bold text-black">Shpjegimet</h3>
                <ol className="mt-2 space-y-1 text-[14px] text-neutral-800">
                  {draft.questions.map((q, n) =>
                    q.type === "poll" || !q.explanation.trim() ? null : (
                      <li key={q.key} className="break-inside-avoid">
                        <span className="font-semibold">{n + 1}.</span> <QuestionText text={q.explanation.trim()} />
                      </li>
                    ),
                  )}
                </ol>
              </>
            )}
          </section>
        )}
      </article>
    </div>
  );
}
