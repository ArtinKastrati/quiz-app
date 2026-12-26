/**
 * A class's results across its quizzes. Pure functions, so they can be tested
 * without a browser or database.
 */
import { DEFAULT_LIMITS, gradeFor, type GradeLimits } from "./grades";

export interface ClassRow {
  id: string;
  name: string;
}

export interface GradebookGame {
  id: string;
  quiz_title: string;
  created_at: string;
  mode: "live" | "challenge";
  test_mode?: boolean;
  /** Still being played: not part of the averages yet. */
  open: boolean;
  /** Questions that were played and have a right answer. */
  scored: number;
}

/** What class_gradebook returns (migration 0016). */
export interface GradebookData {
  id: string;
  name: string;
  students: { id: string; name: string; created_at: string }[];
  games: GradebookGame[];
  results: { student_id: string; game_id: string; correct: number; finished: boolean }[];
}

export interface GradebookCell {
  /** "new": the student joined the class after this quiz. */
  state: "played" | "missed" | "new" | "open";
  pct: number | null;
}

export interface GradebookRow {
  id: string;
  name: string;
  cells: GradebookCell[];
  /** Average of the finished quizzes the student took. */
  average: number | null;
  missed: number;
}

const mean = (values: number[]) => (values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : null);

export function buildGradebook(data: GradebookData) {
  // Quizzes made only of polls, or closed before a question, have no result.
  const games = data.games.filter((g) => g.scored > 0);
  const results = new Map(data.results.map((r) => [`${r.student_id} ${r.game_id}`, r]));
  const rows: GradebookRow[] = data.students.map((s) => {
    const cells = games.map((g): GradebookCell => {
      const r = results.get(`${s.id} ${g.id}`);
      if (g.open) return { state: "open", pct: null };
      if (r) return { state: "played", pct: Math.round((r.correct / g.scored) * 100) };
      return { state: Date.parse(s.created_at) > Date.parse(g.created_at) ? "new" : "missed", pct: null };
    });
    return {
      id: s.id,
      name: s.name,
      cells,
      average: mean(cells.flatMap((c) => (c.pct === null ? [] : [c.pct]))),
      missed: cells.filter((c) => c.state === "missed").length,
    };
  });
  const gameAverages = games.map((_, i) => mean(rows.flatMap((r) => (r.cells[i].pct === null ? [] : [r.cells[i].pct as number]))));
  return { games, rows, gameAverages, average: mean(rows.flatMap((r) => (r.average === null ? [] : [r.average]))) };
}

/** Only the quizzes played from one day to another ("yyyy-mm-dd", either may be empty). */
export function gradebookBetween(data: GradebookData, from: string, to: string): GradebookData {
  const start = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
  return { ...data, games: data.games.filter((g) => Date.parse(g.created_at) >= start && Date.parse(g.created_at) <= end) };
}

/** Rows for a spreadsheet: a grade per quiz, then the average. */
export function gradebookTable(data: GradebookData, limits: GradeLimits = DEFAULT_LIMITS): (string | number)[][] {
  const { games, rows } = buildGradebook(data);
  return [
    ["Nxënësi", ...games.map((g) => `${g.quiz_title} (${g.created_at.slice(0, 10)})`), "Mesatarja %", "Nota", "Mungesa"],
    ...rows.map((r) => [
      r.name,
      ...r.cells.map((c) => (c.pct !== null ? gradeFor(c.pct, limits) : c.state === "missed" ? "mungoi" : "")),
      r.average ?? "",
      r.average === null ? "" : gradeFor(r.average, limits),
      r.missed,
    ]),
  ];
}

export async function exportGradebook(data: GradebookData, limits: GradeLimits) {
  const XLSX = await import("xlsx");
  const rows = gradebookTable(data, limits);
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = rows[0].map((_, i) => ({ wch: i === 0 ? 28 : 14 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Notat");
  const name = data.name.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "klasa";
  XLSX.writeFile(wb, `Notat-${name}.xlsx`);
}

/** Names from pasted text: one per line, without list numbers. */
export function parseNames(text: string) {
  return text
    .split(/[\r\n]+/)
    .map((l) => l.replace(/^\s*\d+\s*[.)\-\t]\s*/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
