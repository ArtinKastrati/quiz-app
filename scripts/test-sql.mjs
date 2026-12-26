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
for (const f of files) await db.exec(readFileSync(join(dir, f), "utf8"));
// Second pass: 0005 and later must be safe to re-run (in order); 0001-0004
// must refuse to run again, because they would replace newer functions.
const oldRefused = [];
for (const f of files) {
  if (f < "0005") {
    try {
      await db.exec(readFileSync(join(dir, f), "utf8"));
    } catch (e) {
      if (/Old migration/.test(e.message)) oldRefused.push(f);
    }
  } else {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
}
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${A}','a@x.com'),('${B}','b@x.com');`);
let fail = 0;
const skipLead = async (g) => { await db.exec("reset role"); await db.query("update live_games set question_started_at = clock_timestamp() where id=$1", [g]); };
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
r = await as(null, "select submit_answer($1,$2,0,1) as s", [p1.player_id, p1.token]); ok("answer during lead-in rejected", r.rows?.[0]?.s?.reason === "early", r);
await skipLead(gid);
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
await skipLead(gid);
await as(null, "select submit_answer($1,$2,1,1)", [p1.player_id, p1.token]); // correct (False), streak 2
await as(null, "select submit_answer($1,$2,1,0)", [p2.player_id, p2.token]); // wrong
await as(A, "select host_reveal($1, 1)", [gid]);
r = await as(null, "select player_state($1, $2) as s", [p1.player_id, p1.token]);
ok("streak counted, no bonus: max 1000", r.rows[0].s.streak === 2 && r.rows[0].s.my_answer.points >= 990 && r.rows[0].s.my_answer.points <= 1000, r.rows[0].s);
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
ok("copy has title and all questions", r.rows?.[0]?.title === "Kopje e Live quiz" && r.rows[0].n === 2, r);
r = await as(B, "select duplicate_quiz($1)", [lq]); ok("B cannot duplicate A's quiz", /not found/i.test(r.error ?? ""), r);
r = await as(A, "delete from quizzes where id=$1", [lq]);
r = await as(A, "select quiz_id from live_games where id=$1", [gid]); ok("game survives quiz deletion", r.rows?.length === 1 && r.rows[0].quiz_id === null, r);

// ---------------- question settings, lobby options, challenges ----------------
console.log("game features");
r = await as(A, "select save_quiz(null, 'Feature quiz', '', $1::jsonb) as id", [JSON.stringify([
  { question_text: "F1", question_type: "multiple_choice", options: ["a","b","c","d"], correct_answer: "a", time_limit: 60, points: 2, image_url: "https://example.com/cat.png" },
  { question_text: "F2", question_type: "true_false", options: ["True","False"], correct_answer: "True", points: 0 },
])]);
ok("save with time/points/image", !!r.rows?.[0]?.id, r);
const fq = r.rows[0].id;
r = await as(A, "select time_limit, points, image_url from questions where quiz_id=$1 order by position", [fq]);
ok("settings stored", r.rows?.[0]?.time_limit === 60 && r.rows[0].points === 2 && r.rows[0].image_url === "https://example.com/cat.png" && r.rows[1].time_limit === null && r.rows[1].points === 0, r);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "true_false", options: ["True","False"], correct_answer: "True", image_url: "javascript:alert(1)" }])]);
ok("non-http image rejected", !!r.error, r);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "true_false", options: ["True","False"], correct_answer: "True", points: 5 }])]);
ok("bad points rejected", !!r.error, r);
r = await as(A, "select duplicate_quiz($1) as id", [fq]);
r = await as(A, "select points, image_url from questions where quiz_id=$1 order by position", [r.rows[0].id]);
ok("duplicate copies settings", r.rows?.[0]?.points === 2 && r.rows[0].image_url === "https://example.com/cat.png", r);

r = await as(A, "select host_create_game($1, 20) as id", [fq]); const g2 = r.rows[0].id;
r = await as(A, "select code from live_games where id=$1", [g2]); const code2 = r.rows[0].code;
r = await as(null, "select find_game($1) as g", [code2]); ok("find_game by code", r.rows?.[0]?.g?.game_id === g2 && r.rows[0].g.mode === "live", r);
r = await as(null, "select find_game('999999x')"); ok("find_game unknown code", /no game/i.test(r.error ?? ""), r);
r = await as(B, "select host_set_options($1, null, true)", [g2]); ok("B cannot lock A's game", !!r.error, r);
await as(A, "select host_set_options($1, null, true)", [g2]);
r = await as(null, "select join_game($1, 'Zed')", [code2]); ok("locked game refuses joins", /locked/i.test(r.error ?? ""), r);
await as(A, "select host_set_options($1, null, false)", [g2]);
r = await as(A, "select time_limit from live_games where id=$1", [g2]); ok("lock keeps time limit", r.rows?.[0]?.time_limit === 20, r);
await as(A, "select host_set_options($1, 300)", [g2]);
r = await as(A, "select time_limit from live_games where id=$1", [g2]); ok("time limit clamped", r.rows?.[0]?.time_limit === 120, r);
await as(A, "select host_set_options($1, 20)", [g2]);
r = await as(null, "select join_game($1, 'Zed') as j", [code2]); const z = r.rows[0]?.j; ok("unlocked game accepts joins", !!z?.token, r);
r = await as(null, "select join_game($1, 'Yan') as j", [code2]); const y = r.rows[0]?.j;
await as(A, "select host_next($1, -1)", [g2]);
r = await as(A, "select host_set_options($1, 30)", [g2]); ok("time limit locked after start", /before the game starts/i.test(r.error ?? ""), r);
r = await as(null, "select player_state($1, $2) as s", [z.player_id, z.token]);
ok("per-question limit + image in state", r.rows[0].s.time_limit === 60 && r.rows[0].s.question.image_url === "https://example.com/cat.png" && r.rows[0].s.question.points === 2, r.rows[0].s);
await skipLead(g2);
await as(null, "select submit_answer($1,$2,0,0)", [z.player_id, z.token]);
await as(null, "select submit_answer($1,$2,0,1)", [y.player_id, y.token]);
await as(A, "select host_reveal($1, 0)", [g2]);
r = await as(null, "select player_state($1, $2) as s", [z.player_id, z.token]);
ok("double points: max 2000", r.rows[0].s.my_answer.points >= 1980 && r.rows[0].s.my_answer.points <= 2000, r.rows[0].s.my_answer);
r = await as(null, "select player_state($1, $2) as s", [y.player_id, y.token]);
ok("ahead shows leader and gap", r.rows[0].s.ahead?.nickname === "Zed" && r.rows[0].s.ahead.gap >= 1980, r.rows[0].s);
await as(A, "select host_next($1, 0)", [g2]); await skipLead(g2);
await as(null, "select submit_answer($1,$2,1,0)", [y.player_id, y.token]);
await as(A, "select host_reveal($1, 1)", [g2]);
r = await as(null, "select player_state($1, $2) as s", [y.player_id, y.token]);
ok("no-points question gives 0", r.rows[0].s.my_answer.is_correct === true && r.rows[0].s.my_answer.points === 0, r.rows[0].s.my_answer);

