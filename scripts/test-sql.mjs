// Runs the migration in an in-memory Postgres (PGlite) with a stub `auth` schema
// and checks the save_quiz function, constraints and Row Level Security.
// Usage: npm run test:sql
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated;
create schema auth;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon; grant usage on schema public to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
`);
// Usage: node scripts/test-sql.mjs [migrations-dir]
const dir = process.argv[2] ?? "supabase/migrations";
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
for (let pass = 0; pass < 2; pass++) {
  // second pass: every migration must be safe to re-run
  for (const f of files) await db.exec(readFileSync(join(dir, f), "utf8"));
}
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

// ---------------- live games ----------------
console.log("live games");
r = await as(A, "select save_quiz(null, 'Live quiz', '', $1::jsonb) as id", [JSON.stringify([
  { question_text: "Q1", question_type: "multiple_choice", options: ["a","b","c"], correct_answer: "b" },
  { question_text: "Q2", question_type: "true_false", options: ["True","False"], correct_answer: "False" },
])]);
const lq = r.rows[0].id;
r = await as(null, "select host_create_game($1, 20) as id", [lq]); ok("anon cannot host", !!r.error, r);
r = await as(B, "select host_create_game($1, 20) as id", [lq]); ok("B cannot host A's quiz", /not found/i.test(r.error ?? ""), r);
r = await as(A, "select host_create_game($1, 20) as id", [lq]); ok("A hosts game", !!r.rows?.[0]?.id, r);
const gid = r.rows[0].id;
r = await as(A, "select code, status, current_index from live_games where id=$1", [gid]);
const code = r.rows[0].code;
ok("6-digit code, lobby", /^\d{6}$/.test(code) && r.rows[0].status === "lobby" && r.rows[0].current_index === -1, r);
r = await as(B, "select * from live_games"); ok("B cannot see A's game", r.rows?.length === 0, r);
r = await as(null, "select * from live_games"); ok("anon cannot read games table", !!r.error, r);

r = await as(null, "select join_game('000000x', 'Kid')"); ok("bad code rejected", /no game/i.test(r.error ?? ""), r);
r = await as(null, "select join_game($1, '   ')", [code]); ok("empty nickname rejected", /nickname/i.test(r.error ?? ""), r);
r = await as(null, "select join_game($1, 'Ana') as j", [code]); ok("guest joins", !!r.rows?.[0]?.j?.token, r);
const p1 = r.rows[0].j;
r = await as(null, "select join_game($1, 'ana')", [code]); ok("duplicate nickname (case-insensitive)", /taken/i.test(r.error ?? ""), r);
r = await as(null, "select join_game($1, 'Ben') as j", [code]); const p2 = r.rows[0].j;
r = await as(null, "select join_game($1, 'Cy') as j", [code]); const p3 = r.rows[0].j;
r = await as(A, "select * from live_players where game_id=$1", [gid]); ok("host cannot read tokens", !!r.error, r);
r = await as(A, "select nickname from live_players where game_id=$1 order by nickname", [gid]); ok("host sees players", r.rows?.length === 3, r);
r = await as(null, "select player_state($1, gen_random_uuid())", [p1.player_id]); ok("wrong token rejected", /no longer/i.test(r.error ?? ""), r);
r = await as(null, "select player_state($1, $2) as s", [p1.player_id, p1.token]);
ok("lobby state, no question", r.rows?.[0]?.s?.status === "lobby" && !r.rows[0].s.question, r);

r = await as(null, "select submit_answer($1,$2,0,1) as s", [p1.player_id, p1.token]); ok("answer before start rejected", r.rows?.[0]?.s?.accepted === false, r);
r = await as(B, "select host_next($1, -1)", [gid]); ok("B cannot advance", !!r.error, r);
await as(A, "select host_next($1, -1)", [gid]);
await as(A, "select host_next($1, -1)", [gid]); // duplicate click is a no-op
r = await as(A, "select status, current_index from live_games where id=$1", [gid]);
ok("question 0 started once", r.rows[0].status === "question" && r.rows[0].current_index === 0, r);
r = await as(null, "select player_state($1, $2) as s", [p1.player_id, p1.token]);
ok("question shown without correct answer", r.rows[0].s.question?.text === "Q1" && !JSON.stringify(r.rows[0].s).includes('"correct'), r.rows[0].s);

r = await as(null, "select submit_answer($1,$2,0,1) as s", [p1.player_id, p1.token]); ok("Ana answers correctly", r.rows?.[0]?.s?.accepted === true, r);
r = await as(null, "select submit_answer($1,$2,0,0) as s", [p1.player_id, p1.token]); ok("second answer rejected", r.rows?.[0]?.s?.accepted === false, r);
r = await as(null, "select submit_answer($1,$2,0,9)", [p2.player_id, p2.token]); ok("out-of-range option rejected", !!r.error, r);
// Make Ben's answer slow: pretend the question started 15 s ago.
await db.exec("reset role"); await db.query("update live_games set question_started_at = clock_timestamp() - interval '15 seconds' where id=$1", [gid]);
r = await as(null, "select submit_answer($1,$2,0,1) as s", [p2.player_id, p2.token]); ok("Ben answers slowly", r.rows?.[0]?.s?.accepted === true, r);
await db.exec("reset role"); await db.query("update live_games set question_started_at = clock_timestamp() - interval '30 seconds' where id=$1", [gid]);
r = await as(null, "select submit_answer($1,$2,0,1) as s", [p3.player_id, p3.token]); ok("late answer rejected", r.rows?.[0]?.s?.reason === "late", r);
r = await as(null, "select player_state($1, $2) as s", [p1.player_id, p1.token]);
ok("points hidden before reveal", r.rows[0].s.my_answer?.points == null && r.rows[0].s.my_answer?.option_index === 1, r.rows[0].s);
ok("score/streak not leaked before reveal", r.rows[0].s.score === 0 && r.rows[0].s.streak === null, r.rows[0].s);

await as(A, "select host_reveal($1, 0)", [gid]);
r = await as(null, "select player_state($1, $2) as s", [p1.player_id, p1.token]);
const s1 = r.rows[0].s;
ok("reveal shows correct index", s1.correct_index === 1 && s1.my_answer.is_correct === true, s1);
ok("score shown after reveal", s1.score === s1.my_answer.points && s1.rank === 1, s1);
ok("fast answer ~1000 pts", s1.my_answer.points >= 990 && s1.my_answer.points <= 1000, s1.my_answer);
r = await as(null, "select player_state($1, $2) as s", [p2.player_id, p2.token]);
ok("slow answer fewer pts", r.rows[0].s.my_answer.points >= 600 && r.rows[0].s.my_answer.points <= 650, r.rows[0].s.my_answer);
ok("rank 2 of 3", r.rows[0].s.rank === 2 && r.rows[0].s.player_count === 3, r.rows[0].s);

await as(A, "select host_next($1, 0)", [gid]);
await as(null, "select submit_answer($1,$2,1,1)", [p1.player_id, p1.token]); // correct (False), streak 2
await as(null, "select submit_answer($1,$2,1,0)", [p2.player_id, p2.token]); // wrong
await as(A, "select host_reveal($1, 1)", [gid]);
r = await as(null, "select player_state($1, $2) as s", [p1.player_id, p1.token]);
ok("streak bonus applied", r.rows[0].s.streak === 2 && r.rows[0].s.my_answer.points >= 1090, r.rows[0].s);
r = await as(null, "select player_state($1, $2) as s", [p2.player_id, p2.token]);
ok("wrong answer: 0 pts, streak reset", r.rows[0].s.my_answer.points === 0 && r.rows[0].s.streak === 0, r.rows[0].s);

r = await as(A, "select host_kick_player($1)", [p3.player_id]); ok("host kicks player", !r.error, r);
r = await as(null, "select player_state($1, $2)", [p3.player_id, p3.token]); ok("kicked player removed", /no longer/i.test(r.error ?? ""), r);

await as(A, "select host_next($1, 1)", [gid]);
r = await as(null, "select player_state($1, $2) as s", [p2.player_id, p2.token]);
ok("finished with leaderboard", r.rows[0].s.status === "finished" && r.rows[0].s.leaderboard?.[0]?.nickname === "Ana", r.rows[0].s);
r = await as(null, "select join_game($1, 'Late')", [code]); ok("cannot join finished game", /no game/i.test(r.error ?? ""), r);

// ---------------- reports + duplicate ----------------
console.log("reports & duplicate");
r = await as(A, "select host_game_history() as h");
const hist = r.rows?.[0]?.h ?? [];
const hg = hist.find((g) => g.id === gid);
ok("history lists game", hg && hg.player_count === 2 && hg.winner === "Ana" && hg.status === "finished", hist);
r = await as(B, "select host_game_history() as h"); ok("B's history is empty", (r.rows?.[0]?.h ?? []).length === 0, r);
r = await as(null, "select host_game_history()"); ok("anon cannot read history", !!r.error, r);
r = await as(A, "select host_game_report($1) as rep", [gid]);
const rep = r.rows?.[0]?.rep;
ok("report has questions/players/answers", rep?.questions?.length === 2 && rep?.players?.length === 2 && rep?.answers?.length === 4, rep);
ok("report player stats", rep?.players?.[0]?.nickname === "Ana" && rep.players[0].correct === 2 && rep.players[0].answered === 2 && rep.players[0].rank === 1, rep?.players);
ok("report includes correct answers", rep?.questions?.[0]?.correct === "b", rep?.questions?.[0]);
r = await as(B, "select host_game_report($1)", [gid]); ok("B cannot read A's report", /not found/i.test(r.error ?? ""), r);
r = await as(A, "select duplicate_quiz($1) as id", [lq]); ok("A duplicates quiz", !!r.rows?.[0]?.id, r);
const dup = r.rows[0].id;
r = await as(A, "select q.title, (select count(*)::int from questions where quiz_id = q.id) n from quizzes q where id=$1", [dup]);
ok("copy has title and all questions", r.rows?.[0]?.title === "Copy of Live quiz" && r.rows[0].n === 2, r);
r = await as(B, "select duplicate_quiz($1)", [lq]); ok("B cannot duplicate A's quiz", /not found/i.test(r.error ?? ""), r);
r = await as(A, "delete from quizzes where id=$1", [lq]);
r = await as(A, "select quiz_id from live_games where id=$1", [gid]); ok("game survives quiz deletion", r.rows?.length === 1 && r.rows[0].quiz_id === null, r);

console.log(fail ? `${fail} FAILED` : "All SQL tests passed");
process.exit(fail ? 1 : 0);
