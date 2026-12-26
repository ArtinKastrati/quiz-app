import { MAX_EXPLANATION, newKey } from "../quiz";
import { uniqueAnswers } from "../written";
import { MAX_OPTIONS, TRUE_FALSE_OPTIONS, type QuestionDraft, type QuestionPoints, type QuestionType } from "../types";

export const MAX_IMPORT_QUESTIONS = 500;

/** A question as read from any file format, before normalisation. */
export interface RawQuestion {
  /** Human label used in messages, e.g. "Question 3" or "Row 4". */
  label: string;
  text: unknown;
  type: unknown;
  options: unknown[];
  /**
   * Correct answer(s): text, letter (A–F), 1-based number or boolean. Several
   * answers can be a list (JSON) or separated by ";" or "|" (e.g. "A;C").
   */
  correct: unknown;
  /** Optional 0-based index (or list of indexes) of the correct option(s) (JSON only). */
  correctIndex?: unknown;
  /** Optional: players must pick every correct answer. */
  selectAll?: unknown;
  /** Optional seconds for this question. */
  timeLimit?: unknown;
  /** Optional points: 0 / 1 / 2, or words like "double", "none". */
  points?: unknown;
  /** Optional image link. */
  image?: unknown;
  /** Optional explanation shown after the reveal. */
  explanation?: unknown;
}

export class ImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportError";
  }
}

/** Types that mean "multiple choice where players pick every correct answer". */
const SELECT_ALL_TYPES = new Set(["multiselect", "multipleselect", "multipleanswer", "multipleanswers", "checkbox", "selectall", "zgjidhtegjitha", "shumepergjigje"]);

const TYPE_ALIASES: Record<string, QuestionType> = {
  multiplechoice: "multiple_choice",
  multiple: "multiple_choice",
  mc: "multiple_choice",
  mcq: "multiple_choice",
  choice: "multiple_choice",
  single: "multiple_choice",
  truefalse: "true_false",
  everteteegabuar: "true_false",
  vertetegabuar: "true_false",
  vg: "true_false",
  zgjedhje: "multiple_choice",
  shumezgjedhje: "multiple_choice",
  tf: "true_false",
  poll: "poll",
  survey: "poll",
  opinion: "poll",
  sondazh: "poll",
  mendim: "poll",
  short: "short_answer",
  shortanswer: "short_answer",
  written: "short_answer",
  text: "short_answer",
  typed: "short_answer",
  fillin: "short_answer",
  fillintheblank: "short_answer",
  shkrim: "short_answer",
  meshkrim: "short_answer",
  pergjigjeeshkruar: "short_answer",
  plotesim: "short_answer",
  ordering: "ordering",
  order: "ordering",
  sequence: "ordering",
  sort: "ordering",
  renditje: "ordering",
  rendit: "ordering",
  radhit: "ordering",
  radhitje: "ordering",
  boolean: "true_false",
  bool: "true_false",
  yesno: "true_false",
};

const TRUE_WORDS = new Set(["true", "t", "yes", "y", "e vërtetë", "e vertete", "vërtetë", "vertete", "po", "saktë", "e saktë"]);
const FALSE_WORDS = new Set(["false", "f", "no", "n", "e gabuar", "gabuar", "e rreme", "jo", "gabim"]);

export function cellToString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "True" : "False";
  return String(value).trim();
}

function normalizeType(raw: unknown, options: string[]): { type: QuestionType; unknown?: string; selectAll?: boolean } {
  const value = cellToString(raw);
  if (value) {
    const key = value.toLowerCase().replace(/ë/g, "e").replace(/ç/g, "c").replace(/[^a-z]/g, "");
    if (TYPE_ALIASES[key]) return { type: TYPE_ALIASES[key] };
    if (SELECT_ALL_TYPES.has(key)) return { type: "multiple_choice", selectAll: true };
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
    if (lower.some((o) => TRUE_WORDS.has(o)) && lower.some((o) => FALSE_WORDS.has(o))) return "true_false";
  }
  return "multiple_choice";
}

