/* Run with: npx tsx scripts/test-import.ts */
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { importCsv, importJson, importXlsx, ImportError } from "../lib/import";
import { validateDraft } from "../lib/quiz";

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
check("5 questions", j.draft.questions.length === 5);
check("no warnings", j.warnings.length === 0, j.warnings);
check("valid draft", validateDraft(j.draft).valid);
check("q1 correct = Paris", j.draft.questions[0].options[j.draft.questions[0].correctIndex!] === "Parisi");
check("q3 numeric option text match", j.draft.questions[2].options[j.draft.questions[2].correctIndex!] === "7");
check("tf options", j.draft.questions[3].options.join() === "E vërtetë,E gabuar" && j.draft.questions[3].correctIndex === 0);
check("tf false", j.draft.questions[4].correctIndex === 1);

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
check("object options correct flag", v.draft.questions[0].correctIndex === 1);
check("correct_index", v.draft.questions[1].correctIndex === 2);
check("boolean tf", v.draft.questions[2].type === "true_false" && v.draft.questions[2].correctIndex === 1);
check("unmatched answer warns", v.draft.questions[3].correctIndex === null && v.warnings.some((w) => w.includes('"z"')));
check("invalid draft blocked", !validateDraft(v.draft).valid);

console.log("JSON errors");

console.log("Albanian true/false");
const al = importCsv("question,type,correct_answer\nToka është e rrumbullakët,E vërtetë / E gabuar,E vërtetë\nHëna është yll,v/g,jo\n", "a");
check("albanian tf type + answers", al.draft.questions.every((q) => q.type === "true_false") && al.draft.questions[0].correctIndex === 0 && al.draft.questions[1].correctIndex === 1, al);
check("albanian tf no warnings", al.warnings.length === 0, al.warnings);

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
check("5 questions", c.draft.questions.length === 5);
check("no warnings", c.warnings.length === 0, c.warnings);
check("valid", validateDraft(c.draft).valid, validateDraft(c.draft));
check("letter answer B -> Mars", c.draft.questions[1].options[c.draft.questions[1].correctIndex!] === "Marsi");
check("3 options when 4th empty", c.draft.questions[1].options.length === 3);
check("tf", c.draft.questions[4].type === "true_false" && c.draft.questions[4].correctIndex === 1);

console.log("CSV variants / errors");
const c2 = importCsv(
  "\uFEFFQuiz Title;Question Text;Options;Answer\nCapitals;Capital of Spain?;Lisbon|Madrid|Rome;madrid\n;Is water wet?;;yes\n;;;\n",
  "fallback",
);
check("semicolon delimiter + BOM", c2.draft.questions.length === 2, c2);
check("title column", c2.draft.title === "Capitals");
check("pipe options, case-insensitive answer", c2.draft.questions[0].correctIndex === 1 && c2.draft.questions[0].options.length === 3);
check("inferred tf from empty options", c2.draft.questions[1].type === "true_false" && c2.draft.questions[1].correctIndex === 0);
const c3 = importCsv("question,a,b,c,correct\nPick 2,1,2,3,2\nPick C,x,y,z,C\nBad,x,y,z,G\n", "f");
check("a/b/c headers + number text match", c3.draft.questions[0].options[c3.draft.questions[0].correctIndex!] === "2");
check("letter C", c3.draft.questions[1].correctIndex === 2);
check("G out of range warns", c3.draft.questions[2].correctIndex === null && c3.warnings.length === 1, c3.warnings);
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
  check("numeric cells", x.draft.questions[0].options.join() === "3,4,5" && x.draft.questions[0].correctIndex === 1);
  check("bool cell false", x.draft.questions[1].type === "true_false" && x.draft.questions[1].correctIndex === 1, x.draft.questions[1]);
  check("valid", validateDraft(x.draft).valid);
  try {
    await importXlsx(new TextEncoder().encode("not a workbook at all").buffer as ArrayBuffer, "x");
    check("garbage xlsx rejected", false);
  } catch (e) {
    check("garbage xlsx rejected", e instanceof ImportError, (e as Error).message);
  }
  console.log(failed ? `\n${failed} FAILED` : "\nAll import tests passed");
  process.exit(failed ? 1 : 0);
})();
