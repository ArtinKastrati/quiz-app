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
 * Optional per question: "time_limit" (seconds), "points" (0, 1, 2 or
 * "none" / "standard" / "double") and "image_url".
 */
export function parseJsonQuiz(text: string): { title?: string; description?: string; raw: RawQuestion[] } {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch (e) {
    throw new ImportError(`The file is not valid JSON: ${(e as Error).message}`);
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
      throw new ImportError('The JSON file must contain a "questions" array. Download the template to see the expected format.');
    }
  } else {
    throw new ImportError("The JSON file must contain an object with a \"questions\" array, or an array of questions.");
  }

  if (!Array.isArray(list)) throw new ImportError('"questions" must be an array.');

  const raw = list.map((item, i): RawQuestion => {
    const label = `Question ${i + 1}`;
    if (!isObj(item)) throw new ImportError(`${label} must be an object.`);

    const optionsValue = pick(item, ["options", "answers", "choices"]);
    if (optionsValue !== undefined && !Array.isArray(optionsValue)) {
      throw new ImportError(`${label}: "options" must be an array.`);
    }
    const optionItems = (optionsValue as unknown[] | undefined) ?? [];

    let correct = pick(item, ["correct_answer", "correctAnswer", "correct", "answer"]);
    let correctIndex = pick(item, ["correct_index", "correctIndex"]);

    // Options given as objects: { text, correct }
    const options = optionItems.map((o, oi) => {
      if (isObj(o)) {
        if (o.correct === true || o.is_correct === true || o.isCorrect === true) {
          if (correct === undefined && correctIndex === undefined) correctIndex = oi;
        }
        return pick(o, ["text", "label", "value", "option"]);
      }
      return o;
    });

    if (typeof correctIndex === "string" && /^\d+$/.test(correctIndex)) correctIndex = Number(correctIndex);
    if (Array.isArray(correct)) correct = correct[0];

    return {
      label,
      text: pick(item, ["question", "question_text", "questionText", "text", "prompt"]),
      type: pick(item, ["type", "question_type", "questionType"]),
      options,
      correct,
      correctIndex,
      timeLimit: pick(item, ["time_limit", "timeLimit", "time", "seconds"]),
      points: pick(item, ["points", "point_type", "pointType"]),
      image: pick(item, ["image_url", "imageUrl", "image", "img"]),
    };
  });

  return { title, description, raw };
}
