import type { QuestionRow } from "./types";

export interface AttemptItem {
  question: string;
  options: string[];
  selected: string | null;
  correct: string;
  isCorrect: boolean;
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
  image_url?: string | null;
};

/** Score a finished quiz. `answers[i]` is the selected option index or null. */
export function scoreAttempt(quizId: string, questions: PlayableQuestion[], answers: (number | null)[]): Attempt {
  const items = questions.map((q, i): AttemptItem => {
    const selectedIdx = answers[i];
    const selected = selectedIdx === null || selectedIdx === undefined ? null : (q.options[selectedIdx] ?? null);
    return {
      question: q.question_text,
      options: q.options,
      selected,
      correct: q.correct_answer,
      isCorrect: selected !== null && selected === q.correct_answer,
    };
  });
  const score = items.filter((i) => i.isCorrect).length;
  const total = items.length;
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
    return parsed.quizId === quizId && Array.isArray(parsed.items) ? parsed : null;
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