// challenge mode
r = await as(A, "select host_create_game($1, 20, 'challenge', now() + interval '1 minute') as id", [fq]); ok("deadline too soon rejected", /deadline/i.test(r.error ?? ""), r);
r = await as(A, "select host_create_game($1, 20, 'challenge', now() + interval '2 days', true, true) as id", [fq]); const cg = r.rows?.[0]?.id; ok("A creates challenge", !!cg, r);
r = await as(A, "select code, status, mode from live_games where id=$1", [cg]); const ccode = r.rows[0].code;
ok("challenge is open", r.rows[0].status === "open" && r.rows[0].mode === "challenge", r);
r = await as(null, "select join_game($1, 'Solo') as j", [ccode]); const so = r.rows[0].j;
r = await as(null, "select join_game($1, 'Duo') as j", [ccode]); const du = r.rows[0].j;
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]); ok("challenge lobby", r.rows[0].s.status === "lobby" && r.rows[0].s.mode === "challenge", r.rows[0].s);
await as(null, "select challenge_next($1, $2)", [so.player_id, so.token]);
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]);
const cs = r.rows[0].s;
ok("challenge question open, no answer leaked", cs.status === "question" && cs.current_index === 0 && !JSON.stringify(cs).includes('"correct'), cs);
await as(null, "select challenge_next($1, $2)", [so.player_id, so.token]);
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]); ok("cannot skip unanswered question", r.rows[0].s.current_index === 0, r.rows[0].s);
r = await as(A, "select questions from live_games where id=$1", [cg]); const cqs = r.rows[0].questions;
const right = cqs[0].options.indexOf(cqs[0].correct);
r = await as(null, "select submit_answer($1,$2,0,$3) as s", [so.player_id, so.token, right]); ok("challenge answer accepted", r.rows?.[0]?.s?.accepted === true, r);
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]);
ok("instant feedback in challenge", r.rows[0].s.status === "reveal" && r.rows[0].s.my_answer.is_correct === true && r.rows[0].s.correct_index === right && r.rows[0].s.score === r.rows[0].s.my_answer.points, r.rows[0].s);
r = await as(null, "select submit_answer($1,$2,0,0) as s", [du.player_id, du.token]); ok("other player not started yet", r.rows?.[0]?.s?.accepted === false, r);
await as(null, "select challenge_next($1, $2)", [so.player_id, so.token]);
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]); ok("moves to question 2", r.rows[0].s.current_index === 1 && r.rows[0].s.status === "question", r.rows[0].s);
// let question 2 time out
await db.exec("reset role"); await db.query("update live_players set question_started_at = clock_timestamp() - interval '10 minutes' where id=$1", [so.player_id]);
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]); ok("timed out shows reveal", r.rows[0].s.status === "reveal" && r.rows[0].s.my_answer === null, r.rows[0].s);
await as(null, "select challenge_next($1, $2)", [so.player_id, so.token]);
r = await as(null, "select player_state($1, $2) as s", [so.player_id, so.token]);
ok("player finished, challenge still open", r.rows[0].s.status === "finished" && r.rows[0].s.game_over === false && r.rows[0].s.leaderboard?.length === 2, r.rows[0].s);
r = await as(A, "select nickname, current_index, finished_at is not null as done from live_players where game_id=$1 order by nickname", [cg]);
ok("host sees challenge progress", r.rows?.length === 2 && r.rows[1].done === true, r);
r = await as(A, "select host_game_report($1) as rep", [cg]); ok("challenge report", r.rows?.[0]?.rep?.game?.mode === "challenge" && r.rows[0].rep.answers.length === 1, r);
r = await as(A, "select host_next($1, -1)", [cg]); r = await as(A, "select status from live_games where id=$1", [cg]); ok("host_next ignores challenges", r.rows[0].status === "open", r);
await as(A, "select host_end_game($1)", [cg]);
r = await as(null, "select join_game($1, 'Late')", [ccode]); ok("ended challenge refuses joins", /no game/i.test(r.error ?? ""), r);
r = await as(null, "select player_state($1, $2) as s", [du.player_id, du.token]); ok("ended challenge shows game over", r.rows[0].s.status === "finished" && r.rows[0].s.game_over === true, r.rows[0].s);
// ---------------- multiple correct answers ----------------
console.log("multiple correct answers");
r = await as(A, "select save_quiz(null, 'Multi', '', $1::jsonb) as id", [JSON.stringify([
  { question_text: "Any", question_type: "multiple_choice", options: ["a","b","c","d"], correct_answers: ["b","c"] },
  { question_text: "All", question_type: "multiple_choice", options: ["a","b","c","d"], correct_answer: "a", correct_answers: ["a","c"], select_all: true },
  { question_text: "Legacy", question_type: "true_false", options: ["E vërtetë","E gabuar"], correct_answer: "E gabuar" },
  { question_text: "One", question_type: "multiple_choice", options: ["a","b"], correct_answers: ["a"], select_all: true },
])]);
ok("save with several correct answers", !!r.rows?.[0]?.id, r);
const mq = r.rows[0].id;
r = await as(A, "select correct_answer, correct_answers, select_all from questions where quiz_id=$1 order by position", [mq]);
ok("correct_answer follows the list", r.rows?.[0]?.correct_answer === "b" && JSON.stringify(r.rows[0].correct_answers) === '["b","c"]' && r.rows[0].select_all === false, r.rows);
ok("select_all stored", r.rows?.[1]?.select_all === true && JSON.stringify(r.rows[1].correct_answers) === '["a","c"]', r.rows);
ok("legacy payload gets a list", JSON.stringify(r.rows?.[2]?.correct_answers) === '["E gabuar"]', r.rows);
ok("select_all needs 2+ correct", r.rows?.[3]?.select_all === false, r.rows);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "true_false", options: ["True","False"], correct_answers: ["True","False"] }])]);
ok("true/false with 2 correct rejected", /exactly one/i.test(r.error ?? ""), r);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "multiple_choice", options: ["a","b"], correct_answers: ["a","z"] }])]);
ok("correct answer not in options rejected", !!r.error, r);
r = await as(A, "select duplicate_quiz($1) as id", [mq]);
r = await as(A, "select correct_answers, select_all from questions where quiz_id=$1 order by position", [r.rows[0].id]);
ok("duplicate copies correct answers", JSON.stringify(r.rows?.[1]?.correct_answers) === '["a","c"]' && r.rows[1].select_all === true, r.rows);

r = await as(A, "select host_create_game($1, 20) as id", [mq]); const mg = r.rows[0].id;
r = await as(A, "select code from live_games where id=$1", [mg]); const mcode = r.rows[0].code;
const m1 = (await as(null, "select join_game($1, 'Ema') as j", [mcode])).rows[0].j;
const m2 = (await as(null, "select join_game($1, 'Tom') as j", [mcode])).rows[0].j;
const m3 = (await as(null, "select join_game($1, 'Uli') as j", [mcode])).rows[0].j;
await as(A, "select host_next($1, -1)", [mg]); await skipLead(mg);
r = await as(null, "select submit_answer($1,$2,0,2) as s", [m1.player_id, m1.token]); ok("any-of: second correct option accepted", r.rows?.[0]?.s?.accepted === true, r);
r = await as(null, "select submit_answer($1,$2,0,null,'{1,2}') as s", [m2.player_id, m2.token]); ok("any-of: several picks rejected", /invalid/i.test(r.error ?? ""), r);
await as(null, "select submit_answer($1,$2,0,0)", [m2.player_id, m2.token]);
await as(A, "select host_reveal($1, 0)", [mg]);
r = await as(null, "select player_state($1, $2) as s", [m1.player_id, m1.token]);
ok("any-of: scored and both shown", r.rows[0].s.my_answer.is_correct === true && JSON.stringify(r.rows[0].s.correct_indexes) === "[1,2]", r.rows[0].s);
r = await as(null, "select player_state($1, $2) as s", [m2.player_id, m2.token]); ok("any-of: wrong option", r.rows[0].s.my_answer.is_correct === false, r.rows[0].s);

await as(A, "select host_next($1, 0)", [mg]); await skipLead(mg);
r = await as(null, "select player_state($1, $2) as s", [m1.player_id, m1.token]);
ok("select-all flagged, answer not leaked", r.rows[0].s.question.select_all === true && !JSON.stringify(r.rows[0].s).includes('"correct'), r.rows[0].s);
r = await as(null, "select submit_answer($1,$2,1,null,'{2,0,2}') as s", [m1.player_id, m1.token]); ok("select-all: exact picks accepted", r.rows?.[0]?.s?.accepted === true, r);
await as(null, "select submit_answer($1,$2,1,0)", [m2.player_id, m2.token]);
await as(null, "select submit_answer($1,$2,1,null,'{0,1,2}')", [m3.player_id, m3.token]);
r = await as(null, "select submit_answer($1,$2,1,null,'{9}')", [m3.player_id, m3.token]); ok("select-all: out-of-range rejected", /invalid/i.test(r.error ?? ""), r);
await as(A, "select host_reveal($1, 1)", [mg]);
r = await as(null, "select player_state($1, $2) as s", [m1.player_id, m1.token]);
ok("select-all: all correct scores", r.rows[0].s.my_answer.is_correct === true && r.rows[0].s.my_answer.points > 0 && JSON.stringify(r.rows[0].s.my_answer.option_indexes) === "[0,2]", r.rows[0].s);
r = await as(null, "select player_state($1, $2) as s", [m2.player_id, m2.token]); ok("select-all: missing one is wrong", r.rows[0].s.my_answer.is_correct === false, r.rows[0].s);
r = await as(null, "select player_state($1, $2) as s", [m3.player_id, m3.token]); ok("select-all: extra pick is wrong", r.rows[0].s.my_answer.is_correct === false && r.rows[0].s.my_answer.points === 0, r.rows[0].s);
r = await as(A, "select host_game_report($1) as rep", [mg]);
const mrep = r.rows?.[0]?.rep;
ok("report has correct lists and picks", JSON.stringify(mrep?.questions?.[1]?.corrects) === '["a","c"]' && mrep.questions[1].select_all === true
  && JSON.stringify(mrep.answers.find((a) => a.player_id === m3.player_id && a.question_index === 1)?.option_indexes) === "[0,1,2]", mrep);

// ---------------- deleting reports ----------------
console.log("deleting reports");
r = await as(B, "select host_delete_game($1)", [mg]); ok("B cannot delete A's game", !!r.error, r);
r = await as(null, "select host_delete_game($1)", [mg]); ok("anon cannot delete games", !!r.error, r);
r = await as(A, "select host_delete_game($1)", [mg]); ok("A deletes game", !r.error, r);
r = await as(A, "select host_game_history() as h"); ok("deleted game gone from history", !(r.rows?.[0]?.h ?? []).some((g) => g.id === mg), r);
await db.exec("reset role");
r = await db.query("select count(*)::int n from live_players where game_id=$1", [mg]); ok("players deleted with game", r.rows[0].n === 0, r.rows);
// ---------------- polls ----------------
console.log("polls");
r = await as(A, "select save_quiz(null, 'Polls', '', $1::jsonb) as id", [JSON.stringify([
  { question_text: "P1", question_type: "multiple_choice", options: ["a","b"], correct_answer: "a" },
  { question_text: "Cila stinë të pëlqen?", question_type: "poll", options: ["Vera","Dimri","Pranvera"], points: 2, correct_answers: ["Vera"] },
  { question_text: "P3", question_type: "multiple_choice", options: ["a","b"], correct_answer: "b" },
])]);
ok("save quiz with a poll", !!r.rows?.[0]?.id, r);
const pq = r.rows[0].id;
r = await as(A, "select correct_answer, correct_answers, points, select_all from questions where quiz_id=$1 and position=1", [pq]);
ok("poll stored without correct answer or points", r.rows?.[0]?.correct_answer === null && JSON.stringify(r.rows[0].correct_answers) === "[]" && r.rows[0].points === 0, r.rows);
r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "x", question_type: "multiple_choice", options: ["a","b"], correct_answers: [] }])]);
ok("non-poll still needs a correct answer", !!r.error, r);
r = await as(A, "select duplicate_quiz($1) as id", [pq]); ok("duplicate quiz with poll", !!r.rows?.[0]?.id, r);

