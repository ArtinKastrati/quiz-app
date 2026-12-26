/* Run with: npx tsx scripts/test-import.ts */
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { importCsv, importJson, importXlsx, ImportError } from "../lib/import";
import Papa from "papaparse";
import { quizToJson, quizToRows } from "../lib/export";
import { draftToPayload, rowsToDraft, validateDraft } from "../lib/quiz";
import { parseQuestionsText, TEXT_IMPORT_EXAMPLE } from "../lib/import/text";
import { computeAwards, liveBadges } from "../lib/awards";
import { AVATARS, AVATAR_NAMES, FIRST_AVATARS } from "../lib/avatars";
import { SPECIES } from "../components/avatar/species";
import { BACKGROUNDS, ITEMS, SLOTS, canWear, drawGift, earnsGift, encodeLook, itemKey, parseLook, plainLook, randomLook, rareItems } from "../lib/outfits";
import { answerKey, groupWritten, matchesWritten } from "../lib/written";
import { DEFAULT_LIMITS, gradeFor, limitsOk } from "../lib/grades";
import { hardQuestions, questionStats, reportTables, snapshotToPayload, type GameReport } from "../lib/report";
import { buildGradebook, gradebookBetween, gradebookTable, parseNames, parsePoints, type GradebookData } from "../lib/gradebook";
import { makeVersion, mixedOrder } from "../lib/versions";
import { scoreAttempt } from "../lib/attempt";
import { changeQuestionType, emptyQuestion } from "../lib/quiz";
import { friendlyError } from "../lib/errors";
import { correctIndexes, type LiveQuestion } from "../lib/live";
import type { QuestionRow } from "../lib/types";
import { festiveGreeting, isFestiveSeason, newYear } from "../lib/season";

let failed = 0;
function check(name: string, cond: boolean, extra?: unknown) {
  if (cond) console.log(`  ok   ${name}`);
  else {
    failed++;
    console.log(`  FAIL ${name}`, extra ?? "");
  }
}
function expectError(name: string, fn: () => unknown, match: RegExp) {
  try {
    fn();
    check(name, false, "no error thrown");
  } catch (e) {
    check(name, e instanceof ImportError && match.test((e as Error).message), (e as Error).message);
  }
}

console.log("JSON template");
const j = importJson(readFileSync("public/templates/quiz-template.json", "utf8"), "x");
check("title", j.draft.title === "Njohuri të përgjithshme");
check("6 questions", j.draft.questions.length === 6);
check("template multi answer", j.draft.questions[5].correct.join() === "0,2" && j.draft.questions[5].selectAll === true);
check("no warnings", j.warnings.length === 0, j.warnings);
check("valid draft", validateDraft(j.draft).valid);
check("q1 correct = Paris", j.draft.questions[0].options[j.draft.questions[0].correct[0]] === "Parisi");
check("q3 numeric option text match", j.draft.questions[2].options[j.draft.questions[2].correct[0]] === "7");
check("tf options", j.draft.questions[3].options.join() === "E vërtetë,E gabuar" && j.draft.questions[3].correct[0] === 0);
check("tf false", j.draft.questions[4].correct[0] === 1);

console.log("JSON variants");
const v = importJson(
  JSON.stringify([
    { question_text: "A?", options: [{ text: "x" }, { text: "y", correct: true }] },
    { text: "B?", choices: ["1", "2", "3"], correct_index: 2 },
    { question: "C?", type: "tf", answer: false },
    { question: "D?", options: ["p", "q"], correct_answer: "z" },
  ]),
  "Fallback",
);
check("fallback title", v.draft.title === "Fallback");
check("object options correct flag", v.draft.questions[0].correct[0] === 1);
check("correct_index", v.draft.questions[1].correct[0] === 2);
check("boolean tf", v.draft.questions[2].type === "true_false" && v.draft.questions[2].correct[0] === 1);
check("unmatched answer warns", v.draft.questions[3].correct.length === 0 && v.warnings.some((w) => w.includes('"z"')));
check("invalid draft blocked", !validateDraft(v.draft).valid);

console.log("JSON errors");

console.log("Albanian true/false");
const al = importCsv("question,type,correct_answer\nToka është e rrumbullakët,E vërtetë / E gabuar,E vërtetë\nHëna është yll,v/g,jo\n", "a");
check("albanian tf type + answers", al.draft.questions.every((q) => q.type === "true_false") && al.draft.questions[0].correct[0] === 0 && al.draft.questions[1].correct[0] === 1, al);
check("albanian tf no warnings", al.warnings.length === 0, al.warnings);

