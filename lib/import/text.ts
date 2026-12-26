import { emptyQuestion } from "../quiz";
import { uniqueAnswers } from "../written";
import { MAX_OPTIONS, MIN_OPTIONS, TRUE_FALSE_OPTIONS, type QuestionDraft } from "../types";

/**
 * Questions typed or pasted as plain text, one block per question, blocks
 * separated by an empty line:
 *
 *   1. Cili planet quhet Planeti i Kuq?
 *   a) Venusi
 *   *b) Marsi
 *   c) Jupiteri
 *
 * The correct answer is marked with a leading "*" (or "+", a trailing "*",
 * "✓", or "(e saktë)"), or named on a line such as "Përgjigja: b".
 * Extra markers anywhere in the block: [të gjitha] (players must pick every
 * correct answer), [x2] (double points), [sondazh] (a poll, no correct answer),
 * [rendit] (students put the answers in order; they are written in the right order).
 * A block with only "E vërtetë" / "E gabuar" answers, or with no answers and
 * "Përgjigja: E vërtetë", becomes a true/false question. With no answers and
 * any other "Përgjigja: Prishtina; Prishtinë" students write the answer.
 */
export interface TextImportResult {
  questions: QuestionDraft[];
  /** One message per block that could not be read. */
  errors: string[];
}

const ANSWER_LINE = /^(?:përgjigj(?:a|et|e)?|pergjigj(?:a|et|e)?|answers?|e sakta|e saktë|sakta|saktë|correct)\s*[:=]\s*(.+)$/i;
const CORRECT_MARK = /(^\s*[*+✓✔]\s*)|(\s*[*✓✔]\s*$)|(\s*\((?:e\s*)?sakt[ëe]\)\s*$)|(\s*\(correct\)\s*$)/i;
const OPTION_PREFIX = /^\s*(?:[-•–]\s+|\(?[a-fA-F][).:]\s+|\(?[1-6][).]\s+)/;
const QUESTION_PREFIX = /^\s*(?:(?:pyetja|question|q)\s*\d+\s*[:.)-]?\s*|\d+\s*[.)]\s+)/i;
const TRUE_WORDS = ["e vërtetë", "e vertete", "vërtetë", "vertete", "true", "saktë"];
const FALSE_WORDS = ["e gabuar", "gabuar", "false", "gabim"];

function isTrue(s: string) {
  return TRUE_WORDS.includes(s.trim().toLowerCase());
}
function isFalse(s: string) {
  return FALSE_WORDS.includes(s.trim().toLowerCase());
}

/** "b", "B, D", "2" or the answer's text → option indexes. */
function resolveAnswers(spec: string, options: string[]): number[] {
  const parts = spec.split(/\s*(?:,|;|\bdhe\b|\band\b)\s*/i).map((p) => p.trim()).filter(Boolean);
  const out = new Set<number>();
  for (const part of parts) {
    const clean = part.replace(/[).]$/, "");
    if (/^[a-f]$/i.test(clean)) out.add(clean.toLowerCase().charCodeAt(0) - 97);
    else if (/^[1-6]$/.test(clean)) out.add(Number(clean) - 1);
    else {
      const i = options.findIndex((o) => o.trim().toLowerCase() === part.toLowerCase());
      if (i >= 0) out.add(i);
    }
  }
  return [...out].filter((i) => i < options.length).sort((a, b) => a - b);
}