r = await as(A, "select host_create_game($1, 20) as id", [pq]); const pg = r.rows[0].id;
r = await as(A, "select code from live_games where id=$1", [pg]); const pcode = r.rows[0].code;
const v1 = (await as(null, "select join_game($1, 'Vera') as j", [pcode])).rows[0].j;
const v2 = (await as(null, "select join_game($1, 'Dren') as j", [pcode])).rows[0].j;
await as(A, "select host_next($1, -1)", [pg]); await skipLead(pg);
await as(null, "select submit_answer($1,$2,0,0)", [v1.player_id, v1.token]);
await as(null, "select submit_answer($1,$2,0,0)", [v2.player_id, v2.token]);
await as(A, "select host_reveal($1, 0)", [pg]);
await as(A, "select host_next($1, 0)", [pg]); await skipLead(pg);
r = await as(null, "select player_state($1, $2) as s", [v1.player_id, v1.token]);
ok("poll shown to players", r.rows[0].s.question.type === "poll" && !JSON.stringify(r.rows[0].s).includes('"correct'), r.rows[0].s);
r = await as(null, "select submit_answer($1,$2,1,2) as s", [v1.player_id, v1.token]); ok("poll answer accepted", r.rows?.[0]?.s?.accepted === true, r);
await as(A, "select host_reveal($1, 1)", [pg]);
r = await as(null, "select player_state($1, $2) as s", [v1.player_id, v1.token]);
ok("poll: no right/wrong, no points, streak kept", r.rows[0].s.my_answer.is_correct === null && r.rows[0].s.my_answer.points === 0 && r.rows[0].s.streak === 1 && JSON.stringify(r.rows[0].s.correct_indexes) === "[]", r.rows[0].s);
r = await as(null, "select player_state($1, $2) as s", [v2.player_id, v2.token]);
ok("skipping a poll keeps the streak", r.rows[0].s.streak === 1 && r.rows[0].s.my_answer === null, r.rows[0].s);
await as(A, "select host_next($1, 1)", [pg]); await skipLead(pg);
await as(null, "select submit_answer($1,$2,2,1)", [v1.player_id, v1.token]);
await as(A, "select host_reveal($1, 2)", [pg]);
r = await as(null, "select player_state($1, $2) as s", [v1.player_id, v1.token]);
ok("streak continues after a poll", r.rows[0].s.streak === 2 && r.rows[0].s.my_answer.points >= 990 && r.rows[0].s.my_answer.points <= 1000, r.rows[0].s);
r = await as(A, "select host_game_report($1) as rep", [pg]);
const prep = r.rows?.[0]?.rep;
ok("report: poll has no correct answers", JSON.stringify(prep?.questions?.[1]?.corrects) === "[]" && prep.answers.find((a) => a.question_index === 1)?.is_correct === null, prep?.questions?.[1]);

r = await as(A, "select host_create_game($1, 20, 'challenge', now() + interval '1 day') as id", [pq]); const pcg = r.rows[0].id;
r = await as(A, "select code from live_games where id=$1", [pcg]);
const w = (await as(null, "select join_game($1, 'Wiki') as j", [r.rows[0].code])).rows[0].j;
await as(null, "select challenge_next($1, $2)", [w.player_id, w.token]);
await as(null, "select submit_answer($1,$2,0,0)", [w.player_id, w.token]);
await as(null, "select challenge_next($1, $2)", [w.player_id, w.token]);
await db.exec("reset role"); await db.query("update live_players set question_started_at = clock_timestamp() - interval '10 minutes' where id=$1", [w.player_id]);
await as(null, "select challenge_next($1, $2)", [w.player_id, w.token]);
r = await as(null, "select player_state($1, $2) as s", [w.player_id, w.token]);
ok("challenge: timed-out poll keeps the streak", r.rows[0].s.current_index === 2 && r.rows[0].s.streak === 1, r.rows[0].s);
// Re-running an older migration must not bring back the old submit_answer.
await db.exec("reset role");
ok("0001-0004 refuse to re-run on an updated database", oldRefused.length === files.filter((f) => f < "0005").length, oldRefused);
r = await as(A, "select save_quiz(null, 'Pick all', '', $1::jsonb) as id", [JSON.stringify([{ question_text: "Planets?", question_type: "multiple_choice", options: ["Mars", "Moon", "Venus"], correct_answer: "Mars", correct_answers: ["Mars", "Venus"], select_all: true }])]);
r = await as(A, "select correct_answers, select_all from questions where quiz_id = $1", [r.rows[0].id]);
ok("several correct answers still saved after the re-run attempt", JSON.stringify(r.rows[0].correct_answers) === '["Mars","Venus"]' && r.rows[0].select_all === true, r.rows);
// ---- Extra time and the answer review (0008)
console.log("extra time + review");
{
  const tq = (await as(A, "select save_quiz(null, 'Koha', '', $1::jsonb) as id", [JSON.stringify([
    { question_text: "Sa është 2+2?", question_type: "multiple_choice", options: ["3", "4", "5"], correct_answer: "4" },
    { question_text: "Planetë?", question_type: "multiple_choice", options: ["Marsi", "Hëna", "Venusi"], correct_answer: "Marsi", correct_answers: ["Marsi", "Venusi"], select_all: true },
  ])])).rows[0].id;
  const tg = (await as(A, "select host_create_game($1, 20) as id", [tq])).rows[0].id;
  const tcode = (await as(A, "select code from live_games where id=$1", [tg])).rows[0].code;
  const tp = (await as(null, "select join_game($1, 'Rina') as j", [tcode])).rows[0].j;
  r = await as(null, "select player_review($1, $2) as r", [tp.player_id, tp.token]);
  ok("review closed before the game is over", /review opens/i.test(r.error ?? ""), r);
  r = await as(B, "select host_add_time($1, 0)", [tg]);
  ok("only the host can add time", !!r.error, r);
  await as(A, "select host_next($1, -1)", [tg]);
  await db.exec("reset role");
  await db.query("update live_games set question_started_at = clock_timestamp() - interval '15 seconds' where id=$1", [tg]);
  await as(A, "select host_add_time($1, 0, 10)", [tg]);
  await db.exec("reset role");
  r = await db.query("select extract(epoch from (clock_timestamp() - question_started_at)) as e from live_games where id=$1", [tg]);
  ok("+10 s: 15 s elapsed becomes about 5 s", r.rows[0].e > 4 && r.rows[0].e < 6.5, r.rows);
  await db.query("update live_games set question_started_at = clock_timestamp() - interval '3 seconds' where id=$1", [tg]);
  await as(A, "select host_add_time($1, 0, 10)", [tg]);
  await db.exec("reset role");
  r = await db.query("select extract(epoch from (clock_timestamp() - question_started_at)) as e from live_games where id=$1", [tg]);
  ok("+10 s never goes past the full time limit", r.rows[0].e >= 0 && r.rows[0].e < 1, r.rows);
  r = await as(A, "select host_add_time($1, 1, 10)", [tg]);
  ok("adding time to another question does nothing", !r.error, r);
  await as(null, "select submit_answer($1,$2,0,1)", [tp.player_id, tp.token]);
  await as(A, "select host_reveal($1, 0)", [tg]);
  await as(A, "select host_next($1, 0)", [tg]); await skipLead(tg);
  await as(null, "select submit_answer($1,$2,1,null,$3::int[])", [tp.player_id, tp.token, "{0}"]);
  await as(A, "select host_reveal($1, 1)", [tg]);
  await as(A, "select host_next($1, 1)", [tg]);
  r = await as(null, "select player_review($1, $2) as r", [tp.player_id, tp.token]);
  const rv = r.rows?.[0]?.r;
  ok("review lists both questions", Array.isArray(rv) && rv.length === 2, r);
  ok("review q1: right answer, picked, points", rv?.[0]?.is_correct === true && JSON.stringify(rv[0].picked) === "[1]" && JSON.stringify(rv[0].correct_indexes) === "[1]" && rv[0].points > 0, rv?.[0]);
  ok("review q2: pick-all, wrong, both corrects shown", rv?.[1]?.is_correct === false && rv[1].select_all === true && JSON.stringify(rv[1].correct_indexes) === "[0,2]" && JSON.stringify(rv[1].picked) === "[0]", rv?.[1]);
  r = await as(null, "select player_review($1, $2) as r", [tp.player_id, "00000000-0000-0000-0000-000000000000"]);
  ok("review needs the player's token", !!r.error, r);
}

