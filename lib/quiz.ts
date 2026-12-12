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
        let options = Array.isArray(q.options) ? q.options.map(String) : [];
        let idx = options.indexOf(q.correct_answer);
        // True/false questions are always shown with the Albanian labels.
        if (q.question_type === "true_false" && options.length === 2) {
          options = [...TRUE_FALSE_OPTIONS];
          if (idx < 0) idx = /^(true|e vërtetë)$/i.test(q.correct_answer) ? 0 : /^(false|e gabuar)$/i.test(q.correct_answer) ? 1 : -1;
        }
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
    const correctIndex = ["true", "e vërtetë", "po"].includes(old) ? 0 : ["false", "e gabuar", "jo"].includes(old) ? 1 : null;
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

  if (!draft.title.trim()) quizErrors.push("Shkruaj titullin e kuizit.");
  else if (draft.title.trim().length > 200) quizErrors.push("Titulli duhet të ketë deri në 200 shkronja.");
  if (draft.description.length > 2000) quizErrors.push("Përshkrimi duhet të ketë deri në 2000 shkronja.");
  if (draft.questions.length === 0) quizErrors.push("Shto të paktën një pyetje.");

  draft.questions.forEach((q, i) => {
    const errs: string[] = [];
    if (!q.text.trim()) errs.push("Shkruaj pyetjen.");
    else if (q.text.trim().length > 1000) errs.push("Pyetja duhet të ketë deri në 1000 shkronja.");

    if (q.type === "true_false") {
      if (q.options.length !== 2) errs.push("Pyetjet e vërtetë/e gabuar kanë saktësisht dy përgjigje.");
    } else {
      if (q.options.length < MIN_OPTIONS || q.options.length > MAX_OPTIONS) {
        errs.push(`Duhen ${MIN_OPTIONS}–${MAX_OPTIONS} përgjigje.`);
      }
      if (q.options.some((o) => !o.trim())) errs.push("Plotëso të gjitha përgjigjet.");
      const normalized = q.options.map((o) => o.trim().toLowerCase()).filter(Boolean);
      if (new Set(normalized).size !== normalized.length) errs.push("Përgjigjet duhet të jenë të ndryshme.");
    }

    const image = q.imageUrl.trim();
    if (image && !isImageUrl(image)) errs.push("Lidhja e fotos duhet të fillojë me http:// ose https://.");
    if (q.timeLimit !== null && (q.timeLimit < 5 || q.timeLimit > 240)) errs.push("Koha duhet të jetë 5–240 sekonda.");

    if (q.correctIndex === null || q.correctIndex < 0 || q.correctIndex >= q.options.length) {
      errs.push("Shëno përgjigjen e saktë.");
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

const MONTHS = ["jan", "shk", "mar", "pri", "maj", "qer", "korr", "gush", "sht", "tet", "nën", "dhj"];

/** "12 dhj 2026" (Albanian, independent of the runtime's locale data). */
export function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "12 dhj 2026, 14:05". */
export function formatDateTime(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${formatDate(iso)}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