console.log("several correct answers");
const mj = importJson(
  JSON.stringify([
    { question: "Cilat janë numra çift?", options: ["1", "2", "3", "4"], correct_answers: ["2", "4"], select_all: true },
    { question: "Ngjyra?", options: [{ text: "e kuqe", correct: true }, { text: "tavolinë" }, { text: "blu", correct: true }] },
    { question: "Shkronja?", type: "multi_select", options: ["a", "b", "1"], correct: ["a", "b"] },
    { question: "Indekset", options: ["x", "y", "z"], correct_indexes: [2, 0] },
  ]),
  "M",
);
check("correct_answers list + select_all", mj.draft.questions[0].correct.join() === "1,3" && mj.draft.questions[0].selectAll === true, mj.draft.questions[0]);
check("several flagged options", mj.draft.questions[1].correct.join() === "0,2" && mj.draft.questions[1].selectAll === false, mj.draft.questions[1]);
check("multi_select type", mj.draft.questions[2].type === "multiple_choice" && mj.draft.questions[2].selectAll === true && mj.draft.questions[2].correct.join() === "0,1", mj.draft.questions[2]);
check("list of indexes", mj.draft.questions[3].correct.join() === "0,2", mj.draft.questions[3]);
check("multi drafts valid", validateDraft(mj.draft).valid, validateDraft(mj.draft));
const mp = draftToPayload(mj.draft);
check("payload lists every correct answer", mp[0].correct_answers.join() === "2,4" && mp[0].correct_answer === "2" && mp[0].select_all === true && mp[1].select_all === false, mp[0]);
const mc = importCsv(
  "question,option_1,option_2,option_3,option_4,correct_answer,select_all\n" +
    "Q1,Parisi,Roma,Berlini,Tirana,A;C,po\n" +
    "Q2,Parisi,Roma,Berlini,Tirana,Roma | Tirana,\n" +
    "Q3,1,2,3,4,\"1, 3\",\n" +
    "Q4,\"1,5\",2,3,4,\"1,5\",\n" +
    "Q5,a,b,c,d,A;X,\n",
  "C",
);
check("csv A;C + select_all column", mc.draft.questions[0].correct.join() === "0,2" && mc.draft.questions[0].selectAll === true, mc.draft.questions[0]);
check("csv texts with |", mc.draft.questions[1].correct.join() === "1,3" && mc.draft.questions[1].selectAll === false, mc.draft.questions[1]);
check("csv numbers with comma", mc.draft.questions[2].correct.join() === "0,2", mc.draft.questions[2]);
check("csv whole text wins over comma split", mc.draft.questions[3].correct.join() === "0", mc.draft.questions[3]);
check("csv unknown part warns", mc.draft.questions[4].correct.length === 0 && mc.warnings.some((w) => w.includes("A;X")), mc.warnings);
const allRight = { ...mj.draft, questions: [{ ...mj.draft.questions[0], correct: [0, 1, 2, 3] }] };
check("all options correct is rejected", !validateDraft(allRight).valid);

console.log("polls");
const pj = importJson(JSON.stringify({ questions: [{ question: "Stina?", type: "poll", options: ["Vera", "Dimri"], points: "double" }] }), "x");
check("json poll: no correct, no points, no warnings", pj.draft.questions[0].type === "poll" && pj.draft.questions[0].correct.length === 0 && pj.draft.questions[0].points === 0 && pj.warnings.length === 0, pj);
check("poll draft valid", validateDraft(pj.draft).valid, validateDraft(pj.draft));
const pp = draftToPayload(pj.draft)[0];
check("poll payload", pp.correct_answer === null && pp.correct_answers.length === 0 && pp.points === 0 && pp.select_all === false, pp);
const pc = importCsv("question,type,option_1,option_2,option_3,correct_answer\nÇfarë të pëlqen?,Sondazh,Futboll,Basketboll,Shah,\n", "x");
check("csv 'Sondazh' type", pc.draft.questions[0].type === "poll" && pc.draft.questions[0].options.length === 3 && pc.warnings.length === 0, pc);

console.log("explanations");
const ej = importJson(JSON.stringify({ questions: [{ question: "2 + 2?", options: ["3", "4"], correct_answer: "4", explanation: "  Sepse 2 + 2 = 4.  " }, { question: "Pa?", type: "true_false", correct_answer: "True", shpjegimi: "x".repeat(600) }] }), "x");
check("json explanation is read and trimmed", ej.draft.questions[0].explanation === "Sepse 2 + 2 = 4.", ej.draft.questions[0]);
check("Albanian key 'shpjegimi' works, long text shortened with a warning", ej.draft.questions[1].explanation.length === 500 && ej.warnings.some((w) => /shpjegimi/.test(w)), ej.warnings);
check("payload carries the explanation (null when empty)", draftToPayload(ej.draft)[0].explanation === "Sepse 2 + 2 = 4." && draftToPayload({ ...ej.draft, questions: [{ ...ej.draft.questions[0], explanation: " " }] })[0].explanation === null);
const ec = importCsv("question,option_1,option_2,correct_answer,shpjegimi\n2 + 2?,3,4,B,Sepse 2 + 2 = 4.\n", "x");
check("csv 'shpjegimi' column is not taken as an option", ec.draft.questions[0].explanation === "Sepse 2 + 2 = 4." && ec.draft.questions[0].options.length === 2, ec.draft.questions[0]);
const back = importJson(JSON.stringify(quizToJson(ej.draft)), "x");
check("explanation survives JSON download and re-import", back.draft.questions[0].explanation === "Sepse 2 + 2 = 4.", back.draft.questions[0]);