// ---- Sharing and tags (0009)
console.log("sharing + tags");
{
  const sq = (await as(A, "select save_quiz(null, 'Për ndarje', 'përshkrim', $1::jsonb) as id", [JSON.stringify([
    { question_text: "Planetë?", question_type: "multiple_choice", options: ["Marsi", "Hëna", "Venusi"], correct_answer: "Marsi", correct_answers: ["Marsi", "Venusi"], select_all: true, points: 2 },
    { question_text: "Mendimi?", question_type: "poll", options: ["Po", "Jo"], correct_answer: null, points: 0 },
  ])])).rows[0].id;
  r = await as(A, "update quizzes set tags = $2 where id = $1 returning tags", [sq, ["Shkencë", "Klasa 5"]]);
  ok("owner sets tags", JSON.stringify(r.rows?.[0]?.tags) === '["Shkencë","Klasa 5"]', r);
  r = await as(A, "update quizzes set tags = $2 where id = $1", [sq, [" x "]]);
  ok("untrimmed tag rejected", !!r.error, r);
  r = await as(A, "update quizzes set tags = $2 where id = $1", [sq, Array.from({ length: 11 }, (_, i) => "t" + i)]);
  ok("more than 10 tags rejected", !!r.error, r);
  r = await as(B, "select set_quiz_sharing($1, true) as t", [sq]);
  ok("B cannot share A's quiz", /not found/i.test(r.error ?? ""), r);
  r = await as(B, "select shared_quiz_preview(null) as p", []);
  ok("no token, no preview", !!r.error, r);
  r = await as(A, "select set_quiz_sharing($1, true) as t", [sq]);
  const token = r.rows?.[0]?.t;
  ok("A turns sharing on", !!token, r);
  r = await as(A, "select set_quiz_sharing($1, true) as t", [sq]);
  ok("turning it on again keeps the same link", r.rows?.[0]?.t === token, r);
  r = await as(null, "select shared_quiz_preview($1) as p", [token]);
  ok("signed-out users get no preview", !!r.error, r);
  r = await as(B, "select shared_quiz_preview($1) as p", [token]);
  const pv = r.rows?.[0]?.p;
  ok("B sees the preview", pv?.title === "Për ndarje" && pv.mine === false && pv.questions.length === 2 && pv.questions[0].select_all === true, r);
  r = await as(B, "select copy_shared_quiz($1) as id", [token]);
  const copyId = r.rows?.[0]?.id;
  ok("B copies it", !!copyId, r);
  r = await as(B, "select q.title, q.tags, q.share_token, (select count(*)::int from questions where quiz_id = q.id) n from quizzes q where id = $1", [copyId]);
  ok("the copy belongs to B with questions and tags, not shared", r.rows?.[0]?.n === 2 && r.rows[0].title === "Për ndarje" && JSON.stringify(r.rows[0].tags) === '["Shkencë","Klasa 5"]' && r.rows[0].share_token === null, r);
  r = await as(B, "select correct_answers, select_all, points from questions where quiz_id = $1 order by position", [copyId]);
  ok("copy keeps several correct answers and points", JSON.stringify(r.rows?.[0]?.correct_answers) === '["Marsi","Venusi"]' && r.rows[0].select_all === true && r.rows[0].points === 2, r);
  r = await as(B, "update questions set question_text = 'ndryshuar' where quiz_id = $1 returning id", [sq]);
  ok("B still cannot change A's original", r.rows?.length === 0, r);
  await as(A, "select set_quiz_sharing($1, false)", [sq]);
  r = await as(B, "select shared_quiz_preview($1) as p", [token]);
  ok("turned off: the old link stops working", /does not work/i.test(r.error ?? ""), r);
}

// ---- Question count and random names (0010)
console.log("question count + random names");
{
  const many = Array.from({ length: 8 }, (_, i) => ({ question_text: `Pyetja ${i + 1}?`, question_type: "true_false", options: ["True", "False"], correct_answer: "True" }));
  const cq = (await as(A, "select save_quiz(null, 'Bankë', '', $1::jsonb) as id", [JSON.stringify(many)])).rows[0].id;
  const cg = (await as(A, "select host_create_game($1, 20) as id", [cq])).rows[0].id;
  const ccode = (await as(A, "select code from live_games where id=$1", [cg])).rows[0].code;
  r = await as(B, "select host_set_question_count($1, 3)", [cg]);
  ok("only the host sets the question count", !!r.error, r);
  await as(A, "select host_set_question_count($1, 3)", [cg]);
  await db.exec("reset role");
  r = await db.query("select jsonb_array_length(questions) n, jsonb_array_length(question_pool) p, (select array_agg(v ->> 'text') from jsonb_array_elements(questions) v) t from live_games where id=$1", [cg]);
  const picked = r.rows[0].t.map((t) => Number(t.match(/\d+/)[0]));
  ok("3 of 8 questions, pool kept", r.rows[0].n === 3 && r.rows[0].p === 8, r.rows);
  ok("picked questions keep the quiz order", picked.every((x, i) => i === 0 || x > picked[i - 1]), picked);
  await as(A, "select host_set_question_count($1, null)", [cg]);
  await db.exec("reset role");
  r = await db.query("select jsonb_array_length(questions) n from live_games where id=$1", [cg]);
  ok("back to all questions", r.rows[0].n === 8, r.rows);
  r = await as(A, "select host_set_question_count($1, 0)", [cg]);
  ok("zero questions rejected", !!r.error, r);
  await as(A, "select host_set_question_count($1, 2)", [cg]);
  const named = (await as(null, "select join_game($1, 'EmerIKeq') as j", [ccode])).rows[0].j;
  ok("typed name kept while random names are off", named.nickname === "EmerIKeq", named);
  await as(A, "select host_set_random_names($1, true)", [cg]);
  r = await as(A, "select nickname from live_players where game_id=$1", [cg]);
  ok("turning random names on renames players who joined", r.rows.length === 1 && r.rows[0].nickname !== "EmerIKeq", r.rows);
  r = await as(null, "select find_game($1) as g", [ccode]);
  ok("find_game tells the phone names are random", r.rows[0].g.random_names === true, r.rows[0].g);
  const names = [];
  for (let i = 0; i < 25; i++) names.push((await as(null, "select join_game($1, '') as j", [ccode])).rows[0].j.nickname);
  ok("25 players get unique random names, no typing needed", new Set(names.map((n) => n.toLowerCase())).size === 25 && names.every((n) => n.length >= 3 && n.length <= 20), names);
  await as(A, "select host_next($1, -1)", [cg]);
  await db.exec("reset role");
  r = await db.query("select jsonb_array_length(questions) n from live_games where id=$1", [cg]);
  ok("the game plays 2 questions", r.rows[0].n === 2, r.rows);
  r = await as(A, "select host_set_question_count($1, 5)", [cg]);
  ok("count fixed once the game started", /before the game starts/i.test(r.error ?? ""), r);
}

