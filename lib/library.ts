/** The public library (migration 0013). Keys match the checks in the database. */
export const SUBJECTS = [
  ["matematike", "Matematikë"],
  ["shqip", "Gjuhë shqipe"],
  ["anglisht", "Anglisht"],
  ["gjuhe", "Gjuhë të tjera"],
  ["histori", "Histori"],
  ["gjeografi", "Gjeografi"],
  ["biologji", "Biologji"],
  ["fizike", "Fizikë"],
  ["kimi", "Kimi"],
  ["informatike", "Informatikë"],
  ["qytetari", "Qytetari"],
  ["arte", "Arte dhe muzikë"],
  ["sport", "Edukim fizik"],
  ["tjeter", "Tjetër"],
] as const;

export const LEVELS = [
  ["1-5", "Klasa 1–5"],
  ["6-9", "Klasa 6–9"],
  ["10-12", "Klasa 10–12"],
  ["uni", "Universitet"],
] as const;

export const subjectLabel = (key: string) => SUBJECTS.find(([k]) => k === key)?.[1] ?? "Tjetër";
export const levelLabel = (key: string | null) => LEVELS.find(([k]) => k === key)?.[1] ?? "Për çdo klasë";
export const usesLabel = (n: number) => (n === 0 ? "I ri në bibliotekë" : n === 1 ? "E përdor 1 mësues" : `E përdorin ${n} mësues`);

/** The last search, so "Biblioteka publike" above a quiz leads back to it. */
export const LIBRARY_QUERY_KEY = "quizzo-library-query";

export interface PublicQuiz {
  id: string;
  title: string;
  description: string;
  tags: string[];
  author: string;
  subject: string;
  level: string | null;
  published_at: string;
  question_count: number;
  /** How many other teachers made a copy. */
  uses: number;
  mine: boolean;
}

/** The library state of one of the teacher's own quizzes. */
export interface Publication {
  active: boolean;
  author_name: string;
  subject: string;
  level: string | null;
  /** Taken out of the library after several reports. */
  hidden: boolean;
}

export type LibrarySort = "popular" | "new";

export interface LibraryFilters {
  search: string;
  subject: string | null;
  level: string | null;
  sort: LibrarySort;
}

/** Filters live in the address, so "back" from a quiz returns to the same list. */
export function readFilters(params: URLSearchParams): LibraryFilters {
  const pick = (list: readonly (readonly [string, string])[], value: string | null) => (list.some(([k]) => k === value) ? value : null);
  return {
    search: (params.get("q") ?? "").slice(0, 80),
    subject: pick(SUBJECTS, params.get("lenda")),
    level: pick(LEVELS, params.get("klasa")),
    sort: params.get("rendit") === "te-rejat" ? "new" : "popular",
  };
}

export function writeFilters(f: LibraryFilters): string {
  const p = new URLSearchParams();
  if (f.search.trim()) p.set("q", f.search.trim());
  if (f.subject) p.set("lenda", f.subject);
  if (f.level) p.set("klasa", f.level);
  if (f.sort === "new") p.set("rendit", "te-rejat");
  return p.size ? `?${p}` : "";
}
