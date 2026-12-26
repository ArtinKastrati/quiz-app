import type { QuizDraft } from "./types";

/**
 * Quiz downloads in the same formats the importer reads, so a downloaded
 * quiz can be edited in Excel (or shared) and imported again.
 */

const LETTERS = "ABCDEF";
const POINTS_WORD = { 0: "none", 1: "standard", 2: "double" } as const;

/** JSON in the import format. */
export function quizToJson(draft: QuizDraft) {
  return {
    title: draft.title,
    description: draft.description,
    questions: draft.questions.map((q) => ({
      question: q.text,
      type: q.type,
      options: q.options,
      ...(q.type === "poll" || q.type === "short_answer" || q.type === "ordering" ? {} : { correct_answers: q.correct.map((i) => q.options[i]) }),
      ...(q.selectAll && q.correct.length > 1 ? { select_all: true } : {}),
      ...(q.timeLimit ? { time_limit: q.timeLimit } : {}),
      ...(q.points !== 1 && q.type !== "poll" ? { points: POINTS_WORD[q.points] } : {}),
      ...(q.imageUrl ? { image_url: q.imageUrl } : {}),
      ...(q.explanation.trim() ? { explanation: q.explanation.trim() } : {}),
    })),
  };
}

/** Rows (header first) in the CSV / Excel import format. */
export function quizToRows(draft: QuizDraft): (string | number)[][] {
  const header = [
    "question",
    "type",
    "option_1",
    "option_2",
    "option_3",
    "option_4",
    "option_5",
    "option_6",
    "correct_answer",
    "select_all",
    "time_limit",
    "points",
    "image_url",
    "explanation",
    "quiz_title",
    "quiz_description",
  ];
  const rows = draft.questions.map((q, n) => {
    const options = Array.from({ length: 6 }, (_, i) => (q.type === "true_false" ? "" : (q.options[i] ?? "")));
    // True/false answers by name; multiple choice by letter (A;C), which
    // never clashes with commas or other characters in the answer text.
    const correct = q.type === "true_false" ? (q.options[q.correct[0]] ?? "") : q.type === "short_answer" ? "" : q.correct.map((i) => LETTERS[i]).join(";");
    return [
      q.text,
      q.type,
      ...options,
      correct,
      q.selectAll && q.correct.length > 1 ? "po" : "",
      q.timeLimit ?? "",
      q.points !== 1 && q.type !== "poll" ? POINTS_WORD[q.points] : "",
      q.imageUrl,
      q.explanation.trim(),
      n === 0 ? draft.title : "",
      n === 0 ? draft.description : "",
    ];
  });
  return [header, ...rows];
}

function fileName(title: string, ext: string) {
  const base = title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60) || "kuizi";
  return `${base}.${ext}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadQuizJson(draft: QuizDraft) {
  const json = JSON.stringify(quizToJson(draft), null, 2);
  download(new Blob([json], { type: "application/json" }), fileName(draft.title, "json"));
}

export async function downloadQuizXlsx(draft: QuizDraft) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet(quizToRows(draft));
  ws["!cols"] = [45, 16, 16, 16, 16, 16, 16, 16, 14, 10, 10, 10, 30, 24, 30].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Pyetjet");
  XLSX.writeFile(wb, fileName(draft.title, "xlsx"));
}