/** Resolve one or more correct answers to sorted option indexes. */
function resolveCorrect(raw: unknown, options: string[], type: QuestionType): number[] {
  const list = Array.isArray(raw) ? raw : [raw];
  const single = list.map((v) => resolveCorrectIndex(v, options, type));
  let found: (number | null)[] = single;
  // "A;C", "Parisi | Roma" or "1, 3" in one cell.
  if (!Array.isArray(raw) && single[0] === null && type === "multiple_choice") {
    const value = cellToString(raw);
    const parts = /[;|]/.test(value) ? value.split(/[;|]/) : /^\s*([a-f]|\d+)(\s*,\s*([a-f]|\d+))+\s*$/i.test(value) ? value.split(",") : [];
    const resolved = parts.map((p) => p.trim()).filter(Boolean).map((p) => resolveCorrectIndex(p, options, type));
    if (resolved.length > 1 && resolved.every((i) => i !== null)) found = resolved;
  }
  if (found.some((i) => i === null)) return [];
  const indexes = [...new Set(found as number[])].sort((a, b) => a - b);
  return type === "true_false" ? indexes.slice(0, 1) : indexes;
}

function truthy(raw: unknown): boolean {
  if (typeof raw === "boolean") return raw;
  const v = cellToString(raw).toLowerCase();
  return TRUE_WORDS.has(v) || v === "1" || v === "all" || v === "te gjitha" || v === "të gjitha";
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
    warnings.push(`${label}: koha "${cellToString(raw)}" nuk është numër; përdoret koha e lojës.`);
    return null;
  }
  const clamped = Math.min(240, Math.max(5, Math.round(n)));
  if (clamped !== n) warnings.push(`${label}: koha u vendos ${clamped} sekonda (lejohet 5–240).`);
  return clamped;
}

function normalizePoints(raw: unknown, label: string, warnings: string[]): QuestionPoints {
  const value = cellToString(raw).toLowerCase();
  if (!value) return 1;
  if (["0", "none", "no", "nopoints", "no points", "off"].includes(value)) return 0;
  if (["1", "standard", "normal", "single", "x1", "1x"].includes(value)) return 1;
  if (["2", "double", "x2", "2x"].includes(value)) return 2;
  warnings.push(`${label}: vlerë e panjohur pikësh "${cellToString(raw)}"; përdoren pikët normale.`);
  return 1;
}

