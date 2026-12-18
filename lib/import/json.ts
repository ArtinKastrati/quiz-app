import { ImportError, type RawQuestion } from "./normalize";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function pick(obj: Obj, keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

/**
 * Supported JSON shapes:
 *
 *   { "title": "...", "description": "...", "questions": [ ... ] }
 *   [ ...questions ]
 *
 * Each question:
 *   { "question": "...", "type": "multiple_choice" | "true_false",
 *     "options": ["A", "B", ...], "correct_answer": "A" }
 *
 * Also accepted: question_text / text, question_type, answers / choices,
 * correct / answer, correct_index (0-based), and options given as
 * objects like { "text": "A", "correct": true }.
 *
 * Several correct answers: "correct_answers": ["A", "C"] (or a list in any of
 * the fields above, or several options marked correct). Add
 * "select_all": true when players must pick all of them.
 *
 * Optional per question: "time_limit" (seconds), "points" (0, 1, 2 or
 * "none" / "standard" / "double"), "image_url" and "explanation".
 */
export function parseJsonQuiz(text: string): { title?: string; description?: string; raw: RawQuestion[] } {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch (e) {
    throw new ImportError(`Skedari nuk është JSON i vlefshëm: ${(e as Error).message}`);
  }

  let title: string | undefined;
  let description: string | undefined;
  let list: unknown;

  if (Array.isArray(data)) {
    list = data;
  } else if (isObj(data)) {
    const quiz = isObj(data.quiz) ? data.quiz : data;
    title = typeof quiz.title === "string" ? quiz.title : undefined;
    description = typeof quiz.description === "string" ? quiz.description : undefined;
    list = quiz.questions;
    if (list === undefined) {
      throw new ImportError('Skedari JSON duhet të ketë listën "questions". Shkarko shabllonin për të parë formatin.');
    }
  } else {
    throw new ImportError("Skedari JSON duhet të ketë një objekt me listën \"questions\", ose një listë pyetjesh.");
  }

  if (!Array.isArray(list)) throw new ImportError('"questions" duhet të jetë listë.');

  const raw = list.map((item, i): RawQuestion => {
    const label = `Pyetja ${i + 1}`;
    if (!isObj(item)) throw new ImportError(`${label} duhet të jetë objekt.`);

    const optionsValue = pick(item, ["options", "answers", "choices"]);
    if (optionsValue !== undefined && !Array.isArray(optionsValue)) {
      throw new ImportError(`${label}: "options" duhet të jetë listë.`);
    }
    const optionItems = (optionsValue as unknown[] | undefined) ?? [];

    const correct = pick(item, ["correct_answers", "correctAnswers", "correct_answer", "correctAnswer", "correct", "answer", "answers_correct"]);
    let correctIndex = pick(item, ["correct_indexes", "correctIndexes", "correct_index", "correctIndex"]);

    // Options given as objects: { text, correct }
    const flagged: number[] = [];
    const options = optionItems.map((o, oi) => {
      if (isObj(o)) {
        if (o.correct === true || o.is_correct === true || o.isCorrect === true) flagged.push(oi);
        return pick(o, ["text", "label", "value", "option"]);
      }
      return o;
    });
    if (correct === undefined && correctIndex === undefined && flagged.length) correctIndex = flagged;

    const toIndex = (v: unknown) => (typeof v === "string" && /^\d+$/.test(v) ? Number(v) : v);
    correctIndex = Array.isArray(correctIndex) ? correctIndex.map(toIndex) : toIndex(correctIndex);

    return {
      label,
      text: pick(item, ["question", "question_text", "questionText", "text", "prompt"]),
      type: pick(item, ["type", "question_type", "questionType"]),
      options,
      correct,
      correctIndex,
      selectAll: pick(item, ["select_all", "selectAll", "all_required", "allRequired", "multi_select", "multiSelect"]),
      timeLimit: pick(item, ["time_limit", "timeLimit", "time", "seconds"]),
      points: pick(item, ["points", "point_type", "pointType"]),
      image: pick(item, ["image_url", "imageUrl", "image", "img"]),
      explanation: pick(item, ["explanation", "shpjegimi", "shpjegim", "explain", "why"]),
    };
  });

  return { title, description, raw };
}