export function parseQuestionsText(text: string): TextImportResult {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
    .filter((b) => b.length > 0);

  const questions: QuestionDraft[] = [];
  const errors: string[] = [];

  blocks.forEach((lines, n) => {
    const label = `Blloku ${n + 1}`;
    let selectAll = false;
    let double = false;
    let poll = false;
    const take = (re: RegExp) => {
      let hit = false;
      lines = lines.map((l) => l.replace(re, () => ((hit = true), ""))).map((l) => l.trim()).filter(Boolean);
      return hit;
    };
    selectAll = take(/\[\s*(?:të gjitha|te gjitha|all)\s*\]/gi);
    double = take(/\[\s*x2\s*\]/gi);
    poll = take(/\[\s*(?:sondazh|poll)\s*\]/gi);
    const ordering = take(/\[\s*(?:rendit(?:je)?|radhit(?:je)?|order)\s*\]/gi);
    if (!lines.length) return;

    const questionText = lines[0].replace(QUESTION_PREFIX, "").trim();
    let answerSpec: string | null = null;
    const options: string[] = [];
    const marked: number[] = [];
    for (const raw of lines.slice(1)) {
      const answer = raw.match(ANSWER_LINE);
      if (answer) {
        answerSpec = answer[1].trim();
        continue;
      }
      let line = raw;
      let correct = false;
      if (CORRECT_MARK.test(line)) {
        correct = true;
        line = line.replace(CORRECT_MARK, "");
      }
      line = line.replace(OPTION_PREFIX, "");
      // "*b) Marsi": the mark can come before the letter.
      if (CORRECT_MARK.test(line)) {
        correct = true;
        line = line.replace(CORRECT_MARK, "");
      }
      line = line.trim();
      if (!line) continue;
      if (correct) marked.push(options.length);
      options.push(line);
    }

    if (!questionText) {
      errors.push(`${label}: mungon teksti i pyetjes.`);
      return;
    }

    // True / false.
    const tfOptions = options.length === 2 && options.some(isTrue) && options.some(isFalse);
    const tfAnswerOnly = options.length === 0 && answerSpec !== null && (isTrue(answerSpec) || isFalse(answerSpec));
    if (!poll && !ordering && (tfOptions || tfAnswerOnly)) {
      const q = emptyQuestion("true_false");
      q.text = questionText;
      q.options = [...TRUE_FALSE_OPTIONS];
      let isT: boolean | null = null;
      if (answerSpec !== null) {
        if (isTrue(answerSpec)) isT = true;
        else if (isFalse(answerSpec)) isT = false;
        else {
          const idx = resolveAnswers(answerSpec, options)[0];
          if (idx !== undefined) isT = isTrue(options[idx]);
        }
      } else if (marked.length === 1) {
        isT = isTrue(options[marked[0]]);
      }
      if (isT === null) {
        errors.push(`${label} ("${questionText.slice(0, 40)}"): shëno përgjigjen e saktë.`);
        return;
      }
      q.correct = [isT ? 0 : 1];
      if (double) q.points = 2;
      questions.push(q);
      return;
    }

    // Only "Përgjigja: …": students write it themselves.
    const accepted = options.length === 0 && answerSpec !== null ? uniqueAnswers(answerSpec.split(/[;|]/)).slice(0, MAX_OPTIONS) : [];
    if (!poll && !ordering && accepted.length) {
      const q = emptyQuestion("short_answer");
      q.text = questionText;
      q.options = accepted;
      if (double) q.points = 2;
      questions.push(q);
      return;
    }

    if (options.length < MIN_OPTIONS) {
      errors.push(`${label} ("${questionText.slice(0, 40)}"): duhen të paktën ${MIN_OPTIONS} përgjigje.`);
      return;
    }
    if (options.length > MAX_OPTIONS) {
      errors.push(`${label} ("${questionText.slice(0, 40)}"): ka ${options.length} përgjigje, maksimumi është ${MAX_OPTIONS}.`);
      return;
    }

    const q = emptyQuestion(poll ? "poll" : ordering ? "ordering" : "multiple_choice");
    q.text = questionText;
    q.options = options;
    if (poll) {
      q.points = 0;
      questions.push(q);
      return;
    }
    if (ordering) {
      if (double) q.points = 2;
      questions.push(q);
      return;
    }
    const correct = answerSpec !== null ? resolveAnswers(answerSpec, options) : [...new Set(marked)];
    if (!correct.length) {
      errors.push(`${label} ("${questionText.slice(0, 40)}"): shëno përgjigjen e saktë me * ose shto "Përgjigja: b".`);
      return;
    }
    q.correct = correct;
    q.selectAll = selectAll && correct.length > 1;
    if (double) q.points = 2;
    questions.push(q);
  });

  return { questions, errors };
}

export const TEXT_IMPORT_EXAMPLE = `1. Cili planet quhet Planeti i Kuq?
a) Venusi
*b) Marsi
c) Jupiteri

2. Dielli është një yll.
Përgjigja: E vërtetë

3. Cilët janë planetë? [të gjitha]
*Marsi
Hëna
*Venusi

4. Si quhet kryeqyteti i Kosovës?
Përgjigja: Prishtina; Prishtinë

5. Rendit planetët nga më i afërti me Diellin. [rendit]
Merkuri
Venusi
Toka`;