console.log("class awards");
{
  const P = (id: string, score: number) => ({ id, nickname: id, score });
  const players = [P("Ana", 2700), P("Ben", 2850), P("Cy", 3000), P("Dea", 800)];
  const ans = (player_id: string, question_index: number, is_correct: boolean | null, points: number, response_ms: number) => ({ player_id, question_index, is_correct, points, response_ms });
  const answers = [
    ans("Ana", 0, true, 900, 3000), ans("Ben", 0, true, 950, 1000), ans("Cy", 0, false, 0, 4000), ans("Dea", 0, true, 800, 2000),
    ans("Ana", 1, true, 900, 3000), ans("Ben", 1, true, 950, 1000), ans("Cy", 1, false, 0, 4000), ans("Dea", 1, false, 0, 2000),
    ans("Ana", 2, false, 0, 3000), ans("Ben", 2, false, 0, 1000), ans("Cy", 2, true, 1000, 500), ans("Dea", 2, false, 0, 2000),
    ans("Ana", 3, true, 900, 3000), ans("Ben", 3, true, 950, 1000), ans("Cy", 3, true, 2000, 800),
    ans("Ana", 4, null, 0, 100), // a poll answer never counts
  ];
  const awards = computeAwards(players, answers, 4);
  const who = (k: string) => awards.find((x) => x.key === k)?.player.id;
  check("sniper: most right answers, tie broken by score", who("sniper") === "Ben", awards);
  check("lightning: fastest average on right answers", who("lightning") === "Cy", awards);
  check("rocket: from 4th place to 1st", who("rocket") === "Cy" && awards.find((x) => x.key === "rocket")?.detail === "u ngjit 3 vende", awards);
  check("no fire without 3 right in a row", !who("fire"), awards);
  check("nobody wins more than two awards (Cy would also get the brain)", !who("brain") && awards.filter((x) => x.player.id === "Cy").length === 2, awards);
  // Ana takes sniper and lightning (4 right, fast) but never 3 in a row; Dea gets 3 in a row.
  const fire = computeAwards(
    players,
    [...[0, 1, 3, 4].map((q) => ans("Ana", q, true, 900, 500)), ...[0, 1, 2].map((q) => ans("Dea", q, true, 500, 2000))],
    5,
  );
  check("fire: three right in a row", fire.some((x) => x.key === "fire" && x.player.id === "Dea" && x.detail === "3 radhazi"), fire);
  check("no awards without scored answers", computeAwards(players, [ans("Ana", 0, null, 0, 100)], 1).length === 0);
  const badges = liveBadges({ rank: 1, streak: 4, fastest: true, climbed: 2 }).map((b) => b.emoji).join("");
  check("live badges: crown, fire, lightning, rocket", badges === "👑🔥⚡🚀", badges);
  check("no badges for an ordinary round", liveBadges({ rank: 3, streak: 1, fastest: false, climbed: 1 }).length === 0);
}

console.log("outfits + season");
{
  check("a plain animal stays a plain emoji", encodeLook(plainLook("🦊")) === "🦊");
  const look = { animal: "🐧", hat: "a", glasses: "5", neck: "0", bg: "3" };
  check("an outfit survives saving", encodeLook(look) === "🐧~a503" && JSON.stringify(parseLook("🐧~a503")) === JSON.stringify(look), parseLook("🐧~a503"));
  const sql = readFileSync("supabase/migrations/0014_more_characters.sql", "utf8");
  const inSql = [...sql.slice(sql.indexOf("select array["), sql.indexOf("];")).matchAll(/'([^']+)'/g)].map((m) => m[1]);
  check("the database knows the same characters", inSql.join() === AVATARS.join(), inSql);
  check("every character is drawn, named and unique", AVATARS.every((a) => SPECIES[a] && AVATAR_NAMES[a]) && new Set(AVATARS).size === AVATARS.length);
  check("every background is drawn", ITEMS.bg.every((i) => BACKGROUNDS[i.code]));
  check("random looks keep to the allowed characters", Array.from({ length: 200 }, () => randomLook([], false, Math.random, FIRST_AVATARS)).every((l) => FIRST_AVATARS.includes(l.animal)));
  check("unknown items are dropped", JSON.stringify(parseLook("🐧~zz!")) === JSON.stringify(plainLook("🐧")), parseLook("🐧~zz!"));
  check("item codes are unique in every slot", SLOTS.every((s) => new Set(ITEMS[s].map((i) => i.code)).size === ITEMS[s].length));
  check("rare items only once won", !canWear("hat", "8", [], true) && canWear("hat", "8", ["hat:8"], false));
  check("winter items only in season", canWear("hat", "1", [], true) && !canWear("hat", "1", [], false));
  const looks = Array.from({ length: 300 }, () => randomLook([], false));
  check("random outfits use only allowed items", looks.every((l) => SLOTS.every((s) => canWear(s, l[s], [], false))));
  const all = rareItems().map((r) => itemKey(r.slot, r.item.code));
  check("gifts never repeat and end when everything is won", drawGift(all) === null && itemKey(drawGift(all.slice(1))!.slot, drawGift(all.slice(1))!.item.code) === all[0]);
  check("a gift for every third right answer in a row", [1, 2, 3, 4, 6].map((s) => earnsGift(true, s)).join() === "false,false,true,false,true" && !earnsGift(false, 3));
  check("season: 1 December to 10 January", isFestiveSeason(new Date(2026, 11, 1)) && isFestiveSeason(new Date(2027, 0, 10)) && !isFestiveSeason(new Date(2027, 0, 11)) && !isFestiveSeason(new Date(2026, 10, 30)));
  check("greetings welcome the right year", newYear(new Date(2026, 11, 19)) === 2027 && festiveGreeting(new Date(2027, 0, 2)).includes("2027") && festiveGreeting(new Date(2026, 11, 19)) === "Gëzuar Festat!");
}

