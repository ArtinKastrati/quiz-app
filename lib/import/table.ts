import { ImportError, cellToString, type RawQuestion } from "./normalize";

const norm = (h: unknown) => cellToString(h).toLowerCase().replace(/[^a-z0-9]/g, "");

const QUESTION_KEYS = ["question", "questiontext", "text", "prompt"];
const TYPE_KEYS = ["type", "questiontype"];
const CORRECT_KEYS = ["correctanswer", "correct", "answer", "correctoption", "solution"];
const OPTIONS_LIST_KEYS = ["options", "answers", "choices"];
const TIME_KEYS = ["timelimit", "time", "seconds", "timeseconds"];
const POINTS_KEYS = ["points", "pointtype"];
const IMAGE_KEYS = ["imageurl", "image", "img", "picture"];
const EXPLANATION_KEYS = ["explanation", "shpjegimi", "shpjegim", "explain", "why"];
const SELECT_ALL_KEYS = ["selectall", "allrequired", "multiselect", "tegjitha"];
const TITLE_KEYS = ["quiztitle", "title"];
const DESCRIPTION_KEYS = ["quizdescription", "description"];

function optionColumnOrder(header: string): number | null {
  // option1, option_a, choice2, answer3, a, b ...
  let m = header.match(/^(?:option|choice|answer|opt)([1-6])$/);
  if (m) return Number(m[1]);
  m = header.match(/^(?:option|choice|answer|opt)?([a-f])$/);
  if (m) return m[1].charCodeAt(0) - 96;
  return null;
}

/**
 * Parse a table (CSV or a spreadsheet's first sheet) into raw questions.
 *
 * Expected header row (case and spacing are ignored):
 *   question | type | option_1 … option_6 | correct_answer
 *
 * `options` may also be a single column with values separated by "|".
 * Optional quiz_title / quiz_description columns set the quiz details, and
 * optional time_limit / points / image_url / explanation columns set per-question options.
 * Several correct answers go in one cell separated by ";" (e.g. "A;C"); an
 * optional select_all column (yes/no) makes players pick all of them.
 */
export function parseTable(rows: unknown[][]): { title?: string; description?: string; raw: RawQuestion[] } {
  const nonEmpty = (r: unknown[]) => r.some((c) => cellToString(c) !== "");
  const headerIndex = rows.findIndex(nonEmpty);
  if (headerIndex < 0) throw new ImportError("Skedari është bosh.");

  const header = rows[headerIndex].map(norm);
  const find = (keys: string[]) => header.findIndex((h) => keys.includes(h));

  const qCol = find(QUESTION_KEYS);
  if (qCol < 0) {
    throw new ImportError(
      'Mungon kolona "question". Rreshti i parë duhet të ketë emrat e kolonave, p.sh.: question, type, option_1, option_2, option_3, option_4, correct_answer.',
    );
  }
  const typeCol = find(TYPE_KEYS);
  const correctCol = find(CORRECT_KEYS);
  const listCol = find(OPTIONS_LIST_KEYS);
  const titleCol = find(TITLE_KEYS);
  const descCol = find(DESCRIPTION_KEYS);
  const timeCol = find(TIME_KEYS);
  const pointsCol = find(POINTS_KEYS);
  const imageCol = find(IMAGE_KEYS);
  const explanationCol = find(EXPLANATION_KEYS);
  const selectAllCol = find(SELECT_ALL_KEYS);

  const optionCols = header
    .map((h, i) => ({ i, order: i === correctCol || i === qCol ? null : optionColumnOrder(h) }))
    .filter((c): c is { i: number; order: number } => c.order !== null)
    .sort((a, b) => a.order - b.order)
    .map((c) => c.i);

  if (optionCols.length === 0 && listCol < 0 && typeCol < 0) {
    throw new ImportError(
      'Nuk u gjetën kolona për përgjigjet. Shto kolonat option_1, option_2, … (ose një kolonë "options" me përgjigjet të ndara me "|").',
    );
  }
  if (correctCol < 0) {
    throw new ImportError('Mungon kolona "correct_answer".');
  }

  let title: string | undefined;
  let description: string | undefined;
  const raw: RawQuestion[] = [];

  for (let r = headerIndex + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !nonEmpty(row)) continue;

    if (titleCol >= 0 && !title && cellToString(row[titleCol])) title = cellToString(row[titleCol]);
    if (descCol >= 0 && !description && cellToString(row[descCol])) description = cellToString(row[descCol]);

    let options: unknown[] = optionCols.map((c) => row[c]);
    if (listCol >= 0 && cellToString(row[listCol])) {
      options = [...cellToString(row[listCol]).split("|"), ...options];
    }

    raw.push({
      label: `Rreshti ${r + 1}`,
      text: row[qCol],
      type: typeCol >= 0 ? row[typeCol] : undefined,
      options,
      correct: row[correctCol],
      timeLimit: timeCol >= 0 ? row[timeCol] : undefined,
      points: pointsCol >= 0 ? row[pointsCol] : undefined,
      image: imageCol >= 0 ? row[imageCol] : undefined,
      explanation: explanationCol >= 0 ? row[explanationCol] : undefined,
      selectAll: selectAllCol >= 0 ? row[selectAllCol] : undefined,
    });
  }

  return { title, description, raw };
}
