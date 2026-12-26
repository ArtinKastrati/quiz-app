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
import { answerKey, MAX_WRITTEN, uniqueAnswers } from "./written";

let keyCounter = 0;
export function newKey() {
  keyCounter += 1;
  return `q_${Date.now().toString(36)}_${keyCounter}`;
}

/** Longest explanation a question can have (also checked in the database). */
export const MAX_EXPLANATION = 500;

export function emptyQuestion(type: QuestionType = "multiple_choice"): QuestionDraft {
  return {
    key: newKey(),
    text: "",
    type,
    options: type === "true_false" ? [...TRUE_FALSE_OPTIONS] : type === "short_answer" ? [""] : ["", "", "", ""],
    correct: [],
    selectAll: false,
    timeLimit: null,
    points: type === "poll" ? 0 : 1,
    imageUrl: "",
    explanation: "",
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
        const answers =
          q.question_type === "poll" || q.question_type === "ordering" ? [] : Array.isArray(q.correct_answers) && q.correct_answers.length ? q.correct_answers : [q.correct_answer ?? ""];
        let correct = options.map((o, i) => (answers.includes(o) ? i : -1)).filter((i) => i >= 0);
        // True/false questions are always shown with the Albanian labels.
        if (q.question_type === "true_false" && options.length === 2) {
          options = [...TRUE_FALSE_OPTIONS];
          if (!correct.length) {
            const answer = q.correct_answer ?? "";
            const idx = /^(true|e vërtetë)$/i.test(answer) ? 0 : /^(false|e gabuar)$/i.test(answer) ? 1 : -1;
            correct = idx >= 0 ? [idx] : [];
          }
          correct = correct.slice(0, 1);
        }
        return {
          key: newKey(),
          text: q.question_text,
          type: q.question_type,
          options,
          correct,
          selectAll: Boolean(q.select_all) && correct.length > 1,
          timeLimit: q.time_limit ?? null,
          points: q.question_type === "poll" ? 0 : (q.points ?? 1),
          imageUrl: q.image_url ?? "",
          explanation: q.explanation ?? "",
        };
      }),
  };
}

/** Switch a question to another type, keeping what still makes sense. */
export function changeQuestionType(q: QuestionDraft, type: QuestionType): QuestionDraft {
  if (q.type === type) return q;
  // Polls give no points; coming back from a poll restores normal points.
  const points = type === "poll" ? 0 : q.type === "poll" ? 1 : q.points;
  const fromTrueFalse = q.type === "true_false";
  if (type === "short_answer") {
    // The right options become the accepted answers.
    const accepted = fromTrueFalse ? [] : q.correct.map((i) => q.options[i]).filter((o) => o?.trim());
    return { ...q, type, options: accepted.length ? accepted : [""], correct: [], selectAll: false, points };
  }
  if (q.type === "short_answer") {
    // And back: the accepted answers are the right options, next to empty ones.
    const accepted = q.options.filter((o) => o.trim());
    const options = [...accepted, "", "", "", ""].slice(0, Math.max(4, accepted.length));
    q = { ...q, type: "multiple_choice", options, correct: accepted.map((_, i) => i) };
    if (type === "multiple_choice") return { ...q, points };
  }
  if (type === "poll" || type === "ordering") {
    const options = fromTrueFalse ? ["", "", "", ""] : q.options;
    return { ...q, type, options, correct: [], selectAll: false, points };
  }
  if (type === "true_false") {
    // Keep the answer if the old correct option was literally true/false.
    const old = q.correct.length === 1 ? q.options[q.correct[0]]?.trim().toLowerCase() : "";
    const idx = ["true", "e vërtetë", "po"].includes(old) ? 0 : ["false", "e gabuar", "jo"].includes(old) ? 1 : -1;
    return { ...q, type, options: [...TRUE_FALSE_OPTIONS], correct: idx >= 0 ? [idx] : [], selectAll: false, points };
  }
  const options = fromTrueFalse ? [...q.options, "", ""].slice(0, 4) : q.options;
  return { ...q, type, options, correct: q.correct.filter((i) => i < options.length), points };
}