// ---- Explanations and avatars (0011)
console.log("explanations + avatars");
{
  const qs = [
    { question_text: "Sa është 2 + 2?", question_type: "multiple_choice", options: ["3", "4"], correct_answer: "4", explanation: "2 + 2 = 4, sepse shtojmë dy njësi te dy." },
    { question_text: "Pa shpjegim?", question_type: "true_false", options: ["True", "False"], correct_answer: "True" },
  ];
  const eq = (await as(A, "select save_quiz(null, 'Me shpjegim', '', $1::jsonb) as id", [JSON.stringify(qs)])).rows[0].id;
  r = await as(A, "select explanation from questions where quiz_id=$1 order by position", [eq]);
  ok("save_quiz stores the explanation (and null when missing)", r.rows[0].explanation.startsWith("2 + 2 = 4") && r.rows[1].explanation === null, r.rows);
  r = await as(A, "select save_quiz(null, 'Shumë e gjatë', '', $1::jsonb)", [JSON.stringify([{ ...qs[0], explanation: "x".repeat(501) }])]);
  ok("explanations over 500 characters are refused", !!r.error, r);
  await as(A, "update quizzes set tags = '{Matematikë}' where id=$1", [eq]);
  const dq = (await as(A, "select duplicate_quiz($1) as id", [eq])).rows[0].id;
  r = await as(A, "select q.tags, (select explanation from questions where quiz_id = q.id and position = 0) e from quizzes q where id=$1", [dq]);
  ok("duplicate copies explanations and tags", r.rows[0].e?.startsWith("2 + 2") && JSON.stringify(r.rows[0].tags) === '["Matematikë"]', r.rows);
  const tok = (await as(A, "select set_quiz_sharing($1, true) as t", [eq])).rows[0].t;
  r = await as(B, "select shared_quiz_preview($1) as p", [tok]);
  ok("share preview shows the explanation", r.rows[0].p.questions[0].explanation?.startsWith("2 + 2"), r.rows[0].p);
  const cq = (await as(B, "select copy_shared_quiz($1) as id", [tok])).rows[0].id;
  r = await as(B, "select explanation from questions where quiz_id=$1 and position=0", [cq]);
  ok("shared copy keeps the explanation", r.rows[0]?.explanation?.startsWith("2 + 2"), r.rows);

  const g = (await as(A, "select host_create_game($1, 20) as id", [eq])).rows[0].id;
  const gcode = (await as(A, "select code from live_games where id=$1", [g])).rows[0].code;
  await db.exec("reset role");
  r = await db.query("select questions -> 0 ->> 'explanation' e from live_games where id=$1", [g]);
  ok("the game snapshot has the explanation", r.rows[0].e?.startsWith("2 + 2"), r.rows);
  r = await as(null, "select join_game($1, 'Pandi', '🐼') as j", [gcode]);
  const pa = r.rows?.[0]?.j;
  ok("player joins with the avatar they picked", pa?.avatar === "🐼", r);
  r = await as(null, "select join_game($1, 'Tjetri', 'not-an-animal') as j", [gcode]);
  const allowed = (await as(null, "select live_avatars() a")).rows[0].a;
  ok("an unknown avatar is replaced by a real one", allowed.includes(r.rows?.[0]?.j?.avatar), r);
  r = await as(null, "select join_game($1, 'PaAvatar') as j", [gcode]);
  ok("joining without an avatar still works (old phones)", allowed.includes(r.rows?.[0]?.j?.avatar), r);
  r = await as(A, "select nickname, avatar from live_players where game_id=$1 order by joined_at", [g]);
  ok("the host can read avatars", r.rows?.[0]?.avatar === "🐼", r);
  r = await as(A, "select token from live_players where game_id=$1", [g]);
  ok("the host still cannot read player tokens", !!r.error, r);
  await as(A, "select host_next($1, -1)", [g]);
  await skipLead(g);
  r = await as(null, "select player_state($1, $2) as s", [pa.player_id, pa.token]);
  ok("no explanation while the question is open", r.rows[0].s.status === "question" && !JSON.stringify(r.rows[0].s).includes("2 + 2 = 4"), r.rows[0].s);
  ok("phone state has the avatar", r.rows[0].s.avatar === "🐼", r.rows[0].s);
  await as(null, "select submit_answer($1,$2,0,1)", [pa.player_id, pa.token]);
  await as(A, "select host_reveal($1, 0)", [g]);
  r = await as(null, "select player_state($1, $2) as s", [pa.player_id, pa.token]);
  ok("explanation arrives with the reveal", r.rows[0].s.explanation?.startsWith("2 + 2"), r.rows[0].s);
  await db.exec("reset role");
  await db.query("update live_games set status = 'finished', finished_at = now() where id=$1", [g]);
  r = await as(null, "select player_state($1, $2) as s", [pa.player_id, pa.token]);
  ok("final leaderboard shows avatars", r.rows[0].s.leaderboard?.some((x) => x.avatar === "🐼"), r.rows[0].s.leaderboard);
  r = await as(null, "select player_review($1, $2) as v", [pa.player_id, pa.token]);
  ok("the review includes the explanation", r.rows[0].v[0].explanation?.startsWith("2 + 2"), r.rows[0].v);
}

console.log("outfits + themes");
{
  const qs = [{ question_text: "1 + 1?", question_type: "multiple_choice", options: ["1", "2"], correct_answer: "2" }];
  const q12 = (await as(A, "select save_quiz(null, 'Veshje', '', $1::jsonb) as id", [JSON.stringify(qs)])).rows[0].id;
  const g = (await as(A, "select host_create_game($1, 20) as id", [q12])).rows[0].id;
  const gcode = (await as(A, "select code from live_games where id=$1", [g])).rows[0].code;
  const p = (await as(null, "select join_game($1, 'Dhelpra', '🦊') as j", [gcode])).rows[0].j;
  const wear = (a, tok = p.token) => as(null, "select set_avatar($1, $2, $3) as a", [p.player_id, tok, a]);
  r = await wear("🦊~1532");
  ok("a player can put on an outfit", r.rows?.[0]?.a === "🦊~1532", r);
  r = await as(A, "select avatar from live_players where id=$1", [p.player_id]);
  ok("the host sees the outfit", r.rows[0].avatar === "🦊~1532", r.rows);
  r = await wear("🐧");
  ok("and change animal", r.rows?.[0]?.a === "🐧", r);
  r = await wear("🤖~km4d");
  ok("the characters and clothes from 0014 work", r.rows?.[0]?.a === "🤖~km4d", r);
  r = await as(null, "select live_avatars() as a", []);
  ok("phones can ask which characters there are", r.rows?.[0]?.a.length === 24, r);
  r = await as(null, "select join_game($1, 'Dragoi', '🐲') as j", [gcode]);
  ok("a player can join as a new character", r.rows?.[0]?.j.avatar === "🐲", r);
  for (const bad of ["🐍~1111", "🦊~11", "🦊~11111", "🦊~1<b>", "🦊~", "🦊~1111~", "", null]) {
    r = await wear(bad);
    ok(`refuses the avatar ${JSON.stringify(bad)}`, !!r.error, r);
  }
  r = await wear("🐼~0000", "00000000-0000-0000-0000-000000000000");
  ok("nobody can dress another player (wrong token)", !!r.error, r);
  r = await as(null, "select player_state($1, $2) as s", [p.player_id, p.token]);
  ok("the theme is automatic at first", r.rows[0].s.theme === null && "theme" in r.rows[0].s, r.rows[0].s);
  r = await as(A, "select host_set_theme($1, 'winter')", [g]);
  ok("the host picks a theme", !r.error, r);
  r = await as(null, "select player_state($1, $2) as s", [p.player_id, p.token]);
  ok("phones get the theme", r.rows[0].s.theme === "winter", r.rows[0].s);
  r = await as(A, "select host_set_theme($1, 'neon')", [g]);
  ok("unknown themes are refused", !!r.error, r);
  r = await as(B, "select host_set_theme($1, 'classic')", [g]);
  ok("another teacher cannot change the theme", !!r.error, r);
  r = await as(null, "select host_set_theme($1, 'classic')", [g]);
  ok("players cannot change the theme", !!r.error, r);
  await as(A, "select host_set_theme($1, null)", [g]);
  r = await as(A, "select theme from live_games where id=$1", [g]);
  ok("back to automatic", r.rows[0].theme === null, r.rows);
}

