import { newKey } from "../quiz";
import { MAX_OPTIONS, TRUE_FALSE_OPTIONS, type QuestionDraft, type QuestionPoints, type QuestionType } from "../types";

export const MAX_IMPORT_QUESTIONS = 500;

/** A question as read from any file format, before normalisation. */
export interface RawQuestion {
  /** Human label used in messages, e.g. "Question 3" or "Row 4". */
  label: string;
  text: unknown;
  type: unknown;
  options: unknown[];
  /** Correct answer as text, letter (A–F), 1-based number, or boolean. */
  correct: unknown;
  /** Optional 0-based index of the correct option (JSON only). */
  correctIndex?: unknown;
  /** Optional seconds for this question. */
  timeLimit?: unknown;
  /** Optional points: 0 / 1 / 2, or words like "double", "none". */
  points?: unknown;
  /** Optional image link. */
  image?: unknown;
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

const TYPE_ALIASES: Record<string, QuestionType> = {
  multiplechoice: "multiple_choice",
  multiple: "multiple_choice",
  mc: "multiple_choice",
  mcq: "multiple_choice",
  choice: "multiple_choice",
  single: "multiple_choice",
  truefalse: "true_false",
  tf: "true_false",
  boolean: "true_false",
  bool: "true_false",
  yesno: "true_false",
};

const TRUE_WORDS = new Set(["true", "t", "yes", "y"]);
const FALSE_WORDS = new Set(["false", "f", "no", "n"]);

export function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "True" : "False";
  return String(value).trim();
}

function normalizeType(raw: unknown, options: string[]): { type: QuestionType; unknown?: string } {
  const value = cellToString(raw);
  if (value) {
    const key = value.toLowerCase().replace(/[^a-z]/g, "");
    if (TYPE_ALIASES[key]) return { type: TYPE_ALIASES[key] };
    // Fall through to inference but report the unknown value.
    const inferred = inferType(options);
    return { type: inferred, unknown: value };
  }
  return { type: inferType(options) };
}

function inferType(options: string[]): QuestionType {
  if (options.length === 0) return "true_false";
  if (options.length === 2) {
    const lower = options.map((o) => o.toLowerCase());
    if (lower.includes("true") && lower.includes("false")) return "true_false";
  }
  return "multiple_choice";
}

function resolveCorrectIndex(raw: unknown, options: string[], type: QuestionType): number | null {
  if (raw === null || raw === undefined) return null;

  if (type === "true_false") {
    if (typeof raw === "boolean") return raw ? 0 : 1;
    const v = cellToString(raw).toLowerCase();
    if (TRUE_WORDS.has(v) || v === "1") return 0;
    if (FALSE_WORDS.has(v) || v === "0") return 1;
    // "A"/"B" letters
    if (v === "a") return 0;
    if (v === "b") return 1;
    return null;
  }

  const value = cellToString(raw);
  if (!value) return null;

  // 1. Exact option text (case-insensitive).
  const byText = options.findIndex((o) => o.toLowerCase() === value.toLowerCase());
  if (byText >= 0) return byText;

  // 2. Letter A–F.
  if (/^[a-f]$/i.test(value)) {
    const idx = value.toUpperCase().charCodeAt(0) - 65;
    return idx < options.length ? idx : null;
  }

  // 3. 1-based number.
  if (/^\d+$/.test(value)) {
    const idx = Number(value) - 1;
    return idx >= 0 && idx < options.length ? idx : null;
  }

  return null;
}

function normalizeTimeLimit(raw: unknown, label: string, warnings: string[]): number | null {
  const value = cellToString(raw).replace(/\s*(s|sec|secs|seconds)$/i, "");
  if (!value) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) {
    warnings.push(`${label}: time limit "${cellToString(raw)}" is not a number; the game default is used.`);
    return null;
  }
  const clamped = Math.min(240, Math.max(5, Math.round(n)));
  if (clamped !== n) warnings.push(`${label}: time limit set to ${clamped} seconds (allowed 5–240).`);
  return clamped;
}

