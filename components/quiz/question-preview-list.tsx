import { Check } from "lucide-react";
import { Explanation } from "@/components/quiz/explanation";
import { QuestionText } from "@/components/quiz/question-text";
import { Card } from "@/components/ui/card";
import { optionLabel } from "@/lib/answers";
import type { QuestionDraft } from "@/lib/types";

/** Another teacher's questions with their answers, read only. */
export function QuestionPreviewList({ questions }: { questions: QuestionDraft[] }) {
  return (
    <ol className="space-y-3">
      {questions.map((q, i) => (
        <li key={q.key}>
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg font-semibold">
                {i + 1}. <QuestionText text={q.text} />
              </p>
              <p className="text-[13px] font-bold text-muted">
                {q.type === "true_false" ? "E vërtetë / E gabuar" : q.type === "poll" ? "Sondazh" : q.type === "short_answer" ? "Përgjigje me shkrim" : q.type === "ordering" ? "Renditje (radha e saktë)" : q.correct.length > 1 ? (q.selectAll ? "Duhen të gjitha" : "Disa të sakta") : "Zgjedhje e shumëfishtë"}
                {q.points === 2 && " · pikë të dyfishta"}
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {q.options.map((o, oi) => (
                  <li
                    key={oi}
                    className={
                      q.correct.includes(oi)
                        ? "inline-flex items-center gap-1 rounded-lg bg-lime-100 px-2 py-0.5 text-[13.5px] font-bold text-lime-900 dark:bg-lime-950 dark:text-lime-200"
                        : "rounded-lg bg-surface-2 px-2 py-0.5 text-[13.5px] text-muted"
                    }
                  >
                    {q.correct.includes(oi) && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="E saktë" />}
                    {q.type === "ordering" && `${oi + 1}. `}
                    {optionLabel(o)}
                  </li>
                ))}
              </ul>
              <Explanation text={q.explanation} className="mt-2" />
            </div>
            {q.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={q.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-28 w-full rounded-xl bg-surface-2 object-contain sm:w-40" />
            )}
          </Card>
        </li>
      ))}
    </ol>
  );
}