console.log("public library");
{
  const C = "33333333-3333-3333-3333-333333333333";
  const D = "44444444-4444-4444-4444-444444444444";
  const E = "55555555-5555-5555-5555-555555555555";
  await db.exec("reset role");
  await db.exec(`insert into auth.users (id, email) values ('${C}','c@x.al'), ('${D}','d@x.al'), ('${E}','e@x.al') on conflict do nothing`);
  const qs = (t) => JSON.stringify([
    { question_text: `${t}: çfarë është fotosinteza?`, question_type: "multiple_choice", options: ["Një proces", "Një gur"], correct_answer: "Një proces", explanation: "Bimët prodhojnë ushqim." },
    { question_text: "Dielli është yll.", question_type: "true_false", options: ["True", "False"], correct_answer: "True" },
  ]);
  const mk = async (who, title) => (await as(who, "select save_quiz(null, $1, 'Për klasën', $2::jsonb) as id", [title, qs(title)])).rows[0].id;
  const list = async (who, ...args) => (await as(who, "select public_quizzes($1, $2, $3, $4, $5) as l", [args[0] ?? "", args[1] ?? null, args[2] ?? null, args[3] ?? "popular", args[4] ?? 0])).rows?.[0]?.l;
  const ids = (l) => l.items.map((i) => i.id);
  const bio = await mk(A, "Bimët 100%");
  const mat = await mk(A, "Matematikë e lehtë");

  ok("nothing is public by itself", (await list(B)).total === 0);
  r = await as(B, "select publish_quiz($1, 'Besa', 'biologji', null)", [bio]);
  ok("only the owner can publish", /not found/i.test(r.error ?? ""), r);
  r = await as(A, "select publish_quiz($1, 'a@x.al', 'biologji', null)", [bio]);
  ok("an email is not accepted as the public name", !!r.error, r);
  r = await as(A, "select publish_quiz($1, 'Arben', 'magji', null)", [bio]);
  ok("unknown subjects are refused", !!r.error, r);
  r = await as(A, "select publish_quiz($1, '  Arben   K. ', 'biologji', '6-9')", [bio]);
  ok("the owner publishes", !r.error, r);
  await as(A, "select publish_quiz($1, 'Arben K.', 'matematike', '')", [mat]);
  let l = await list(B);
  const item = l.items.find((i) => i.id === bio);
  ok("another teacher finds it", l.total === 2 && item?.author === "Arben K." && item.question_count === 2 && item.mine === false && item.uses === 0, l);
  ok("no account data leaks", !JSON.stringify(l).includes("@") && !JSON.stringify(l).includes(A), l);
  ok("the owner sees it as their own", (await list(A)).items.every((i) => i.mine));
  r = await as(null, "select public_quizzes() as l");
  ok("signed-out visitors cannot browse", !!r.error, r);
  ok("search without ë and ç", ids(await list(B, "bimet")).join() === bio, await list(B, "bimet"));
  ok("search inside the questions", (await list(B, "CFARE ESHTE")).total === 2);
  ok("search treats % and _ as plain text", ids(await list(B, "100%")).join() === bio && (await list(B, "_")).total === 0, await list(B, "_"));
  ok("filter by subject", ids(await list(B, "", "matematike")).join() === mat);
  ok("filter by level keeps quizzes for every level", ids(await list(B, "", null, "10-12")).join() === mat && (await list(B, "", null, "6-9")).total === 2);
  ok("pages", (await list(B, "", null, null, "new", 1)).items.length === 1);

  r = await as(B, "select public_quiz_preview($1) as p", [bio]);
  ok("preview shows questions and explanations", r.rows[0].p.questions[0].explanation === "Bimët prodhojnë ushqim." && r.rows[0].p.my_copy === null, r);
  r = await as(B, "select * from questions where quiz_id = $1", [bio]);
  ok("the tables stay private", r.rows.length === 0, r);
  r = await as(B, "select * from quiz_publications");
  ok("others cannot read the publications table", r.rows.length === 0, r);
  r = await as(A, "select quiz_id from quiz_publications");
  ok("owners read their own", r.rows.length === 2, r);
  r = await as(A, "update quiz_publications set hidden = false returning 1");
  ok("nobody edits publications directly", !!r.error, r);
  r = await as(A, "select * from quiz_reports");
  ok("nobody reads the reports", !!r.error, r);
  r = await as(B, "select copy_quiz_to_me($1)", [mat]);
  ok("the internal copy function is not callable", !!r.error, r);

  const copy = (await as(B, "select copy_public_quiz($1) as id", [bio])).rows[0].id;
  r = await as(B, "select title, copied_from, (select count(*)::int from questions where quiz_id = q.id) n from quizzes q where id = $1", [copy]);
  ok("a copy lands in the teacher's quizzes", r.rows[0].title === "Bimët 100%" && r.rows[0].n === 2 && r.rows[0].copied_from === bio, r.rows);
  r = await as(B, "select host_create_game($1, 20) as id", [copy]);
  ok("and can be played straight away", !!r.rows?.[0]?.id, r);
  await as(B, "select copy_public_quiz($1)", [bio]);
  l = await list(C);
  ok("uses count teachers, not copies", l.items[0].id === bio && l.items[0].uses === 1, l.items);
  r = await as(B, "select public_quiz_preview($1) as p", [bio]);
  ok("the preview knows the copy I already have", !!r.rows[0].p.my_copy, r.rows[0].p);
  r = await as(B, "select publish_quiz($1, 'Besa', 'biologji', null)", [copy]);
  ok("an unchanged copy cannot be published again", /unchanged copy/i.test(r.error ?? ""), r);
  await as(B, "update questions set question_text = 'Pyetje e re?' where quiz_id = $1 and position = 1", [copy]);
  r = await as(B, "select publish_quiz($1, 'Besa', 'biologji', null)", [copy]);
  ok("a changed copy can", !r.error, r);
  await as(B, "select unpublish_quiz($1)", [copy]);

  const tok = (await as(A, "select set_quiz_sharing($1, true) as t", [mat])).rows[0].t;
  const viaLink = (await as(C, "select copy_shared_quiz($1) as id", [tok])).rows[0].id;
  r = await as(C, "select copied_from from quizzes where id = $1", [viaLink]);
  ok("share-link copies remember the original too", r.rows[0].copied_from === mat, r.rows);

  r = await as(B, "select unpublish_quiz($1)", [bio]);
  ok("others cannot unpublish", !!r.error, r);
  await as(A, "select unpublish_quiz($1)", [mat]);
  ok("taken down: gone from the library", ids(await list(B)).join() === bio);
  r = await as(B, "select copy_public_quiz($1)", [mat]);
  ok("and can no longer be copied", /not in the library/i.test(r.error ?? ""), r);
  r = await as(B, "select count(*)::int n from quizzes where id = $1", [copy]);
  ok("copies made before stay", r.rows[0].n === 1, r.rows);

  r = await as(A, "select report_public_quiz($1, '')", [bio]);
  ok("you cannot report your own quiz", !!r.error, r);
  await as(C, "select report_public_quiz($1, 'fyese')", [bio]);
  await as(C, "select report_public_quiz($1, 'fyese')", [bio]);
  await as(D, "select report_public_quiz($1, '')", [bio]);
  ok("a reported quiz disappears for the reporter only", (await list(C)).total === 0 && (await list(B)).total === 1);
  await as(E, "select report_public_quiz($1, '')", [bio]);
  ok("three teachers hide it for everyone", (await list(B)).total === 0);
  await as(A, "select unpublish_quiz($1)", [bio]);
  await as(A, "select publish_quiz($1, 'Arben', 'biologji', null)", [bio]);
  ok("publishing again does not undo the reports", (await list(B)).total === 0);
  r = await as(A, "select hidden from quiz_publications where quiz_id = $1", [bio]);
  ok("the owner can see it is hidden", r.rows[0].hidden === true, r.rows);
  await as(A, "delete from quizzes where id = $1", [bio]);
  r = await as(B, "select count(*)::int n from quizzes where id = $1", [copy]);
  ok("deleting the original leaves the copies", r.rows[0].n === 1, r.rows);
}

