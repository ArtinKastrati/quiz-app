import Papa from "papaparse";
import { parseJsonQuiz } from "./json";
import { ImportError, normalizeQuestions, type RawQuestion } from "./normalize";
import { parseTable } from "./table";
import type { QuizDraft } from "../types";

export { ImportError } from "./normalize";

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
export const ACCEPTED_EXTENSIONS = [".json", ".csv", ".xlsx"] as const;

export interface ImportResult {
  draft: QuizDraft;
  warnings: string[];
  format: "json" | "csv" | "xlsx";
}

function finish(
  parsed: { title?: string; description?: string; raw: RawQuestion[] },
  fallbackTitle: string,
  format: ImportResult["format"],
): ImportResult {
  const { questions, warnings } = normalizeQuestions(parsed.raw);
  return {
    format,
    warnings,
    draft: {
      title: (parsed.title?.trim() || fallbackTitle).slice(0, 200),
      description: (parsed.description ?? "").trim().slice(0, 2000),
      questions,
    },
  };
}

export function importJson(text: string, fallbackTitle: string) {
  return finish(parseJsonQuiz(text), fallbackTitle, "json");
}

export function importCsv(text: string, fallbackTitle: string) {
  const result = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
  const fatal = result.errors.find((e) => e.type === "Quotes");
  if (fatal) {
    throw new ImportError(`Skedari CSV nuk u lexua (rreshti ${(fatal.row ?? 0) + 1}): ${fatal.message}`);
  }
  return finish(parseTable(result.data), fallbackTitle, "csv");
}

export async function importXlsx(buffer: ArrayBuffer, fallbackTitle: string) {
  const XLSX = await import("xlsx");
  let workbook;
  try {
    workbook = XLSX.read(buffer, { type: "array" });
  } catch {
    throw new ImportError("Skedari Excel nuk u lexua. Sigurohu që është një skedar i vlefshëm .xlsx.");
  }
  const sheetName = workbook.SheetNames.find((name) => {
    const ref = workbook.Sheets[name]?.["!ref"];
    return Boolean(ref);
  });
  if (!sheetName) throw new ImportError("Skedari Excel nuk ka të dhëna.");
  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    defval: "",
    raw: false,
    blankrows: false,
  });
  return finish(parseTable(rows), fallbackTitle, "xlsx");
}

/** Read a user-selected file and convert it to the internal quiz structure. */
export async function importQuizFile(file: File): Promise<ImportResult> {
  const name = file.name.toLowerCase();
  const ext = name.slice(name.lastIndexOf("."));
  if (!ACCEPTED_EXTENSIONS.includes(ext as (typeof ACCEPTED_EXTENSIONS)[number])) {
    throw new ImportError("Ky lloj skedari nuk pranohet. Ngarko një skedar .json, .csv ose .xlsx.");
  }
  if (file.size === 0) throw new ImportError("Skedari është bosh.");
  if (file.size > MAX_FILE_SIZE) throw new ImportError("Skedari është më i madh se 5 MB.");

  const fallbackTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || "Kuiz i importuar";

  if (ext === ".json") return importJson(await file.text(), fallbackTitle);
  if (ext === ".csv") return importCsv(await file.text(), fallbackTitle);
  return importXlsx(await file.arrayBuffer(), fallbackTitle);
}

/** Build and download an .xlsx template in the browser. */
export async function downloadXlsxTemplate() {
  const XLSX = await import("xlsx");
  const rows = [
    ["question", "type", "option_1", "option_2", "option_3", "option_4", "correct_answer", "time_limit", "points", "image_url", "select_all", "explanation"],
    ["Cili është kryeqyteti i Francës?", "multiple_choice", "Berlini", "Madridi", "Parisi", "Roma", "Parisi", 20, "standard", "", "", "Parisi është kryeqyteti i Francës që nga shekulli X."],
    ["Cili planet quhet Planeti i Kuq?", "multiple_choice", "Venusi", "Marsi", "Jupiteri", "", "B", 30, "double", "", "", "Ngjyra e kuqe vjen nga oksidi i hekurit në sipërfaqen e tij."],
    ["Oqeani Paqësor është oqeani më i madh në Tokë.", "true_false", "", "", "", "", "E vërtetë", "", "", "", "", ""],
    ["Cilët nga këta janë numra çift?", "multiple_choice", "2", "3", "4", "5", "A;C", "", "", "", "po", ""],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [{ wch: 45 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 11 }, { wch: 10 }, { wch: 30 }, { wch: 11 }, { wch: 50 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Pyetjet");
  XLSX.writeFile(wb, "shabllon-kuizi.xlsx");
}
