"use client";

import { useMemo, useState } from "react";
import { Printer, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { optionLabel } from "@/lib/answers";
import { cn } from "@/lib/cn";
import type { QuizDraft } from "@/lib/types";
import { makeVersion, VERSION_LETTERS } from "@/lib/versions";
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
  const [count, setCount] = useState(1);
  const versions = useMemo(() => VERSION_LETTERS.slice(0, count).map((letter, i) => ({ letter, draft: makeVersion(draft, i) })), [draft, count]);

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
          <label className="flex items-center gap-2" title="Të njëjtat pyetje në renditje tjetër, që nxënësit pranë njëri-tjetrit të mos kopjojnë">
            Versionet:
            <select value={count} onChange={(e) => setCount(Number(e.target.value))} className="h-9 rounded-lg border border-neutral-300 bg-white px-2">
              <option value={1}>Një</option>
              <option value={2}>A dhe B</option>
              <option value={3}>A, B dhe C</option>
              <option value={4}>A, B, C dhe D</option>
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

      {versions.map(({ letter, draft: version }, i) => (
        <article key={letter} className={cn(PAGE, i > 0 && "print:break-before-page")}>
          <Sheet draft={version} letter={count > 1 ? letter : null} inlineKey={key === "inline"} nameLine={nameLine} images={images} />
          {/* A single version keeps its answers on the same sheet of paper on screen. */}
          {count === 1 && key === "page" && <AnswerKey draft={version} letter={null} />}
        </article>
      ))}
      {count > 1 && key === "page" && (
        <article className={cn(PAGE, "print:break-before-page")}>
          {versions.map(({ letter, draft: version }, i) => (
            <AnswerKey key={letter} draft={version} letter={letter} first={i === 0} />
          ))}
        </article>
      )}
    </div>
  );
}

const PAGE =
  "mx-auto my-6 max-w-[52rem] bg-white px-10 py-10 shadow-sm print:my-0 print:max-w-none print:px-0 print:py-0 print:shadow-none";

function Sheet({
  draft,
  letter,
  inlineKey,
  nameLine,
  images,
}: {
  draft: QuizDraft;
  letter: string | null;
  inlineKey: boolean;
  nameLine: boolean;
  images: boolean;
}) {
  const scored = draft.questions.filter((q) => q.type !== "poll");
  return (
    <>
        <header className="border-b-2 border-black pb-4">
          <div className="flex items-start justify-between gap-6">
            <h1 className="text-3xl font-bold text-black">{draft.title}</h1>
            {letter && (
              <span className="shrink-0 border-2 border-black px-3 py-1 text-xl font-bold" aria-label={`Versioni ${letter}`}>
                {letter}
              </span>
            )}
          </div>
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
            const ordering = q.type === "ordering";
            const many = q.type === "multiple_choice" && q.correct.length > 1;
            return (
              <li key={q.key} className="break-inside-avoid">
                <p className="text-[16px] font-semibold leading-snug">
                  {n + 1}. <QuestionText text={q.text} />
                  <span className="ml-2 text-[12.5px] font-normal italic text-neutral-600">
                    {q.type === "poll"
                      ? "(sondazh: thuaj mendimin tënd)"
                      : ordering
                        ? "(shkruaj numrat 1, 2, 3… sipas radhës së duhur)"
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
                    {inlineKey ? q.options.join(" / ") : "\u00a0"}
                  </p>
                )}
                {q.type !== "short_answer" && (
                <ul className={cn("mt-2 grid gap-x-8 gap-y-1.5 pl-5", !ordering && q.options.length > 2 && q.options.every((o) => o.length < 40) ? "grid-cols-2" : "grid-cols-1")}>
                  {q.options.map((o, i) => {
                    const right = inlineKey && !ordering && q.correct.includes(i);
                    if (ordering)
                      return (
                        <li key={i} className="flex items-center gap-2.5 text-[15px]">
                          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center border border-black font-bold">{inlineKey ? q.correct.indexOf(i) + 1 : ""}</span>
                          <span className="whitespace-pre-wrap">{o}</span>
                        </li>
                      );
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
    </>
  );
}

function AnswerKey({ draft, letter, first = true }: { draft: QuizDraft; letter: string | null; first?: boolean }) {
  if (!draft.questions.some((q) => q.type !== "poll")) return null;
  return (
          <section
      className={cn(
        letter
          ? cn("break-inside-avoid", !first && "mt-10 border-t-2 border-dashed border-neutral-400 pt-6")
          : "mt-10 border-t-2 border-dashed border-neutral-400 pt-6 print:mt-0 print:break-before-page print:border-0 print:pt-0",
      )}
    >
            <h2 className="text-2xl font-bold text-black">Përgjigjet e sakta{letter && `: versioni ${letter}`}</h2>
            <p className="text-[13px] text-neutral-600">{draft.title}</p>
            <ol className="mt-4 grid grid-cols-2 gap-x-10 gap-y-1.5 text-[15px] sm:grid-cols-3">
              {draft.questions.map((q, n) =>
                q.type === "poll" ? null : (
                  <li key={q.key}>
                    <span className="font-semibold">{n + 1}.</span> {q.type === "short_answer" ? q.options.join(" / ") : q.type === "ordering" ? q.options.map((_, i) => q.correct.indexOf(i) + 1).join(", ") : q.correct.map((i) => `${LETTERS[i]}) ${optionLabel(q.options[i])}`).join(", ")}
                    {q.type === "ordering" && <span className="text-[12px] text-neutral-600"> (numrat nga lart poshtë)</span>}
                    {q.type !== "short_answer" && q.type !== "ordering" && q.correct.length > 1 && <span className="text-[12px] text-neutral-600">{q.selectAll ? " (të gjitha)" : " (njëra)"}</span>}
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
  );
}
