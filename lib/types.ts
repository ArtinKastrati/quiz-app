export type QuestionType = "multiple_choice" | "true_false";

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;
export const TRUE_FALSE_OPTIONS = ["True", "False"] as const;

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
  correct_answer: string;
  position: number;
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
}

/**
 * The single internal quiz structure used by the editor, every importer
 * (JSON / CSV / Excel) and the save routine.
 *
 * `correctIndex` points into `options`; it is converted to the option text
 * (`correct_answer`) when saving.
 */
export interface QuestionDraft {
  key: string; // client-only stable key for React lists
  text: string;
  type: QuestionType;
  options: string[];
  correctIndex: number | null;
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
  correct_answer: string;
}