console.log("download round trip");
{
  const src = { ...mj.draft, title: "Rrumbullak, me presje", description: "Përshkrim" };
  src.questions = [...src.questions, ...j.draft.questions, ...pj.draft.questions];
  const strip = (d: typeof src) => d.questions.map((q) => ({ text: q.text, type: q.type, options: q.options, correct: q.correct, selectAll: q.selectAll, timeLimit: q.timeLimit, points: q.points, imageUrl: q.imageUrl }));
  const fromJson = importJson(JSON.stringify(quizToJson(src)), "x");
  check("json download imports back unchanged", JSON.stringify(strip(fromJson.draft)) === JSON.stringify(strip(src)) && fromJson.draft.title === src.title && fromJson.warnings.length === 0, fromJson.warnings);
  const fromCsv = importCsv(Papa.unparse(quizToRows(src)), "x");
  check("excel/csv download imports back unchanged", JSON.stringify(strip(fromCsv.draft)) === JSON.stringify(strip(src)) && fromCsv.draft.title === src.title && fromCsv.draft.description === "Përshkrim" && fromCsv.warnings.length === 0, { w: fromCsv.warnings, a: strip(fromCsv.draft)[0], b: strip(src)[0] });
}

console.log("question settings");
const st = importCsv(readFileSync("public/templates/quiz-template.csv", "utf8"), "S");
check("csv time_limit", st.draft.questions[0].timeLimit === 20 && st.draft.questions[2].timeLimit === null, st.draft.questions.map((q) => q.timeLimit));
check("csv points words", st.draft.questions[1].points === 2 && st.draft.questions[4].points === 0 && st.draft.questions[0].points === 1);
check("csv template no warnings", st.warnings.length === 0, st.warnings);
const sj = importJson(JSON.stringify({ questions: [
  { question: "I?", type: "true_false", correct: true, time_limit: "300", points: "triple", image_url: "ftp://x" },
  { question: "J?", type: "true_false", correct: true, timeLimit: 15, points: 2, image: "https://example.com/a.png" },
] }), "x");
check("json clamps time", sj.draft.questions[0].timeLimit === 240 && sj.warnings.some((w) => /240/.test(w)), sj.warnings);
check("json bad points warns", sj.draft.questions[0].points === 1 && sj.warnings.some((w) => /triple/.test(w)));
check("json bad image skipped", sj.draft.questions[0].imageUrl === "" && sj.warnings.some((w) => /foto/.test(w)));
check("json aliases", sj.draft.questions[1].timeLimit === 15 && sj.draft.questions[1].points === 2 && sj.draft.questions[1].imageUrl === "https://example.com/a.png");

expectError("bad json", () => importJson("{oops", "x"), /JSON i vlefshëm/);
expectError("no questions key", () => importJson('{"title":"t"}', "x"), /questions/);
expectError("empty questions", () => importJson('{"questions":[]}', "x"), /asnjë pyetje/);
expectError("question not object", () => importJson('{"questions":[1]}', "x"), /duhet të jetë objekt/);

console.log("CSV template");
const c = importCsv(readFileSync("public/templates/quiz-template.csv", "utf8"), "My CSV");
check("6 questions", c.draft.questions.length === 6);
check("csv template multi answer", c.draft.questions[5].correct.join() === "0,2" && c.draft.questions[5].selectAll === true, c.draft.questions[5]);
check("no warnings", c.warnings.length === 0, c.warnings);
check("valid", validateDraft(c.draft).valid, validateDraft(c.draft));
check("letter answer B -> Mars", c.draft.questions[1].options[c.draft.questions[1].correct[0]] === "Marsi");
check("3 options when 4th empty", c.draft.questions[1].options.length === 3);
check("tf", c.draft.questions[4].type === "true_false" && c.draft.questions[4].correct[0] === 1);

console.log("CSV variants / errors");
const c2 = importCsv(
  "\uFEFFQuiz Title;Question Text;Options;Answer\nCapitals;Capital of Spain?;Lisbon|Madrid|Rome;madrid\n;Is water wet?;;yes\n;;;\n",
  "fallback",
);
check("semicolon delimiter + BOM", c2.draft.questions.length === 2, c2);
check("title column", c2.draft.title === "Capitals");
check("pipe options, case-insensitive answer", c2.draft.questions[0].correct[0] === 1 && c2.draft.questions[0].options.length === 3);
check("inferred tf from empty options", c2.draft.questions[1].type === "true_false" && c2.draft.questions[1].correct[0] === 0);
const c3 = importCsv("question,a,b,c,correct\nPick 2,1,2,3,2\nPick C,x,y,z,C\nBad,x,y,z,G\n", "f");
check("a/b/c headers + number text match", c3.draft.questions[0].options[c3.draft.questions[0].correct[0]] === "2");
check("letter C", c3.draft.questions[1].correct[0] === 2);
check("G out of range warns", c3.draft.questions[2].correct.length === 0 && c3.warnings.length === 1, c3.warnings);
expectError("missing question column", () => importCsv("foo,bar\n1,2\n", "x"), /question/);
expectError("missing correct column", () => importCsv("question,option_1,option_2\nQ,a,b\n", "x"), /correct_answer/);
expectError("header only", () => importCsv("question,option_1,correct_answer\n", "x"), /asnjë pyetje/);
expectError("empty csv", () => importCsv("", "x"), /bosh/);

