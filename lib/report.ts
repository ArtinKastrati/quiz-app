import { optionLabel } from "./answers";
import { DEFAULT_LIMITS, gradeFor, type GradeLimits } from "./grades";
import type { FirstVotes, GameMode, LiveQuestion, LiveStatus } from "./live";
import type { QuestionPayload, QuestionType } from "./types";
import { groupWritten } from "./written";

export interface GameHistoryRow {
  id: string;
  quiz_id: string | null;
  quiz_title: string;
  code: string;
  status: LiveStatus;
  mode?: GameMode;
  ends_at?: string | null;
  created_at: string;
  finished_at: string | null;
  question_count: number;
  player_count: number;
  winner: string | null;
  top_score: number | null;
}

export interface GameReport {
  game: {
    id: string;
    quiz_id: string | null;
    quiz_title: string;
    code: string;
    status: LiveStatus;
    mode?: GameMode;
    ends_at?: string | null;
    test_mode?: boolean;
    time_limit: number;
    created_at: string;
    finished_at: string | null;
    questions_played: number;
  };
  questions: {
    index: number;
    text: string;
    type: string;
    options: string[];
    correct: string;
    /** Every correct option (reports made before this existed only have `correct`). */
    corrects?: string[];
    select_all?: boolean;
    /** The votes before the class talked it over and voted again. */
    first_votes?: FirstVotes | null;
  }[];
  players: { id: string; nickname: string; score: number; rank: number; correct: number; answered: number; avg_ms: number | null }[];
  answers: {
    player_id: string;
    question_index: number;
    option_index: number;
    option_indexes?: number[] | null;
    /** What the player typed (written questions). */
    text?: string | null;
    /** null for poll answers */
    is_correct: boolean | null;
    points: number;
    response_ms: number;
  }[];
}

/** Every option a player picked. */
export function pickedOptions(a: { option_index: number; option_indexes?: number[] | null }) {
  return a.option_indexes?.length ? a.option_indexes : [a.option_index];
}

/** Every correct option of a report question. */
export function reportCorrects(q: GameReport["questions"][number]) {
  if (q.type === "poll") return [];
  return q.corrects?.length ? q.corrects : [q.correct];
}

/** Played questions that have a right answer (polls are not scored). */
export function scoredPlayed(report: GameReport) {
  return report.questions.slice(0, report.game.questions_played).filter((q) => q.type !== "poll").length;
}

export function questionStats(report: GameReport) {
  return report.questions.slice(0, report.game.questions_played).map((q) => {
    const answers = report.answers.filter((a) => a.question_index === q.index);
    const counts = q.options.map((_, i) => answers.filter((a) => pickedOptions(a).includes(i)).length);
    const correct = answers.filter((a) => a.is_correct).length;
    const corrects = reportCorrects(q);
    const ordering = q.type === "ordering";
    const order = ordering ? corrects.map((c) => q.options.indexOf(c)) : [];
    return {
      ...q,
      counts,
      answered: answers.length,
      correctCount: correct,
      poll: q.type === "poll",
      written: q.type === "short_answer",
      ordering,
      /** Ordering: how many put the right item in each place. */
      inPlace: order.map((option, place) => answers.filter((a) => pickedOptions(a)[place] === option).length),
      groups: q.type === "short_answer" ? groupWritten(answers) : [],
      correctIndexes: q.options.map((o, i) => (corrects.includes(o) ? i : -1)).filter((i) => i >= 0),
      pctCorrect: report.players.length ? Math.round((correct / report.players.length) * 100) : 0,
    };
  });
}


/** Below this share of right answers a question is worth going over again. */
export const HARD_BELOW = 60;

/** Indexes of the questions the class found hard. */
export function hardQuestions(report: GameReport) {
  return report.players.length ? questionStats(report).filter((q) => !q.poll && q.pctCorrect < HARD_BELOW).map((q) => q.index) : [];
}

/** Questions of a played game as a new quiz (for a revision quiz). */
export function snapshotToPayload(questions: LiveQuestion[], indexes: number[]): QuestionPayload[] {
  return indexes
    .map((i) => questions[i])
    .filter(Boolean)
    .map((q) => {
      const corrects = q.type === "poll" ? [] : q.corrects?.length ? q.corrects : [q.correct ?? ""];
      return {
        question_text: q.text,
        question_type: q.type as QuestionType,
        // A quiz keeps an ordering question in the right order; a game mixes it.
        options: (q.type === "ordering" ? corrects : q.options).slice(0, 6),
        correct_answer: corrects[0] ?? null,
        correct_answers: corrects.slice(0, 6),
        select_all: Boolean(q.select_all),
        time_limit: q.time_limit ?? null,
        points: q.points === 0 || q.points === 2 ? q.points : 1,
        image_url: q.image_url ?? null,
        explanation: q.explanation ?? null,
      };
    });
}