function normalizeImage(raw: unknown, label: string, warnings: string[]): string {
  const value = cellToString(raw);
  if (!value) return "";
  if (!/^https?:\/\/\S+$/i.test(value)) {
    warnings.push(`${label}: fotoja "${value.slice(0, 40)}" nuk është lidhje interneti (http/https) dhe u anashkalua.`);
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
    throw new ImportError("Nuk u gjet asnjë pyetje në skedar.");
  }
  if (raw.length > MAX_IMPORT_QUESTIONS) {
    throw new ImportError(`Skedari ka ${raw.length} pyetje. Maksimumi për një importim është ${MAX_IMPORT_QUESTIONS}.`);
  }

  const warnings: string[] = [];
  const questions = raw.map((r): QuestionDraft => {
    const text = cellToString(r.text);
    let options = r.options.map(cellToString).filter((o) => o !== "");
    const { type, unknown, selectAll: typeSelectAll } = normalizeType(r.type, options);

    if (unknown) {
      warnings.push(`${r.label}: lloj i panjohur pyetjeje "${unknown}", u trajtua si ${type === "true_false" ? "e vërtetë/e gabuar" : "zgjedhje e shumëfishtë"}.`);
    }
    if (!text) warnings.push(`${r.label}: pyetja është bosh.`);

    let correct: number[] = [];
    const hasCorrect = r.correct !== undefined && r.correct !== null && (Array.isArray(r.correct) ? r.correct.length > 0 : cellToString(r.correct) !== "");
    const indexList = (Array.isArray(r.correctIndex) ? r.correctIndex : [r.correctIndex]).filter(
      (i): i is number => typeof i === "number" && Number.isInteger(i),
    );

    if (type === "true_false") {
      const rawCorrect = hasCorrect ? r.correct : indexList.length ? options[indexList[0]] : undefined;
      correct = resolveCorrect(rawCorrect, options, type);
      options = [...TRUE_FALSE_OPTIONS];
    } else if (type === "short_answer") {
      // Accepted answers: the options, or else the correct answer(s).
      if (!options.length) options = (Array.isArray(r.correct) ? r.correct.map(cellToString) : cellToString(r.correct).split(/[;|]/));
      options = uniqueAnswers(options);
      if (options.length > MAX_OPTIONS) {
        warnings.push(`${r.label}: ka ${options.length} përgjigje; u mbajtën vetëm ${MAX_OPTIONS} të parat.`);
        options = options.slice(0, MAX_OPTIONS);
      }
      if (!options.length) {
        warnings.push(`${r.label}: nuk është dhënë përgjigja e saktë. Shkruaje në redaktues.`);
        options = [""];
      }
    } else {
      if (type === "ordering") options = orderedOptions(r, options);
      if (options.length > MAX_OPTIONS) {
        warnings.push(`${r.label}: ka ${options.length} përgjigje; u mbajtën vetëm ${MAX_OPTIONS} të parat.`);
        options = options.slice(0, MAX_OPTIONS);
      }
      if (options.length < 2) {
        warnings.push(`${r.label}: duhen të paktën 2 përgjigje.`);
        while (options.length < 2) options.push("");
      }
      const lower = options.map((o) => (type === "ordering" ? o : o.toLowerCase())).filter(Boolean);
      if (new Set(lower).size !== lower.length) warnings.push(`${r.label}: ka përgjigje të përsëritura.`);

      if (indexList.length && !hasCorrect) {
        correct = indexList.every((i) => i >= 0 && i < options.length) ? [...new Set(indexList)].sort((a, b) => a - b) : [];
      } else {
        correct = resolveCorrect(r.correct, options, type);
      }
    }

    if (type === "poll" || type === "ordering") correct = [];
    if (correct.length === 0 && type !== "poll" && type !== "ordering" && type !== "short_answer") {
      const given = Array.isArray(r.correct) ? r.correct.map(cellToString).join("; ") : cellToString(r.correct);
      warnings.push(
        given
          ? `${r.label}: përgjigja e saktë "${given}" nuk përputhet me asnjë përgjigje. Zgjidhe në redaktues.`
          : `${r.label}: nuk është dhënë përgjigja e saktë. Zgjidhe në redaktues.`,
      );
    }

    return {
      key: newKey(),
      text,
      type,
      options,
      correct,
      selectAll: type === "multiple_choice" && correct.length > 1 && (typeSelectAll === true || truthy(r.selectAll)),
      timeLimit: normalizeTimeLimit(r.timeLimit, r.label, warnings),
      points: type === "poll" ? 0 : normalizePoints(r.points, r.label, warnings),
      imageUrl: normalizeImage(r.image, r.label, warnings),
      explanation: normalizeExplanation(r.explanation, r.label, warnings),
    };
  });

  return { questions, warnings };
}

/**
 * The options of an ordering question in the right order: as listed, unless
 * the correct answer names another order ("C;A;B"). Indentation is kept.
 */
function orderedOptions(r: RawQuestion, trimmed: string[]): string[] {
  const parts = (Array.isArray(r.correct) ? r.correct.map(cellToString) : cellToString(r.correct).split(/[;|]/)).filter((p) => p.trim());
  if (!trimmed.length) return parts.map((p) => p.trim());
  const listed = r.options.filter((o) => cellToString(o) !== "").map((o) => String(o).trimEnd());
  const order = parts.map((p) => resolveCorrectIndex(p, trimmed, "ordering"));
  const complete = order.length === listed.length && new Set(order).size === listed.length && !order.includes(null);
  return complete ? order.map((i) => listed[i!]) : listed;
}

function normalizeExplanation(value: unknown, label: string, warnings: string[]): string {
  if (value === undefined || value === null) return "";
  const text = String(value).trim();
  if (text.length <= MAX_EXPLANATION) return text;
  warnings.push(`${label}: shpjegimi u shkurtua në ${MAX_EXPLANATION} shkronja.`);
  return text.slice(0, MAX_EXPLANATION);
}