function normalizePoints(raw: unknown, label: string, warnings: string[]): QuestionPoints {
  const value = cellToString(raw).toLowerCase();
  if (!value) return 1;
  if (["0", "none", "no", "nopoints", "no points", "off"].includes(value)) return 0;
  if (["1", "standard", "normal", "single", "x1", "1x"].includes(value)) return 1;
  if (["2", "double", "x2", "2x"].includes(value)) return 2;
  warnings.push(`${label}: unknown points value "${cellToString(raw)}"; standard points are used.`);
  return 1;
}

function normalizeImage(raw: unknown, label: string, warnings: string[]): string {
  const value = cellToString(raw);
  if (!value) return "";
  if (!/^https?:\/\/\S+$/i.test(value)) {
    warnings.push(`${label}: image "${value.slice(0, 40)}" is not a web link (http/https) and was skipped.`);
    return "";
  }
  return value;
}

/**
 * Turn raw questions from any importer into the internal QuestionDraft
 * structure. Problems that the user can fix in the editor are returned as
 * warnings; the question is still imported so it shows up in the preview.
 */
export function normalizeQuestions(raw: RawQuestion[]): { questions: QuestionDraft[]; warnings: string[] } {
  if (raw.length === 0) {
    throw new ImportError("No questions were found in the file.");
  }
  if (raw.length > MAX_IMPORT_QUESTIONS) {
    throw new ImportError(`The file contains ${raw.length} questions. The maximum per import is ${MAX_IMPORT_QUESTIONS}.`);
  }

  const warnings: string[] = [];
  const questions = raw.map((r): QuestionDraft => {
    const text = cellToString(r.text);
    let options = r.options.map(cellToString).filter((o) => o !== "");
    const { type, unknown } = normalizeType(r.type, options);

    if (unknown) {
      warnings.push(`${r.label}: unknown question type "${unknown}", treated as ${type === "true_false" ? "true/false" : "multiple choice"}.`);
    }
    if (!text) warnings.push(`${r.label}: question text is empty.`);

    let correctIndex: number | null = null;

    if (type === "true_false") {
      const rawCorrect =
        r.correct !== undefined && r.correct !== null && cellToString(r.correct) !== ""
          ? r.correct
          : typeof r.correctIndex === "number"
            ? options[r.correctIndex]
            : undefined;
      correctIndex = resolveCorrectIndex(rawCorrect, options, type);
      options = [...TRUE_FALSE_OPTIONS];
    } else {
      if (options.length > MAX_OPTIONS) {
        warnings.push(`${r.label}: has ${options.length} options; only the first ${MAX_OPTIONS} were kept.`);
        options = options.slice(0, MAX_OPTIONS);
      }
      if (options.length < 2) {
        warnings.push(`${r.label}: multiple-choice questions need at least 2 options.`);
        while (options.length < 2) options.push("");
      }
      const lower = options.map((o) => o.toLowerCase()).filter(Boolean);
      if (new Set(lower).size !== lower.length) warnings.push(`${r.label}: contains duplicate answer options.`);

      if (typeof r.correctIndex === "number" && Number.isInteger(r.correctIndex)) {
        correctIndex = r.correctIndex >= 0 && r.correctIndex < options.length ? r.correctIndex : null;
      } else {
        correctIndex = resolveCorrectIndex(r.correct, options, type);
      }
    }

    if (correctIndex === null) {
      const given = cellToString(r.correct);
      warnings.push(
        given
          ? `${r.label}: correct answer "${given}" does not match any option. Select it in the preview.`
          : `${r.label}: no correct answer given. Select it in the preview.`,
      );
    }

    return {
      key: newKey(),
      text,
      type,
      options,
      correctIndex,
      timeLimit: normalizeTimeLimit(r.timeLimit, r.label, warnings),
      points: normalizePoints(r.points, r.label, warnings),
      imageUrl: normalizeImage(r.image, r.label, warnings),
    };
  });

  return { questions, warnings };
}