console.log("XLSX");
(async () => {
  const rows = [
    ["question", "type", "option_1", "option_2", "option_3", "option_4", "correct_answer"],
    ["What is 2+2?", "Multiple Choice", 3, 4, 5, "", 4],
    ["Earth is flat.", "True/False", "", "", "", "", false],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  const buf: Buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  const x = await importXlsx(ab, "Sheet quiz");
  check("2 questions", x.draft.questions.length === 2, x);
  check("numeric cells", x.draft.questions[0].options.join() === "3,4,5" && x.draft.questions[0].correct[0] === 1);
  check("bool cell false", x.draft.questions[1].type === "true_false" && x.draft.questions[1].correct[0] === 1, x.draft.questions[1]);
  check("valid", validateDraft(x.draft).valid);
  try {
    await importXlsx(new TextEncoder().encode("not a workbook at all").buffer as ArrayBuffer, "x");
    check("garbage xlsx rejected", false);
  } catch (e) {
    check("garbage xlsx rejected", e instanceof ImportError, (e as Error).message);
  }
  console.log("Text paste");
  {
    const ex = parseQuestionsText(TEXT_IMPORT_EXAMPLE);
    check("example: 5 questions, no errors", ex.questions.length === 5 && ex.questions[4].type === "ordering" && ex.questions[4].options.join() === "Merkuri,Venusi,Toka" && ex.questions[3].type === "short_answer" && ex.questions[3].options.join() === "Prishtina,Prishtinë" && ex.errors.length === 0, ex);
    check("example q1 options + correct", ex.questions[0].text === "Cili planet quhet Planeti i Kuq?" && ex.questions[0].options.join("|") === "Venusi|Marsi|Jupiteri" && ex.questions[0].correct.join() === "1", ex.questions[0]);
    check("example q2 true/false from answer line", ex.questions[1].type === "true_false" && ex.questions[1].correct.join() === "0", ex.questions[1]);
    check("example q3 pick all", ex.questions[2].correct.join() === "0,2" && ex.questions[2].selectAll === true, ex.questions[2]);
    const t = parseQuestionsText(`Pyetja 1: Sa është 2+2?
A. 3
B. 4
C. 5
Përgjigja: B

Q2) Kryeqyteti i Shqipërisë? [x2]
- Durrës
- Tiranë *
- Vlorë

3. Toka është e sheshtë.
E vërtetë
*E gabuar

4. Ngjyra e preferuar? [sondazh]
Kuqe
Blu

5. Pa përgjigje të saktë
a) Po
b) Jo

6. Vetëm një përgjigje
*a) Po

7) Cilat janë numra çift?
a) 2 (e saktë)
b) 3
c) 4 ✓
Përgjigja: a, c`);
    check("7 blocks: 5 questions, 2 errors", t.questions.length === 5 && t.errors.length === 2, t);
    check("answer line by letter + prefixes stripped", t.questions[0].text === "Sa është 2+2?" && t.questions[0].options.join("|") === "3|4|5" && t.questions[0].correct.join() === "1", t.questions[0]);
    check("trailing * and [x2]", t.questions[1].text === "Kryeqyteti i Shqipërisë?" && t.questions[1].correct.join() === "1" && t.questions[1].points === 2, t.questions[1]);
    check("true/false with marked option", t.questions[2].type === "true_false" && t.questions[2].correct.join() === "1", t.questions[2]);
    check("poll", t.questions[3].type === "poll" && t.questions[3].correct.length === 0 && t.questions[3].points === 0, t.questions[3]);
    check("several correct, any one", t.questions[4].correct.join() === "0,2" && t.questions[4].selectAll === false && t.questions[4].options.join("|") === "2|3|4", t.questions[4]);
    check("errors name the blocks", /Blloku 5/.test(t.errors[0]) && /Blloku 6/.test(t.errors[1]), t.errors);
    check("pasted questions are valid drafts", validateDraft({ title: "x", description: "", questions: t.questions }).valid);
    check("windows line endings + extra blank lines", parseQuestionsText("A?\r\n*a) x\r\nb) y\r\n\r\n\r\n\r\nB?\r\na) x\r\n*b) y").questions.length === 2);
    check("too many options rejected", parseQuestionsText("A?\n*1\n2\n3\n4\n5\n6\n7").errors.length === 1);
    check("empty text", parseQuestionsText("   \n\n ").questions.length === 0);
  }

  console.log("Written answers");
  {
    for (const [a, b] of [["  Prishtinë. ", "prishtine"], ["Çelësi", "CELESI"], ["x = 5", "x=5"], ["3,5", "3.5"], ["print( “A” )", 'print("a")']])
      check(`"${a}" matches "${b}"`, matchesWritten(a, [b]), [answerKey(a), answerKey(b)]);
    check("blank never matches, others differ", !matchesWritten("  ", [""]) && !matchesWritten("Tirana", ["Durrësi"]) && answerKey("!") === "!");
    const groups = groupWritten([{ text: "Tirana", is_correct: true }, { text: "durresi", is_correct: false }, { text: "Durrësi", is_correct: false }, { text: null, is_correct: null }]);
    check("answers grouped, right ones first", groups.length === 2 && groups[0].right && groups[1].count === 2, groups);

    const t = parseQuestionsText("Kryeqyteti?\nPërgjigja: Prishtina; Prishtinë; Pristina\n\nDielli është yll.\nPërgjigja: E vërtetë");
    check("pasted: only an answer line", t.questions[0]?.type === "short_answer" && t.questions[0].options.join() === "Prishtina,Prishtinë,Pristina" && t.questions[1].type === "true_false", t);
    const csv = importCsv("question,type,correct_answer\nKryeqyteti?,short_answer,Prishtina;Pristina", "a.csv").draft;
    check("csv", csv.questions[0].type === "short_answer" && csv.questions[0].options.length === 2, csv.questions);
    const json = importJson(JSON.stringify({ title: "T", questions: [{ question: "7?", type: "short_answer", options: ["7", "shtatë"] }] }), "a.json").draft;
    check("json, and it is a valid draft", validateDraft(json).valid && json.questions[0].options.length === 2, json);
    const payload = draftToPayload(json);
    check("every accepted answer is saved as correct", payload[0].correct_answers?.join() === "7,shtatë" && payload[0].correct_answer === "7", payload);
    const rows = payload.map((q, i) => ({ ...q, id: String(i), position: i })) as unknown as QuestionRow[];
    const back = importJson(JSON.stringify(quizToJson(json)), "b.json").draft;
    check("export and import again", back.questions[0].type === "short_answer" && back.questions[0].options.join() === "7,shtatë", back.questions);
    const a = scoreAttempt("q", rows, [[]], ["Shtate"]);
    check("solo score", a.items[0].isCorrect && a.score === 1, a);

    const mc = { ...emptyQuestion("multiple_choice"), text: "q", options: ["A", "B", "", ""], correct: [1] };
    const written = changeQuestionType(mc, "short_answer");
    const again = changeQuestionType(written, "multiple_choice");
    check("switching keeps the right answer", written.options.join() === "B" && again.options[0] === "B" && again.correct.join() === "0" && again.options.length === 4, [written, again]);
    check("switching to true/false", changeQuestionType(written, "true_false").options.length === 2);
    check("missing migration is explained", /0015/.test(friendlyError({ message: 'new row for relation "questions" violates check constraint "questions_question_type_check"' }, "x")) && /0015/.test(friendlyError({ message: "Could not find the function public.host_set_test_mode(p_enabled, p_game_id) in the schema cache" }, "x")));
  }

  console.log("Ordering questions");
  {
    const steps = ["x = 5", "if x > 3:", "    x = 0", "x = 0"];
    const q = { ...emptyQuestion("ordering"), text: "Rendit", options: [...steps] };
    const draft = { title: "T", description: "", questions: [q] };
    check("valid, and steps may differ by indentation", validateDraft(draft).valid, validateDraft(draft));
    check("the same step twice is refused", !validateDraft({ ...draft, questions: [{ ...q, options: ["a", "a "] }] }).valid);
    const payload = draftToPayload(draft);
    check("saved in the right order with indentation", payload[0].correct_answers.join("|") === steps.join("|") && payload[0].options.join("|") === steps.join("|") && !payload[0].select_all, payload);
    const json = importJson(JSON.stringify(quizToJson(draft)), "a.json");
    check("json there and back", json.draft.questions[0].type === "ordering" && json.draft.questions[0].options.join("|") === steps.join("|") && json.warnings.length === 0, json);
    const csv = importCsv("question,type,option_1,option_2,option_3,correct_answer\nRendit,renditje,dy,tre,nje,C;A;B\nRendit,ordering,a,b,c,\nRendit,ordering,,,,x;y;z", "a.csv");
    check("csv: listed order, or the order the answer names", csv.draft.questions.map((x) => x.options.join("")).join() === "njedytre,abc,xyz" && csv.warnings.length === 0, [csv.draft.questions, csv.warnings]);
    const row = { ...payload[0], id: "1", position: 0, options: [2, 0, 3, 1].map((i) => steps[i]) } as unknown as QuestionRow;
    check("solo: right and wrong order", scoreAttempt("q", [row], [[1, 3, 0, 2]]).score === 1 && scoreAttempt("q", [row], [[0, 1, 2, 3]]).score === 0 && scoreAttempt("q", [row], [[1, 3, 0]]).score === 0);
    let mixed = true;
    for (let i = 0; i < 200; i++) {
      const o = mixedOrder(2 + (i % 5), `s${i}`);
      mixed &&= o.some((x, n) => x !== n) && [...o].sort().every((x, n) => x === n);
    }
    check("mixing never gives the answer away", mixed);
    const printed = [0, 1, 2, 3].map((v) => makeVersion(draft, v).questions[0]);
    check("printed versions are mixed and the key fits", printed.every((p) => p.options.join("|") !== steps.join("|") && p.correct.map((i) => p.options[i]).join("|") === steps.join("|")), printed);
    const back = rowsToDraft({ title: "T", description: "" }, [{ ...payload[0], id: "1", position: 0 } as unknown as QuestionRow]);
    check("opens in the editor in the right order", back.questions[0].options.join("|") === steps.join("|") && back.questions[0].correct.length === 0);
    const mc = changeQuestionType(q, "multiple_choice");
    check("switching type keeps the options", mc.options.join("|") === steps.join("|") && mc.correct.length === 0 && changeQuestionType(mc, "ordering").options.length === 4);
    const live = { text: "Rendit", type: "ordering", options: ["b", "c", "a"], corrects: ["a", "b", "c"], points: 1 } as unknown as LiveQuestion;
    check("live: the right order as indexes", correctIndexes(live).join() === "2,0,1");
    check("revision quiz is back in order", snapshotToPayload([live], [0])[0].options.join() === "a,b,c");
    const report = {
      game: { questions_played: 1 },
      questions: [{ index: 0, text: "Rendit", type: "ordering", options: ["b", "c", "a"], correct: "a", corrects: ["a", "b", "c"], select_all: false }],
      players: [{ id: "p", nickname: "Ana", score: 0, rank: 1, correct: 0, answered: 1, avg_ms: 1 }],
      answers: [{ player_id: "p", question_index: 0, option_index: 2, option_indexes: [2, 1, 0], is_correct: false, points: 0, response_ms: 1 }],
    } as unknown as GameReport;
    check("report: right items per place", questionStats(report)[0].inPlace.join() === "1,0,0", questionStats(report));
    check("report export shows both orders", JSON.stringify(reportTables(report)).includes("a → b → c") && JSON.stringify(reportTables(report)).includes("3. a → 2. c → 1. b"));
    check("missing 0018 is explained", /0018/.test(friendlyError({ message: "Could not find the function public.host_revote(p_game_id, p_index) in the schema cache" }, "x")));
  }

  console.log("Grades and revision");
  {
    check("grade limits", [0, 39, 40, 55, 70, 85, 100].map((p) => gradeFor(p)).join("") === "1123455");
    check("limits must rise", limitsOk([...DEFAULT_LIMITS]) && !limitsOk([40, 40, 70, 85]) && !limitsOk([0, 1, 2, 3]) && !limitsOk([40, 55, 70, 101]));
    const base = { correct: "a", corrects: ["a"], select_all: false };
    const report = {
      game: { id: "g", quiz_id: null, quiz_title: "T", code: "1", status: "finished", mode: "live", time_limit: 20, created_at: "2026-01-01T00:00:00Z", finished_at: null, questions_played: 3 },
      questions: [
        { index: 0, text: "easy", type: "multiple_choice", options: ["a", "b"], ...base },
        { index: 1, text: "written", type: "short_answer", options: ["a"], ...base },
        { index: 2, text: "poll", type: "poll", options: ["a", "b"], correct: null, corrects: [], select_all: false },
      ],
      players: [{ id: "p", nickname: "Ana", score: 1000, rank: 1, correct: 1, answered: 3, avg_ms: 1000 }],
      answers: [
        { player_id: "p", question_index: 0, option_index: 0, is_correct: true, points: 1000, response_ms: 1 },
        { player_id: "p", question_index: 1, option_index: -1, text: "z", is_correct: false, points: 0, response_ms: 1 },
        { player_id: "p", question_index: 2, option_index: 0, is_correct: null, points: 0, response_ms: 1 },
      ],
    } as unknown as GameReport;
    check("hard questions leave out polls", hardQuestions(report).join() === "1");
    const tables = reportTables(report);
    const flat = JSON.stringify(tables);
    check("export has the grade and the written text", flat.includes("Nota") && flat.includes("z ✗"), tables);
    const revision = snapshotToPayload([{ text: "written", type: "short_answer", options: ["a", "b"], correct: "a", corrects: ["a", "b"], points: 2, time_limit: 30 }] as unknown as LiveQuestion[], [0]);
    check("revision quiz keeps the question", revision.length === 1 && revision[0].correct_answers?.length === 2 && revision[0].points === 2 && revision[0].time_limit === 30, revision);
  }

  console.log("Classes");
  {
    check("pasted names", parseNames("1. Ana Krasniqi\r\n2)  Beni   Hoxha\n\n3\tCufi\nDea").join("|") === "Ana Krasniqi|Beni Hoxha|Cufi|Dea", parseNames("3\tCufi"));
    const game = (id: string, day: string, scored: number, open = false) => ({ id, quiz_title: id, created_at: `2026-01-${day}T10:00:00Z`, mode: "live" as const, open, scored });
    const data: GradebookData = {
      id: "c", name: "7/2",
      students: [{ id: "a", name: "Ana", created_at: "2026-01-01T00:00:00Z" }, { id: "b", name: "Beni", created_at: "2026-01-06T00:00:00Z" }, { id: "d", name: "Dea", created_at: "2026-01-01T00:00:00Z" }],
      games: [game("g1", "05", 4), game("g2", "10", 2), game("poll", "11", 0), game("now", "12", 3, true)],
      results: [
        { student_id: "a", game_id: "g1", correct: 4, finished: true }, { student_id: "a", game_id: "g2", correct: 1, finished: true },
        { student_id: "b", game_id: "g2", correct: 2, finished: true }, { student_id: "a", game_id: "now", correct: 0, finished: false },
      ],
    };
    const book = buildGradebook(data);
    check("quizzes without a result are left out", book.games.map((g) => g.id).join() === "g1,g2,now", book.games);
    check("average skips absences and open quizzes", book.rows.map((r) => r.average).join() === "75,100,", book.rows);
    check("absent, added later and open are told apart", book.rows[1].cells.map((c) => c.state).join() === "new,played,open" && book.rows[2].missed === 2, book.rows);
    check("class averages", book.gameAverages.join() === "100,75," && book.average === 88, book);
    const ids = (from: string, to: string) => gradebookBetween(data, from, to).games.map((g) => g.id).join();
    check("filter by dates includes both days", ids("2026-01-05", "2026-01-10") === "g1,g2" && ids("2026-01-10", "") === "g2,poll,now" && ids("", "") === "g1,g2,poll,now");
    const table = gradebookTable(data);
    check("spreadsheet", table.length === 4 && table[1].join() === "Ana,5,2,,75,4,0,0" && table[3].join() === "Dea,mungoi,mungoi,,,,2,0", table);
    const mark = (student_id: string, where: { game_id?: string; test_id?: string }, points: number | null, max_points: number | null = null, excused = false) => ({ student_id, game_id: null, test_id: null, points, max_points, excused, ...where });
    const marked: GradebookData = {
      ...data,
      tests: [{ id: "t1", title: "Me letër", held_on: "2026-01-07", max_points: 20 }],
      marks: [mark("d", { game_id: "g1" }, 7.5, 10), mark("d", { game_id: "g2" }, null, null, true), mark("a", { game_id: "g2" }, 9, 10), mark("a", { test_id: "t1" }, 10), mark("d", { test_id: "t1" }, null)],
    };
    const mb = buildGradebook(marked);
    check("paper tests sit among the quizzes by date", mb.games.map((g) => g.id).join() === "g1,t1,g2,now", mb.games);
    check("a make-up counts, also over the quiz's own result", mb.rows[2].cells[0].pct === 75 && mb.rows[0].cells.map((c) => c.pct).join() === "100,50,90,", mb.rows);
    check("excused and plain absences are told apart", mb.rows[2].cells.map((c) => c.state).join() === "played,missed,excused,open" && mb.rows[2].missed === 2 && mb.rows[2].excused === 1, mb.rows[2]);
    check("no mark in a paper test is not an absence", mb.rows[1].cells[1].state === "new" && mb.rows[1].missed === 0, mb.rows[1]);
    check("dates filter paper tests too", gradebookBetween(marked, "2026-01-08", "").tests?.length === 0 && gradebookBetween(marked, "2026-01-07", "2026-01-07").tests?.length === 1);
    check("excused in the spreadsheet", gradebookTable(marked)[3].join() === "Dea,4,mungoi,me arsye,,75,4,2,1", gradebookTable(marked)[3]);
    check("points as teachers write them", [" 7,5 ", "7.25", "0", "", "abc", "-1", "1e3"].map((x) => String(parsePoints(x))).join() === "7.5,7.25,0,null,NaN,NaN,NaN");
    check("missing 0017 is explained", ["save_class_test(p_class_id)", "delete_class_test(p_test_id)", "set_class_mark(p_game_id)"].every((fn) => /0017/.test(friendlyError({ message: `Could not find the function public.${fn} in the schema cache` }, "x"))));
    check("missing 0016 is explained", ["Could not find the table 'public.classes' in the schema cache", "Could not find the function public.save_class(p_class_id, p_name, p_students) in the schema cache"].every((message) => /0016/.test(friendlyError({ message }, "x"))));
  }

  console.log("Printed versions");
  {
    const make = () => {
      const qs = Array.from({ length: 8 }, (_, i) => ({ ...emptyQuestion("multiple_choice"), text: `q${i}`, options: ["a", "b", "c", "d"].map((o) => o + i), correct: [i % 4, (i + 1) % 4].slice(0, 1 + (i % 2)) }));
      const fixed = { ...emptyQuestion("multiple_choice"), text: "fixed", options: ["x", "y", "Të gjitha më sipër"], correct: [2] };
      const tf = { ...emptyQuestion("true_false"), text: "tf", correct: [1] };
      return { title: "T", description: "", questions: [...qs, fixed, tf] };
    };
    const quiz = make();
    const right = (d: ReturnType<typeof make>) => d.questions.map((q) => `${q.text}:${q.correct.map((i) => q.options[i]).sort().join("+")}`).sort().join("|");
    const shape = (d: ReturnType<typeof make>) => d.questions.map((q) => q.text + q.options.join("")).join("|");
    const v = [0, 1, 2, 3].map((n) => makeVersion(quiz, n));
    check("version A is the quiz as written", shape(v[0]) === shape(quiz));
    check("all versions differ", new Set(v.map(shape)).size === 4);
    check("the right answers move along", v.every((d) => right(d) === right(quiz)), v.map(right));
    check("printing again gives the same versions", v.every((d, n) => shape(d) === shape(makeVersion(make(), n))));
    check("'all of the above' and true/false stay in place", v.every((d) => d.questions.find((q) => q.text === "fixed")!.options[2].startsWith("Të gjitha") && d.questions.find((q) => q.text === "tf")!.options.join() === quiz.questions[9].options.join()));
  }

  console.log(failed ? `\n${failed} FAILED` : "\nAll import tests passed");
  process.exit(failed ? 1 : 0);
})();