// ---------- Written answers and test mode (0015) ----------
if (files.some((f) => f.startsWith("0015"))) {
  const keyOf = async (t) => { await db.exec("reset role"); return (await db.query("select live_answer_key($1) as k", [t])).rows[0].k; };
  for (const [a, b] of [["  Prishtinë. ", "prishtine"], ["Çelësi", "CELESI"], ["x = 5", "x=5"], ["3,5", "3.5"], ["print( \u201cA\u201d )", 'print("a")'], ["Nënë  Tereza", "nene tereza"]])
    ok(`"${a}" matches "${b}"`, (await keyOf(a)) === (await keyOf(b)), [await keyOf(a), await keyOf(b)]);
  ok("different answers stay different", (await keyOf("Prizren")) !== (await keyOf("Prishtina")) && (await keyOf("!")) === "!");

  const wq = JSON.stringify([
    { question_text: "Kryeqyteti?", question_type: "short_answer", options: ["Prishtina", "Prishtinë"], points: 1 },
    { question_text: "2+2", question_type: "multiple_choice", options: ["4", "5"], correct_answer: "4" },
  ]);
  r = await as(A, "select save_quiz(null, 'Me shkrim', '', $1::jsonb) as id", [wq]);
  const wquiz = r.rows?.[0]?.id; ok("written question saved", !!wquiz, r);
  r = await as(A, "select correct_answers, correct_answer from questions where quiz_id=$1 and position=0", [wquiz]);
  ok("every accepted answer is correct", r.rows?.[0]?.correct_answers.length === 2 && r.rows[0].correct_answer === "Prishtina", r);
  r = await as(A, "select save_quiz(null, 'x', '', $1::jsonb)", [JSON.stringify([{ question_text: "q", question_type: "multiple_choice", options: ["a"], correct_answer: "a" }])]);
  ok("other questions still need two options", !!r.error, r);

  const mk = async (test) => {
    const id = (await as(A, "select host_create_game($1, 20) as id", [wquiz])).rows[0].id;
    if (test) { const t = await as(A, "select host_set_test_mode($1, true)", [id]); ok("test mode on", !t.error, t); }
    const code = (await as(A, "select code from live_games where id=$1", [id])).rows[0].code;
    const join = async (n) => (await as(null, "select join_game($1,$2) as j", [code, n])).rows[0].j;
    return { id, p: [await join("Ana"), await join("Beni"), await join("Cufi")] };
  };
  const write = (p, t, i = 0) => as(null, "select submit_written_answer($1,$2,$3,$4) as s", [p.player_id, p.token, i, t]);
  const state = async (p) => (await as(null, "select player_state($1,$2) as s", [p.player_id, p.token])).rows[0].s;
  const g1 = await mk(false);
  await as(A, "select host_next($1,-1)", [g1.id]); await skipLead(g1.id);
  let s = await state(g1.p[0]);
  ok("phones never see the accepted answers early", s.question.options.length === 0 && !JSON.stringify(s).includes("Prishtin"), s);
  r = await write(g1.p[0], " prishtinë!"); ok("written answer accepted", r.rows?.[0]?.s.accepted === true, r);
  r = await as(null, "select submit_answer($1,$2,0,0)", [g1.p[1].player_id, g1.p[1].token]); ok("no tapping on a written question", /invalid/i.test(r.error ?? ""), r);
  r = await write(g1.p[1], "   "); ok("empty text refused", /invalid/i.test(r.error ?? ""), r);
  await write(g1.p[1], "Prishtina e Kosovës"); await write(g1.p[2], "Tirana");
  r = await as(A, "select host_mark_written($1,0,'Tirana',true)", [g1.id]); ok("no marking while the question is open", !!r.error, r);
  await as(A, "select host_reveal($1,0)", [g1.id]);
  s = await state(g1.p[0]); ok("right for the student", s.my_answer.is_correct === true && s.my_answer.text === "prishtinë!" && s.score > 900 && s.question.options.length === 2, s);
  s = await state(g1.p[1]); ok("wrong until accepted", s.my_answer.is_correct === false && s.score === 0, s);
  r = await as(B, "select host_mark_written($1,0,'Tirana',true)", [g1.id]); ok("only the host marks", !!r.error, r);
  r = await as(null, "select host_mark_written($1,0,'Tirana',true)", [g1.id]); ok("students cannot mark", !!r.error, r);
  r = await as(A, "select host_mark_written($1,0,'prishtina e kosoves',true)", [g1.id]); ok("teacher accepts an answer", !r.error, r);
  s = await state(g1.p[1]); ok("points follow", s.my_answer.is_correct === true && s.score > 900, s);
  const before = s.score; await as(A, "select host_mark_written($1,0,'prishtina e kosoves',true)", [g1.id]);
  s = await state(g1.p[1]); ok("accepting twice changes nothing", s.score === before, s);
  await as(A, "select host_mark_written($1,0,'Prishtina e Kosovës',false)", [g1.id]);
  s = await state(g1.p[1]); ok("and can be taken back", s.my_answer.is_correct === false && s.score === 0, s);
  await as(A, "select host_mark_written($1,0,'Prishtina e Kosovës',false)", [g1.id]);
  r = await as(A, "select host_mark_written($1,0,'Prishtina',false)", [g1.id]);
  r = await as(A, "select host_mark_written($1,0,'Prishtinë',false)", [g1.id]); ok("one accepted answer always stays", !!r.error, r);
  await as(A, "select host_next($1,0)", [g1.id]); await skipLead(g1.id);
  r = await write(g1.p[0], "4", 1); ok("no writing on a multiple choice question", /invalid/i.test(r.error ?? ""), r);
  r = await as(A, "select host_set_test_mode($1,true)", [g1.id]); ok("test mode cannot start mid-game", !!r.error, r);
  r = await as(A, "select host_game_report($1) as r", [g1.id]);
  ok("report has the written text", r.rows[0].r.answers.some((a) => a.text === "Tirana") && r.rows[0].r.game.test_mode === false, r);

  const g2 = await mk(true);
  await as(A, "select host_next($1,-1)", [g2.id]);
  await db.exec("reset role"); await db.query("update live_games set question_started_at = clock_timestamp() - interval '9 seconds' where id=$1", [g2.id]);
  await write(g2.p[0], "Prishtina");
  await as(A, "select host_reveal($1,0)", [g2.id]);
  s = await state(g2.p[0]); ok("a slow right answer is worth the same in a test", s.my_answer.points === 1000 && s.rank === 0 && !s.ahead, s);
  await as(A, "select host_end_game($1)", [g2.id]);
  s = await state(g2.p[0]); ok("test ends with a count and no ranking", s.correct_count === 1 && s.scored_count === 1 && s.leaderboard.length === 0, s);

  const ch = (await as(A, "select host_create_game($1, 20, 'challenge') as id", [wquiz])).rows[0].id;
  await as(A, "select host_set_test_mode($1,true)", [ch]);
  const cc = (await as(A, "select code from live_games where id=$1", [ch])).rows[0].code;
  const h = (await as(null, "select join_game($1,'Hana') as j", [cc])).rows[0].j;
  const go = () => as(null, "select challenge_next($1,$2)", [h.player_id, h.token]);
  await go(); await write(h, "gabim");
  s = await state(h);
  ok("a home test gives nothing away", s.results_hidden && s.my_answer.is_correct === null && s.correct_index === undefined && s.question.options.length === 0 && s.score === 0, s);
  await go(); await as(null, "select submit_answer($1,$2,1,0)", [h.player_id, h.token]); await go();
  s = await state(h); ok("nor when finished", s.status === "finished" && s.correct_count === null && s.score === 0, s);
  r = await as(null, "select player_review($1,$2)", [h.player_id, h.token]); ok("review waits for the end", !!r.error, r);
  await as(A, "select host_end_game($1)", [ch]);
  s = await state(h); ok("results open when it closes", s.correct_count === 1 && s.scored_count === 2 && s.game_over, s);
  r = await as(null, "select player_review($1,$2) as v", [h.player_id, h.token]); ok("then the review opens", r.rows?.[0]?.v[0].answer_text === "gabim", r);
}

// ---------- Ordering and second vote (0018) ----------
if (files.some((f) => f.startsWith("0018"))) {
  const steps = ["x = 5", "if x > 3:", "    print(x)", "    x = 0"];
  r = await as(A, "select save_quiz(null, 'Radha', '', $1::jsonb) as id", [JSON.stringify([
    { question_text: "Rendit kodin", question_type: "ordering", options: steps, correct_answers: steps },
    { question_text: "2+2?", question_type: "multiple_choice", options: ["3", "4", "5"], correct_answer: "4" },
    { question_text: "Shkruaj", question_type: "short_answer", options: ["po"], correct_answer: "po" },
  ])]);
  const oq = r.rows?.[0]?.id; ok("ordering question saved in order", !!oq, r);
  ok("all options are its solution", JSON.stringify((await as(A, "select correct_answers c from questions where quiz_id=$1 and position=0", [oq])).rows[0].c) === JSON.stringify(steps));
  const g = (await as(A, "select host_create_game($1) as id", [oq])).rows[0].id;
  let snap = async (id = g) => (await as(A, "select questions q, code from live_games where id=$1", [id])).rows[0];
  let s0 = await snap(); ok("a game mixes the options", JSON.stringify(s0.q[0].options) !== JSON.stringify(steps) && [...s0.q[0].options].sort().join() === [...steps].sort().join() && s0.q[1].options.join() === "3,4,5", s0.q[0]);
  const join = async (n) => (await as(null, "select join_game($1,$2) as j", [s0.code, n])).rows[0].j;
  const p1 = await join("Ana"), p2 = await join("Ben");
  const state = async (p) => (await as(null, "select player_state($1,$2) as s", [p.player_id, p.token])).rows[0].s;
  const send = (p, i, list) => as(null, "select submit_answer($1,$2,$3,null,$4) as a", [p.player_id, p.token, i, list]);
  await as(A, "select host_next($1,-1)", [g]); await skipLead(g);
  let ps = await state(p1); ok("phones get no hint of the order", ps.question.type === "ordering" && !("correct_indexes" in ps) && ps.revote === false && JSON.stringify(ps.question.options) === JSON.stringify(s0.q[0].options), ps);
  const right = steps.map((x) => s0.q[0].options.indexOf(x));
  ok("incomplete or repeated order refused", !!(await send(p1, 0, right.slice(1))).error && !!(await send(p1, 0, [0, 0, 1, 2])).error && !!(await send(p1, 0, [0, 1, 2, 9])).error);
  await send(p1, 0, right); await send(p2, 0, [...right].reverse());
  await as(A, "select host_reveal($1,0)", [g]);
  ps = await state(p1); ok("right order scores", ps.my_answer.is_correct === true && ps.score > 0 && ps.correct_indexes.join() === right.join() && ps.streak === 1, ps);
  const before = ps.score; ps = await state(p2); ok("wrong order does not, and is kept as given", ps.my_answer.is_correct === false && ps.my_answer.option_indexes.join() === [...right].reverse().join(), ps);
  ok("no second vote after the answer is shown", !(await as(A, "select host_revote($1,0)", [g])).error && !(await snap()).q[0].first_votes);

  await as(A, "select host_next($1,0)", [g]); await skipLead(g);
  await send(p1, 1, [0]); await send(p2, 1, [1]);
  ok("only the host reopens a question", !!(await as(B, "select host_revote($1,1)", [g])).error && !!(await as(null, "select host_revote($1,1)", [g])).error);
  r = await as(A, "select host_revote($1,1)", [g]); s0 = await snap();
  ok("first votes kept as numbers", !r.error && JSON.stringify(s0.q[1].first_votes) === JSON.stringify({ right: 1, counts: [1, 1, 0], answered: 2 }), s0.q[1].first_votes ?? r);
  const row = async (p) => (await as(A, "select score, streak from live_players where id=$1", [p.player_id])).rows[0];
  ok("points and streaks are put back", (await row(p1)).score === before && (await row(p1)).streak === 1 && (await row(p2)).score === 0 && (await row(p2)).streak === 0, [await row(p1), await row(p2)]);
  ps = await state(p1); ok("phones may answer again, without the numbers", ps.revote === true && ps.my_answer === null && !JSON.stringify(ps).includes("first_votes"), ps);
  await skipLead(g); await send(p1, 1, [1]); await as(A, "select host_revote($1,1)", [g]);
  ok("only one second vote", (await as(A, "select count(*)::int c from live_answers where game_id=$1 and question_index=1", [g])).rows[0].c === 1);
  await as(A, "select host_reveal($1,1)", [g]); ps = await state(p1); ok("the second answer counts", ps.my_answer.is_correct && ps.streak === 2 && ps.score > before, ps);
  await as(A, "select host_next($1,1)", [g]); await skipLead(g);
  ok("not for written answers", /answered twice/.test((await as(A, "select host_revote($1,2)", [g])).error ?? ""));
  await as(A, "select host_end_game($1)", [g]);
  r = (await as(A, "select host_game_report($1) as r", [g])).rows[0].r; ok("report has the first votes", r.questions[1].first_votes.right === 1 && r.questions[0].first_votes === null, r.questions);
  const ch = (await as(A, "select host_create_game($1, 20, 'challenge', null, true, true) as id", [oq])).rows[0].id;
  ok("homework mixes the options too", (await snap(ch)).q.filter((q) => q.type === "ordering").every((q) => JSON.stringify(q.options) !== JSON.stringify(q.corrects)));
  await as(A, "select host_end_game($1)", [ch]);
}

