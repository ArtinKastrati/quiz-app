import {
  MAX_OPTIONS,
  MIN_OPTIONS,
  TRUE_FALSE_OPTIONS,
  type QuestionDraft,
  type QuestionPayload,
  type QuestionRow,
  type QuestionType,
  type QuizDraft,
} from "./types";

let keyCounter = 0;
export function newKey() {
  keyCounter += 1;
  return `q_${Date.now().toString(36)}_${keyCounter}`;
}

export function emptyQuestion(type: QuestionType = "multiple_choice"): QuestionDraft {
  return {
    key: newKey(),
    text: "",
    type,
    options: type === "true_false" ? [...TRUE_FALSE_OPTIONS] : ["", "", "", ""],
    correctIndex: null,
    timeLimit: null,
    points: 1,
    imageUrl: "",
  };
}

export function emptyQuiz(): QuizDraft {
  return { title: "", description: "", questions: [emptyQuestion()] };
}

export function rowsToDraft(
  quiz: { title: string; description: string | null },
  questions: QuestionRow[],
): QuizDraft {
  return {
    title: quiz.title,
    description: quiz.description ?? "",
    questions: [...questions]
      .sort((a, b) => a.position - b.position)
      .map((q) => {
        const options = Array.isArray(q.options) ? q.options.map(String) : [];
        const idx = options.indexOf(q.correct_answer);
        return {
          key: newKey(),
          text: q.question_text,
          type: q.question_type,
          options,
          correctIndex: idx >= 0 ? idx : null,
          timeLimit: q.time_limit ?? null,
          points: q.points ?? 1,
          imageUrl: q.image_url ?? "",
        };
      }),
  };
}

/** Switch a question between multiple choice and true/false. */
export function changeQuestionType(q: QuestionDraft, type: QuestionType): QuestionDraft {
  if (q.type === type) return q;
  if (type === "true_false") {
    // Keep the answer if the old correct option was literally true/false.
    const old = q.correctIndex !== null ? q.options[q.correctIndex]?.trim().toLowerCase() : "";
    const correctIndex = old === "true" ? 0 : old === "false" ? 1 : null;
    return { ...q, type, options: [...TRUE_FALSE_OPTIONS], correctIndex };
  }
  return { ...q, type, options: [...q.options, "", ""].slice(0, 4), correctIndex: q.correctIndex };
}

export interface ValidationResult {
  /** Errors not tied to a specific question (title, empty quiz, ...). */
  quizErrors: string[];
  /** Errors keyed by question index. */
  questionErrors: Record<number, string[]>;
  valid: boolean;
}

export function validateDraft(draft: QuizDraft): ValidationResult {
  const quizErrors: string[] = [];
  const questionErrors: Record<number, string[]> = {};

  if (!draft.title.trim()) quizErrors.push("Quiz title is required.");
  else if (draft.title.trim().length > 200) quizErrors.push("Quiz title must be 200 characters or fewer.");
  if (draft.description.length > 2000) quizErrors.push("Description must be 2000 characters or fewer.");
  if (draft.questions.length === 0) quizErrors.push("Add at least one question.");

  draft.questions.forEach((q, i) => {
    const errs: string[] = [];
    if (!q.text.trim()) errs.push("Question text is required.");
    else if (q.text.trim().length > 1000) errs.push("Question text must be 1000 characters or fewer.");

    if (q.type === "true_false") {
      if (q.options.length !== 2) errs.push("True/false questions must have exactly two options.");
    } else {
      if (q.options.length < MIN_OPTIONS || q.options.length > MAX_OPTIONS) {
        errs.push(`Multiple-choice questions need ${MIN_OPTIONS}–${MAX_OPTIONS} options.`);
      }
      if (q.options.some((o) => !o.trim())) errs.push("Answer options cannot be empty.");
      const normalized = q.options.map((o) => o.trim().toLowerCase()).filter(Boolean);
      if (new Set(normalized).size !== normalized.length) errs.push("Answer options must be unique.");
    }

    const image = q.imageUrl.trim();
    if (image && !isImageUrl(image)) errs.push("Image link must start with http:// or https://.");
    if (q.timeLimit !== null && (q.timeLimit < 5 || q.timeLimit > 240)) errs.push("Time limit must be 5–240 seconds.");

    if (q.correctIndex === null || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      errs.push("Mark the correct answer.");
    }

    if (errs.length) questionErrors[i] = errs;
  });

  return {
    quizErrors,
    questionErrors,
    valid: quizErrors.length === 0 && Object.keys(questionErrors).length === 0,
  };
}

export function draftToPayload(draft: QuizDraft): QuestionPayload[] {
  return draft.questions.map((q) => {
    const options = q.options.map((o) => o.trim());
    return {
      question_text: q.text.trim(),
      question_type: q.type,
      options,
      correct_answer: options[q.correctIndex ?? 0],
      time_limit: q.timeLimit,
      points: q.points,
      image_url: q.imageUrl.trim() || null,
    };
  });
}

export function isImageUrl(value: string) {
  return /^https?:\/\/\S+$/i.test(value) && value.length <= 2000;
}

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
