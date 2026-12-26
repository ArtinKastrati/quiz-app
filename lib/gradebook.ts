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
  /** "manual": a paper or oral test the teacher entered (migration 0017). */
  mode: "live" | "challenge" | "manual";
  test_mode?: boolean;
  /** Still being played: not part of the averages yet. */
  open: boolean;
  /** Questions that were played and have a right answer. */
  scored: number;
}

/** A paper or oral test, entered by hand. */
export interface GradebookTest {
  id: string;
  title: string;
  /** "yyyy-mm-dd" */
  held_on: string;
  max_points: number;
}

/** Entered by hand: a result in a test, or in place of a game's result. */
export interface GradebookMark {
  student_id: string;
  game_id: string | null;
  test_id: string | null;
  /** null: absent. */
  points: number | null;
  /** Only for games; a test has its own. */
  max_points: number | null;
  excused: boolean;
}

/** What class_gradebook returns (migration 0016; tests and marks since 0017). */
export interface GradebookData {
  id: string;
  name: string;
  students: { id: string; name: string; created_at: string }[];
  games: GradebookGame[];
  results: { student_id: string; game_id: string; correct: number; finished: boolean }[];
  tests?: GradebookTest[];
  marks?: GradebookMark[];
}

export interface GradebookCell {
  /** "new": the student joined the class after this quiz. "excused": absent with a reason. */
  state: "played" | "missed" | "excused" | "new" | "open";
  pct: number | null;
  /** Set when the teacher entered it by hand. */
  mark?: GradebookMark;
}

export interface GradebookRow {
  id: string;
  name: string;
  cells: GradebookCell[];
  /** Average of the finished quizzes the student took. */
  average: number | null;
  /** All absences, excused ones included. */
  missed: number;
  excused: number;
}

const mean = (values: number[]) => (values.length ? Math.round(values.reduce((s, v) => s + v, 0) / values.length) : null);

export function buildGradebook(data: GradebookData) {
  // Quizzes made only of polls, or closed before a question, have no result.
  const tests = (data.tests ?? []).map(
    // Midday, so the date is the same in every time zone.
    (t): GradebookGame => ({ id: t.id, quiz_title: t.title, created_at: `${t.held_on}T12:00:00`, mode: "manual", open: false, scored: t.max_points }),
  );
  const games = [...data.games.filter((g) => g.scored > 0), ...tests].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const marks = new Map((data.marks ?? []).map((m) => [`${m.student_id} ${m.test_id ?? m.game_id}`, m]));
  const results = new Map(data.results.map((r) => [`${r.student_id} ${r.game_id}`, r]));
  const rows: GradebookRow[] = data.students.map((s) => {
    const cells = games.map((g): GradebookCell => {
      const r = results.get(`${s.id} ${g.id}`);
      const mark = marks.get(`${s.id} ${g.id}`);
      if (g.open) return { state: "open", pct: null };
      if (mark) {
        if (mark.points !== null) return { state: "played", pct: Math.round((mark.points / (mark.max_points ?? g.scored)) * 100), mark };
        return { state: mark.excused ? "excused" : "missed", pct: null, mark };
      }
      // Everyone in the class when a test was entered has a mark in it.
      if (g.mode === "manual") return { state: "new", pct: null };
      if (r) return { state: "played", pct: Math.round((r.correct / g.scored) * 100) };
      return { state: Date.parse(s.created_at) > Date.parse(g.created_at) ? "new" : "missed", pct: null };
    });
    return {
      id: s.id,
      name: s.name,
      cells,
      average: mean(cells.flatMap((c) => (c.pct === null ? [] : [c.pct]))),
      missed: cells.filter((c) => c.state === "missed" || c.state === "excused").length,
      excused: cells.filter((c) => c.state === "excused").length,
    };
  });
  const gameAverages = games.map((_, i) => mean(rows.flatMap((r) => (r.cells[i].pct === null ? [] : [r.cells[i].pct as number]))));
  return { games, rows, gameAverages, average: mean(rows.flatMap((r) => (r.average === null ? [] : [r.average]))) };
}

/** Only the quizzes played from one day to another ("yyyy-mm-dd", either may be empty). */
export function gradebookBetween(data: GradebookData, from: string, to: string): GradebookData {
  const start = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
  return {
    ...data,
    games: data.games.filter((g) => Date.parse(g.created_at) >= start && Date.parse(g.created_at) <= end),
    tests: data.tests?.filter((t) => (!from || t.held_on >= from) && (!to || t.held_on <= to)),
  };
}

/** Rows for a spreadsheet: a grade per quiz, then the average. */
export function gradebookTable(data: GradebookData, limits: GradeLimits = DEFAULT_LIMITS): (string | number)[][] {
  const { games, rows } = buildGradebook(data);
  return [
    ["Nxënësi", ...games.map((g) => `${g.quiz_title} (${g.created_at.slice(0, 10)})`), "Mesatarja %", "Nota", "Mungesa", "Me arsye"],
    ...rows.map((r) => [
      r.name,
      ...r.cells.map((c) => (c.pct !== null ? gradeFor(c.pct, limits) : c.state === "missed" ? "mungoi" : c.state === "excused" ? "me arsye" : "")),
      r.average ?? "",
      r.average === null ? "" : gradeFor(r.average, limits),
      r.missed,
      r.excused,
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

/** Points as teachers write them: "7", "7.5" or "7,5". Empty is null, anything else NaN. */
export function parsePoints(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!t) return null;
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** Points for a text field, with a decimal comma. */
export const pointsText = (n: number) => String(n).replace(".", ",");

/** Names from pasted text: one per line, without list numbers. */
export function parseNames(text: string) {
  return text
    .split(/[\r\n]+/)
    .map((l) => l.replace(/^\s*\d+\s*[.)\-\t]\s*/, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}
