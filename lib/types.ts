import type { Publication } from "./library";

/**
 * "poll" (Sondazh): players give their opinion; no correct answer and no points.
 * "short_answer": players type the answer; `options` are the accepted answers.
 * "ordering" (Renditje): players put the options in order; `options` are kept
 * in the right order and mixed when shown.
 */
export type QuestionType = "multiple_choice" | "true_false" | "poll" | "short_answer" | "ordering";

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const TRUE_FALSE_OPTIONS = ["E vërtetë", "E gabuar"] as const;

/** 0 = no points, 1 = standard, 2 = double points. */
export type QuestionPoints = 0 | 1 | 2;
export const QUESTION_TIME_LIMITS = [5, 10, 20, 30, 45, 60, 90, 120, 240] as const;

/** Row shapes as stored in Supabase. */
export interface QuizRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export interface QuestionRow {
  id: string;
  quiz_id: string;
  question_text: string;
  question_type: QuestionType;
  options: string[];
  /** First correct option (kept for older code); null for polls. */
  correct_answer: string | null;
  /** Every correct option. */
  correct_answers: string[];
  /** Players must pick every correct option (multiple choice with 2+ correct). */
  select_all: boolean;
  position: number;
  time_limit: number | null;
  points: QuestionPoints;
  image_url: string | null;
  /** Why the answer is right, shown after the reveal (migration 0011). */
  explanation?: string | null;
  created_at: string;
}

export interface QuizResultRow {
  id: string;
  quiz_id: string;
  user_id: string | null;
  score: number;
  total_questions: number;
  percentage: number;
  created_at: string;
}

/** Quiz with its question count, used by lists and the dashboard. */
export interface QuizSummary {
  id: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  question_count: number;
  /** Tags (empty until migration 0009 is run). */
  tags: string[];
  /** Share link token when sharing is on (migration 0009). */
  share_token: string | null;
  /** Its place in the public library, if it was ever published (migration 0013). */
  publication: Publication | null;
  /** The quiz this one was copied from, if any (migration 0013). */
  copied_from: string | null;
}

/**
 * The single internal quiz structure used by the editor, every importer
 * (JSON / CSV / Excel) and the save routine.
 *
 * `correct` holds indexes into `options` (one or more correct answers); they
 * are converted to option text (`correct_answers`) when saving.
 */
export interface QuestionDraft {
  key: string; // client-only stable key for React lists
  text: string;
  type: QuestionType;
  options: string[];
  /** Indexes of the correct options, sorted. Empty until one is marked. */
  correct: number[];
  /** With 2+ correct options: players must pick all of them (otherwise any one scores). */
  selectAll: boolean;
  /** Seconds; null uses the game's default time. */
  timeLimit: number | null;
  points: QuestionPoints;
  imageUrl: string;
  /** Why the answer is right, shown after the reveal. Empty for none. */
  explanation: string;
}

export interface QuizDraft {
  title: string;
  description: string;
  questions: QuestionDraft[];
}

/** Payload sent to the `save_quiz` database function. */
export interface QuestionPayload {
  question_text: string;
  question_type: QuestionType;
  options: string[];
  correct_answer: string | null;
  correct_answers: string[];
  select_all: boolean;
  time_limit: number | null;
  points: QuestionPoints;
  image_url: string | null;
  explanation: string | null;
}
