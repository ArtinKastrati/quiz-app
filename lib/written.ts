/**
 * Written answers: what counts as the same answer. Keep in step with
 * live_answer_key() in migration 0015, which marks live games.
 */
export function answerKey(text: string): string {
  const v = text
    .toLowerCase()
    .replace(/ë/g, "e")
    .replace(/ç/g, "c")
    .replace(/[’‘]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    // "x = 5" is "x=5", and "3,5" is "3.5".
    .replace(/ ?([-=+*/<>(){}[\],;:"']) ?/g, "$1")
    .replace(/([0-9]),([0-9])/g, "$1.$2");
  return v.replace(/[ .!?]+$/, "") || v;
}

/** True when a typed answer matches one of the accepted ones. */
export function matchesWritten(text: string, accepted: string[]) {
  const key = answerKey(text);
  return key !== "" && accepted.some((a) => answerKey(a) === key);
}

/** The accepted answers without blanks or answers that count as the same. */
export function uniqueAnswers(answers: string[]) {
  const seen = new Set<string>();
  return answers.map((a) => a.trim()).filter((a) => a && !seen.has(answerKey(a)) && seen.add(answerKey(a)));
}

/** Longest answer a student can type (also cut in the database). */
export const MAX_WRITTEN = 200;

export interface WrittenGroup {
  /** The answer as most of its writers typed it first. */
  text: string;
  count: number;
  right: boolean;
}

/** Typed answers grouped by what counts as the same, most common first. */
export function groupWritten(answers: { text?: string | null; is_correct: boolean | null }[]): WrittenGroup[] {
  const groups = new Map<string, WrittenGroup>();
  for (const a of answers) {
    if (!a.text) continue;
    const key = answerKey(a.text);
    const g = groups.get(key);
    if (g) g.count += 1;
    else groups.set(key, { text: a.text, count: 1, right: a.is_correct === true });
  }
  return [...groups.values()].sort((x, y) => Number(y.right) - Number(x.right) || y.count - x.count);
}