// ---------- Classes (0016) ----------
if (files.some((f) => f.startsWith("0016"))) {
  const save = (uid, id, name, list) => as(uid, "select save_class($1,$2,$3::jsonb) as id", [id, name, JSON.stringify(list)]);
  r = await save(A, null, "7/2", [{ name: " Ana   Krasniqi " }, { name: "Beni Hoxha" }, { name: "Arbnora Krasniqi-Berisha" }, { name: "" }]);
  const cls = r.rows?.[0]?.id; ok("class saved", !!cls, r);
  const students = async () => (await as(A, "select id, name from class_students where class_id=$1 order by name", [cls])).rows;
  let st = await students(); ok("names tidied, blanks dropped", st.map((x) => x.name).join() === "Ana Krasniqi,Arbnora Krasniqi-Berisha,Beni Hoxha", st);
  ok("others see no classes", (await as(B, "select * from classes")).rows.length === 0 && (await as(B, "select * from class_students")).rows.length === 0);
  ok("anon cannot read classes", !!(await as(null, "select * from class_students")).error);
  ok("no writing around save_class", !!(await as(A, "insert into class_students(class_id,name) values ($1,'x')", [cls])).error);
  ok("others cannot change it", !!(await save(B, cls, "x", [{ name: "y" }])).error);
  ok("same name twice refused", /same name/.test((await save(A, null, "x", [{ name: "Ana" }, { name: "ana" }])).error ?? ""));
  ok("empty class refused", !!(await save(A, null, "x", [])).error);
  const other = (await save(B, null, "B class", [{ name: "Zed" }])).rows[0].id;

  const cq = (await as(A, "select save_quiz(null, 'Klasa', '', $1::jsonb) as id", [JSON.stringify([
    { question_text: "a", question_type: "multiple_choice", options: ["1", "2"], correct_answer: "1" },
    { question_text: "p", question_type: "poll", options: ["1", "2"] },
    { question_text: "b", question_type: "multiple_choice", options: ["1", "2"], correct_answer: "1" }])])).rows[0].id;
  const g = (await as(A, "select host_create_game($1, 20) as id", [cq])).rows[0].id;
  ok("someone else's class refused", !!(await as(A, "select host_set_class($1,$2)", [g, other])).error);
  r = await as(A, "select host_set_class($1,$2)", [g, cls]); ok("class chosen", !r.error, r);
  const code = (await as(A, "select code from live_games where id=$1", [g])).rows[0].code;
  const find = async () => (await as(null, "select find_game($1) as f", [code])).rows[0].f;
  let f = await find(); ok("join screen gets the names", f.class_name === "7/2" && f.students.length === 3 && !f.students[0].taken, f);
  r = await as(null, "select join_game($1,'Hacker')", [code]); ok("no made-up names", /class list/.test(r.error ?? ""), r);
  const zed = (await as(B, "select id from class_students")).rows[0].id;
  ok("nor a student of another class", !!(await as(null, "select join_class_game($1,$2)", [code, zed])).error);
  const joinAs = (n) => as(null, "select join_class_game($1,$2,'🦊') as j", [code, st.find((x) => x.name.startsWith(n)).id]);
  r = await joinAs("Arbnora"); const arb = r.rows?.[0]?.j; ok("joins with the full name", arb?.nickname === "Arbnora Krasniqi-Berisha", r);
  ok("a name can only be used once", /already joined/.test((await joinAs("Arbnora")).error ?? ""));
  const ana = (await joinAs("Ana")).rows[0].j;
  f = await find(); ok("used names are marked", f.students.filter((x) => x.taken).length === 2, f);
  ok("class fixed once someone joined", !!(await as(A, "select host_set_class($1,null)", [g])).error);
  await as(A, "select host_next($1,-1)", [g]); await skipLead(g);
  await as(null, "select submit_answer($1,$2,0,0)", [ana.player_id, ana.token]);
  await as(null, "select submit_answer($1,$2,0,1)", [arb.player_id, arb.token]);
  const book = async () => (await as(A, "select class_gradebook($1) as b", [cls])).rows[0].b;
  let bk = await book(); ok("a running game is marked open", bk.games.length === 1 && bk.games[0].open === true && bk.games[0].scored === 1, bk);
  await as(A, "select host_reveal($1,0)", [g]); await as(A, "select host_next($1,0)", [g]); await as(A, "select host_end_game($1)", [g]);
  bk = await book(); ok("polls and unplayed questions do not count", !bk.games[0].open && bk.games[0].scored === 1, bk);
  ok("results per student", bk.results.length === 2 && bk.results.find((x) => x.student_id === st[0].id).correct === 1, bk);
  ok("others cannot read the gradebook", !!(await as(B, "select class_gradebook($1)", [cls])).error && !!(await as(null, "select class_gradebook($1)", [cls])).error);
  // ---------- Marks entered by hand (0017) ----------
  if (files.some((x) => x.startsWith("0017"))) {
    const [ana1, arb1, beni1] = st.map((x) => x.id);
    const mark = (uid, student, pts, max, exc) => as(uid, "select set_class_mark($1,$2,$3,$4,$5)", [g, student, pts, max, exc]);
    r = await mark(A, beni1, 7.5, 10, false); ok("make-up result saved", !r.error, r);
    bk = await book(); ok("gradebook gets the make-up", bk.marks.length === 1 && bk.marks[0].points === 7.5 && bk.marks[0].game_id === g && bk.tests.length === 0, bk.marks);
    r = await mark(A, beni1, null, null, true); bk = await book(); ok("excusing replaces it", bk.marks.length === 1 && bk.marks[0].excused && bk.marks[0].points === null, bk.marks);
    ok("too many points refused", /between 0/.test((await mark(A, beni1, 11, 10, false)).error ?? ""));
    ok("points need a maximum", /maximum/.test((await mark(A, beni1, 1, null, false)).error ?? ""));
    ok("others cannot mark", !!(await mark(B, beni1, 1, 1, false)).error && !!(await mark(null, beni1, 1, 1, false)).error);
    ok("nor a student of another class", !!(await mark(A, zed, 1, 1, false)).error);
    await mark(A, beni1, null, null, false); ok("mark removed", (await book()).marks.length === 0);
    const test = (uid, id, marks, title = "Test me shkrim", max = 20) => as(uid, "select save_class_test($1,$2,$3,'2026-01-15',$4,$5::jsonb) as id", [cls, id, title, max, JSON.stringify(marks)]);
    r = await test(A, null, [{ student_id: ana1, points: 18.5 }, { student_id: arb1, points: null, excused: true }, { student_id: beni1, points: null }, { student_id: zed, points: 3 }]);
    const tid = r.rows?.[0]?.id; ok("paper test saved", !!tid, r);
    bk = await book(); ok("test and marks in the gradebook", bk.tests.length === 1 && bk.tests[0].held_on === "2026-01-15" && bk.marks.length === 3 && bk.marks.filter((m) => m.excused).length === 1, bk);
    r = await test(A, tid, [{ student_id: ana1, points: 0 }], "Tjetër"); bk = await book();
    ok("changing a test replaces its marks", !r.error && bk.tests[0].title === "Tjetër" && bk.marks.length === 1 && bk.marks[0].points === 0, bk);
    ok("test checks", !!(await test(A, null, [], " ")).error && !!(await test(A, null, [], "x", 0)).error && !!(await test(A, null, [{ student_id: ana1, points: 21 }])).error);
    ok("others cannot touch tests", !!(await test(B, tid, [])).error && !!(await as(B, "select delete_class_test($1)", [tid])).error && !!(await as(null, "select delete_class_test($1)", [tid])).error);
    ok("tables are closed", !!(await as(A, "select * from class_marks")).error && !!(await as(null, "select * from class_tests")).error);
    r = await as(A, "select delete_class_test($1)", [tid]); bk = await book(); ok("test deleted with its marks", !r.error && bk.tests.length === 0 && bk.marks.length === 0, bk);
    await mark(A, beni1, 1, 2, false); // removed with the student below
  }
  await save(A, cls, "8/2", [{ id: st[0].id, name: "Ana K." }, { id: zed, name: "New" }]);
  bk = await book(); ok("renaming keeps results, removing keeps the game", bk.name === "8/2" && bk.students.length === 2 && bk.results.length === 1 && bk.results[0].student_id === st[0].id && !bk.marks?.length, bk);
  ok("the other class is untouched", (await as(B, "select name from class_students")).rows[0].name === "Zed");
  r = await as(A, "delete from classes where id=$1 returning id", [cls]); ok("class deleted", r.rows?.length === 1, r);
  r = await as(A, "select host_game_report($1) as r", [g]); ok("its reports stay", r.rows?.[0]?.r.players.length === 2, r);
}

console.log(fail ? `${fail} FAILED` : "All SQL tests passed");
process.exit(fail ? 1 : 0);
