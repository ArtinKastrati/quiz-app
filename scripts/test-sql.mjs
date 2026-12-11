// Runs the migration in an in-memory Postgres (PGlite) with a stub `auth` schema
// and checks the save_quiz function, constraints and Row Level Security.
// Usage: npm run test:sql
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon; grant usage on schema public to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
`);
await db.exec(readFileSync(process.argv[2], "utf8"));
await db.exec(readFileSync(process.argv[2], "utf8")); // re-run must succeed
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${A}','a@x.com'),('${B}','b@x.com');`);
let fail = 0;
const ok = (n, c, x) => { console.log((c ? "  ok   " : "  FAIL ") + n, c ? "" : x ?? ""); if (!c) fail++; };
const as = async (uid, sql, params) => {
  await db.exec(`reset role; select set_config('request.uid', '${uid ?? ""}', false); set role ${uid ? "authenticated" : "anon"};`);
  try { return { rows: (await db.query(sql, params)).rows }; } catch (e) { return { error: e.message }; }
};
const qs = JSON.stringify([
  { question_text: "Cap of France?", question_type: "multiple_choice", options: ["Paris", "Rome"], correct_answer: "Paris" },
  { question_text: "Sky is blue", question_type: "true_false", options: ["True", "False"], correct_answer: "True" },
]);
ok("profile trigger", (await as(A, "select * from profiles")).rows?.length === 1);
let r = await as(A, "select save_quiz(null, 'Quiz A', 'desc', $1::jsonb) as id", [qs]);
ok("A creates quiz", r.rows?.[0]?.id, r);
const qid = r.rows[0].id;
r = await as(A, "select question_text, position from questions where quiz_id=$1 order by position", [qid]);
ok("2 questions ordered", r.rows?.length === 2 && r.rows[1].position === 1, r);
r = await as(A, "select id, (select count(*) from questions q where q.quiz_id = quizzes.id) c from quizzes");
ok("A sees own quiz", r.rows?.length === 1);
r = await as(B, "select * from quizzes"); ok("B sees no quizzes", r.rows?.length === 0, r);
r = await as(B, "select * from questions"); ok("B sees no questions", r.rows?.length === 0, r);
r = await as(B, "select save_quiz($1, 'hijack', '', $2::jsonb)", [qid, qs]); ok("B cannot update A quiz", /not found/i.test(r.error ?? ""), r);
r = await as(B, "delete from quizzes where id=$1 returning id", [qid]); ok("B cannot delete A quiz", r.rows?.length === 0, r);
r = await as(B, "insert into quizzes(user_id,title) values ($1,'x')", [A]); ok("B cannot insert as A", !!r.error, r);
r = await as(B, "insert into questions(quiz_id,question_text,question_type,options,correct_answer) values ($1,'x','true_false','[\"True\",\"False\"]','True')", [qid]); ok("B cannot add question to A quiz", !!r.error, r);
r = await as(null, "select * from quizzes"); ok("anon blocked", !!r.error, r);
r = await as(null, "select save_quiz(null,'x','',$1::jsonb)", [qs]); ok("anon cannot call save_quiz", !!r.error, r);
r = await as(A, "select save_quiz($1, 'Quiz A2', '', $2::jsonb)", [qid, JSON.stringify([{ question_text: "Only", question_type: "true_false", options: ["True","False"], correct_answer: "False" }])]);
ok("A updates quiz", r.rows?.[0]?.save_quiz === qid, r);
r = await as(A, "select count(*)::int n from questions where quiz_id=$1", [qid]); ok("questions replaced", r.rows?.[0]?.n === 1, r);
r = await as(A, "select save_quiz($1, 'Quiz A3', '', $2::jsonb)", [qid, JSON.stringify([{ question_text: "Bad", question_type: "multiple_choice", options: ["a","b"], correct_answer: "c" }])]);
ok("bad correct_answer rejected", !!r.error, r);
r = await as(A, "select title, (select count(*)::int from questions where quiz_id=$1) n from quizzes where id=$1", [qid]);
ok("failed save rolled back", r.rows?.[0]?.title === "Quiz A2" && r.rows[0].n === 1, r);
r = await as(A, "select save_quiz(null, '  ', '', $1::jsonb)", [qs]); ok("empty title rejected", /title/i.test(r.error ?? ""), r);
r = await as(A, "select save_quiz(null, 'x', '', '[]'::jsonb)", []); ok("empty questions rejected", /at least one/i.test(r.error ?? ""), r);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "mc", options: ["a","b"], correct_answer: "a" }])]); ok("bad type rejected", !!r.error, r);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "multiple_choice", options: ["a","b","c","d","e","f","g"], correct_answer: "a" }])]); ok("7 options rejected", !!r.error, r);
r = await as(A, "insert into quiz_results(quiz_id,user_id,score,total_questions,percentage) values ($1,$2,1,1,100) returning id", [qid, A]); ok("A records result", r.rows?.length === 1, r);
r = await as(B, "insert into quiz_results(quiz_id,user_id,score,total_questions,percentage) values ($1,$2,1,1,100)", [qid, B]); ok("B cannot record result on A quiz", !!r.error, r);
r = await as(B, "select * from quiz_results"); ok("B sees no results", r.rows?.length === 0, r);
r = await as(A, "insert into quiz_results(quiz_id,user_id,score,total_questions,percentage) values ($1,$2,3,1,100)", [qid, A]); ok("score > total rejected", !!r.error, r);
r = await as(A, "select updated_at > created_at as bumped from quizzes where id=$1", [qid]); ok("updated_at bumped", r.rows?.[0]?.bumped === true, r);
r = await as(A, "delete from quizzes where id=$1 returning id", [qid]); ok("A deletes quiz", r.rows?.length === 1, r);
r = await as(A, "select count(*)::int n from questions"); ok("questions cascade", r.rows?.[0]?.n === 0, r);
r = await as(A, "select count(*)::int n from quiz_results"); ok("results cascade", r.rows?.[0]?.n === 0, r);
console.log(fail ? `${fail} FAILED` : "All SQL tests passed");
process.exit(fail ? 1 : 0);