/** Share of right answers of a player, in whole percent. */
export function playerPct(report: GameReport, p: GameReport["players"][number]) {
  const scored = scoredPlayed(report);
  return scored ? Math.round((p.correct / scored) * 100) : 0;
}

/** Rows of [header, ...] for spreadsheet / CSV export. */
export function reportTables(report: GameReport, limits: GradeLimits = DEFAULT_LIMITS) {
  const played = report.questions.slice(0, report.game.questions_played);
  const scored = scoredPlayed(report);
  const byPlayer = new Map<string, Map<number, GameReport["answers"][number]>>();
  report.answers.forEach((a) => {
    if (!byPlayer.has(a.player_id)) byPlayer.set(a.player_id, new Map());
    byPlayer.get(a.player_id)!.set(a.question_index, a);
  });

  const leaderboard: (string | number)[][] = [
    ["Vendi", "Lojtari", "Pikët", "Të sakta", "Të përgjigjura", "Saktësia %", "Nota", "Koha mesatare (s)"],
    ...report.players.map((p) => [
      p.rank,
      p.nickname,
      p.score,
      p.correct,
      p.answered,
      playerPct(report, p),
      scored ? gradeFor(playerPct(report, p), limits) : "",
      p.avg_ms != null ? Math.round(p.avg_ms / 100) / 10 : "",
    ]),
  ];

  const answers: (string | number)[][] = [
    ["Lojtari", ...played.map((q) => `P${q.index + 1}`), "Pikët"],
    ...report.players.map((p) => [
      p.nickname,
      ...played.map((q) => {
        const a = byPlayer.get(p.id)?.get(q.index);
        if (!a) return "—";
        if (q.type === "short_answer") return `${a.text ?? ""} ${a.is_correct ? "✓" : "✗"}`.trim();
        const picked = pickedOptions(a).map((i) => `${i + 1}. ${optionLabel(q.options[i] ?? "")}`).join(q.type === "ordering" ? " → " : " + ");
        return q.type === "poll" ? picked : `${picked} ${a.is_correct ? "✓" : "✗"}`;
      }),
      p.score,
    ]),
  ];

  const questions: (string | number)[][] = [
    ["#", "Pyetja", "Përgjigja e saktë", "Të përgjigjur", "Të saktë", "% e saktë"],
    ...questionStats(report).map((q) => [
      q.index + 1,
      q.text,
      q.poll
        ? `Sondazh: ${q.options.map((o, i) => `${optionLabel(o)} (${q.counts[i]})`).join(", ")}`
        : reportCorrects(q).map(optionLabel).join(q.type === "ordering" ? " → " : q.select_all ? " + " : " / "),
      q.answered,
      q.poll ? "" : q.correctCount,
      q.poll ? "" : q.pctCorrect,
    ]),
  ];

  return { leaderboard, answers, questions };
}

function fileBase(report: GameReport) {
  const date = new Date(report.game.created_at).toISOString().slice(0, 10);
  const title = report.game.quiz_title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 50) || "quiz";
  return `${title}-${date}`;
}

export async function exportReportXlsx(report: GameReport, limits?: GradeLimits) {
  const XLSX = await import("xlsx");
  const { leaderboard, answers, questions } = reportTables(report, limits);
  const wb = XLSX.utils.book_new();
  const add = (rows: (string | number)[][], name: string, widths: number[]) => {
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!cols"] = widths.map((wch) => ({ wch }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  add(leaderboard, "Renditja", [6, 22, 10, 9, 14, 11, 6, 20]);
  add(answers, "Përgjigjet", [22, ...answers[0].slice(1, -1).map(() => 24), 10]);
  add(questions, "Pyetjet", [5, 50, 24, 10, 9, 10]);
  XLSX.writeFile(wb, `${fileBase(report)}.xlsx`);
}

export function exportReportCsv(report: GameReport, limits?: GradeLimits) {
  const { leaderboard, answers } = reportTables(report, limits);
  // One table: leaderboard columns followed by each question's answer.
  const answerByName = new Map(answers.slice(1).map((row) => [row[0], row.slice(1, -1)]));
  const rows = [
    [...leaderboard[0], ...answers[0].slice(1, -1)],
    ...leaderboard.slice(1).map((row) => [...row, ...(answerByName.get(row[1]) ?? [])]),
  ];
  const escape = (v: string | number) => {
    const s = String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + rows.map((r) => r.map(escape).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileBase(report)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