/**
 * Mark or unmark an option as correct. True/false questions have exactly one
 * correct answer; multiple choice questions can have several.
 */
export function toggleCorrect(q: QuestionDraft, index: number): QuestionDraft {
  if (q.type === "poll" || q.type === "short_answer" || q.type === "ordering") return q;
  if (q.type === "true_false") return { ...q, correct: [index] };
  const correct = q.correct.includes(index) ? q.correct.filter((i) => i !== index) : [...q.correct, index].sort((a, b) => a - b);
  return { ...q, correct, selectAll: correct.length > 1 && q.selectAll };
}

/** Remove an option and keep the correct answers pointing at the same options. */
export function removeOption(q: QuestionDraft, index: number): QuestionDraft {
  const correct = q.correct.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i));
  return { ...q, options: q.options.filter((_, i) => i !== index), correct, selectAll: correct.length > 1 && q.selectAll };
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
    } else if (q.type === "short_answer") {
      if (!q.options.some((o) => o.trim())) errs.push("Shkruaj të paktën një përgjigje që pranohet.");
      if (q.options.some((o) => o.trim().length > MAX_WRITTEN)) errs.push(`Përgjigjja mund të ketë deri në ${MAX_WRITTEN} shkronja.`);
      if (q.options.some((o) => o.trim() && !answerKey(o))) errs.push("Përgjigjja duhet të ketë të paktën një shenjë.");
    } else {
      if (q.options.length < MIN_OPTIONS || q.options.length > MAX_OPTIONS) {
        errs.push(`Duhen ${MIN_OPTIONS}–${MAX_OPTIONS} përgjigje.`);
      }
      if (q.options.some((o) => !o.trim())) errs.push("Plotëso të gjitha përgjigjet.");
      // The steps of an ordering question may differ only in their indentation (code).
      const normalized = q.options.filter((o) => o.trim()).map((o) => (q.type === "ordering" ? o.trimEnd() : o.trim().toLowerCase()));
      if (new Set(normalized).size !== normalized.length) errs.push("Përgjigjet duhet të jenë të ndryshme.");
    }

    const image = q.imageUrl.trim();
    if (image && !isImageUrl(image)) errs.push("Lidhja e fotos duhet të fillojë me http:// ose https://.");
    if (q.timeLimit !== null && (q.timeLimit < 5 || q.timeLimit > 240)) errs.push("Koha duhet të jetë 5–240 sekonda.");
    if (q.explanation.trim().length > MAX_EXPLANATION) errs.push(`Shpjegimi mund të ketë deri në ${MAX_EXPLANATION} shkronja.`);

    if (q.type === "poll" || q.type === "short_answer" || q.type === "ordering") {
      // A poll has no correct answer; every answer of a written question is;
      // an ordering question is written in the right order.
    } else if (q.correct.length === 0 || q.correct.some((i) => i < 0 || i >= q.options.length)) {
      errs.push("Shëno përgjigjen e saktë.");
    } else if (q.type === "true_false" && q.correct.length > 1) {
      errs.push("Pyetjet e vërtetë/e gabuar kanë vetëm një përgjigje të saktë.");
    } else if (q.correct.length === q.options.length && q.options.length > 1) {
      errs.push("Të paktën një përgjigje duhet të jetë e gabuar.");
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
    const written = q.type === "short_answer";
    const options = written ? uniqueAnswers(q.options) : q.options.map((o) => (q.type === "ordering" ? o.trimEnd() : o.trim()));
    const poll = q.type === "poll";
    const correct = poll ? [] : written || q.type === "ordering" ? options : [...new Set(q.correct)].sort((a, b) => a - b).map((i) => options[i]);
    return {
      question_text: q.text.trim(),
      question_type: q.type,
      options,
      correct_answer: correct[0] ?? null,
      correct_answers: correct,
      select_all: q.type === "multiple_choice" && correct.length > 1 && q.selectAll,
      time_limit: q.timeLimit,
      points: poll ? 0 : q.points,
      image_url: q.imageUrl.trim() || null,
      explanation: q.explanation.trim() || null,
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
