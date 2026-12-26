import type { QuestionRow } from "./types";
import { matchesWritten } from "./written";

export interface AttemptItem {
  question: string;
  options: string[];
  /** Options the player picked (empty when unanswered). */
  selected: string[];
  /** Every correct option. */
  correct: string[];
  /** The player had to pick every correct option. */
  selectAll?: boolean;
  /** A poll: not scored. */
  poll?: boolean;
  /** The player typed the answer; `selected` holds what they wrote. */
  written?: boolean;
  /** `selected` is the order the player chose and `correct` the right one. */
  ordering?: boolean;
  isCorrect: boolean;
  /** Why the answer is right. */
  explanation?: string | null;
}

export interface Attempt {
  quizId: string;
  completedAt: string;
  score: number;
  total: number;
  percentage: number;
  items: AttemptItem[];
  /** Whether the result row was stored in Supabase. */
  saved: boolean;
}

export type PlayableQuestion = Pick<QuestionRow, "id" | "question_text" | "question_type" | "options" | "correct_answer"> & {
  correct_answers?: string[] | null;
  select_all?: boolean | null;
  image_url?: string | null;
  explanation?: string | null;
};

/** Every correct option of a question. */
export function correctAnswers(q: Pick<PlayableQuestion, "correct_answer" | "correct_answers">): string[] {
  if (q.correct_answers?.length) return q.correct_answers;
  return q.correct_answer != null ? [q.correct_answer] : [];
}

/** True when the player must pick every correct option. */
export function isSelectAll(q: Pick<PlayableQuestion, "correct_answer" | "correct_answers" | "select_all">) {
  return Boolean(q.select_all) && correctAnswers(q).length > 1;
}

/** Score a finished quiz. `answers[i]` holds the picked option indexes, `texts[i]` a typed answer. */
export function scoreAttempt(quizId: string, questions: PlayableQuestion[], answers: number[][], texts: string[] = []): Attempt {
  const items = questions.map((q, i): AttemptItem => {
    if (q.question_type === "short_answer") {
      const text = (texts[i] ?? "").trim();
      return {
        question: q.question_text,
        options: q.options,
        selected: text ? [text] : [],
        correct: q.options,
        written: true,
        isCorrect: matchesWritten(text, q.options),
        explanation: q.explanation ?? null,
      };
    }
    const selected = (answers[i] ?? []).map((idx) => q.options[idx]).filter((o): o is string => o !== undefined);
    if (q.question_type === "ordering") {
      const correct = correctAnswers(q);
      return {
        question: q.question_text,
        options: q.options,
        selected,
        correct,
        ordering: true,
        isCorrect: selected.length === correct.length && correct.every((c, n) => c === selected[n]),
        explanation: q.explanation ?? null,
      };
    }
    const poll = q.question_type === "poll";
    const correct = poll ? [] : correctAnswers(q);
    const selectAll = isSelectAll(q);
    const isCorrect =
      !poll &&
      (selectAll
        ? selected.length === correct.length && correct.every((c) => selected.includes(c))
        : selected.length === 1 && correct.includes(selected[0]));
    return { question: q.question_text, options: q.options, selected, correct, selectAll, poll, isCorrect, explanation: poll ? null : (q.explanation ?? null) };
  });
  // Polls are not scored.
  const score = items.filter((i) => i.isCorrect).length;
  const total = items.filter((i) => !i.poll).length;
  return {
    quizId,
    completedAt: new Date().toISOString(),
    score,
    total,
    percentage: total ? Math.round((score / total) * 10000) / 100 : 0,
    items,
    saved: false,
  };
}

const key = (quizId: string) => `quiz-attempt:${quizId}`;

export function storeAttempt(attempt: Attempt) {
  try {
    sessionStorage.setItem(key(attempt.quizId), JSON.stringify(attempt));
  } catch {
    // Storage full or disabled: the results page falls back to saved history.
  }
}

export function loadAttempt(quizId: string): Attempt | null {
  try {
    const raw = sessionStorage.getItem(key(quizId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Attempt;
    if (parsed.quizId !== quizId || !Array.isArray(parsed.items)) return null;
    // Attempts stored before several correct answers existed held plain strings.
    const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : []);
    parsed.items = parsed.items.map((item) => ({ ...item, selected: list(item.selected), correct: list(item.correct) }));
    return parsed;
  } catch {
    return null;
  }
}

export function gradeLabel(percentage: number) {
  if (percentage >= 90) return "Shkëlqyeshëm!";
  if (percentage >= 75) return "Të lumtë!";
  if (percentage >= 50) return "Përpjekje e mirë";
  return "Vazhdo të ushtrohesh";
}
