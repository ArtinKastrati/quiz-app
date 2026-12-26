/**
 * Versions A–D of a printed test: the same questions in another order. The
 * order depends only on the quiz's content, so printing again later gives the
 * same versions and the answer keys still fit.
 */
import type { QuestionDraft, QuizDraft } from "./types";

export const VERSION_LETTERS = ["A", "B", "C", "D"] as const;

/** Small seeded random generator (mulberry32). */
function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Indexes of `count` items in a mixed order that is never the original one. */
export function mixedOrder(count: number, seed: string): number[] {
  const random = seeded(seed);
  const start = Array.from({ length: count }, (_, i) => i);
  if (count < 2) return start;
  for (;;) {
    const order = shuffled(start, random);
    if (order.some((x, i) => x !== i)) return order;
  }
}

/** An ordering question as students see it: mixed, with `correct` as the right order. */
function mixOrdering(q: QuestionDraft, seed: string): QuestionDraft {
  if (q.type !== "ordering") return q;
  const order = mixedOrder(q.options.length, `${seed}|${q.text}|${q.options.join("|")}`);
  return { ...q, options: order.map((i) => q.options[i]), correct: q.options.map((_, i) => order.indexOf(i)) };
}

/** "Të gjitha më sipër", "Asnjëra", "A dhe B": these only make sense where they are. */
const FIXED_OPTION = /^\s*(të gjitha|te gjitha|asnj[ëe]|all of|none of|both|të dyja|te dyja|[a-f]\s*(dhe|and|,|&)\s*[a-f]\b)/i;

function shuffleOptions(q: QuestionDraft, random: () => number): QuestionDraft {
  if (q.type !== "multiple_choice" || q.options.some((o) => FIXED_OPTION.test(o))) return q;
  const order = shuffled(q.options.map((_, i) => i), random);
  return { ...q, options: order.map((i) => q.options[i]), correct: q.correct.map((i) => order.indexOf(i)).sort((a, b) => a - b) };
}

/** Version 0 (A) is the quiz as written; only ordering questions are mixed. */
export function makeVersion(draft: QuizDraft, version: number): QuizDraft {
  if (version === 0) return { ...draft, questions: draft.questions.map((q) => mixOrdering(q, "0")) };
  const random = seeded(`${version}|${draft.questions.map((q) => `${q.text}|${q.options.join("|")}`).join("\n")}`);
  return { ...draft, questions: shuffled(draft.questions, random).map((q) => (q.type === "ordering" ? mixOrdering(q, String(version)) : shuffleOptions(q, random))) };
}
