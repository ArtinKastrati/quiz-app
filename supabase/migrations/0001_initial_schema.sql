-- Stop if this database already has migration 0005 or later: running this
-- older file again would replace newer functions (for example save_quiz,
-- which would then drop extra correct answers). Nothing below runs.
do $guard$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'questions' and column_name = 'correct_answers') then
    raise exception 'Old migration: this database already has migration 0005 or later. Do not run 0001-0004 again. To repair, run 0005 and every later migration again, in order.'
      using hint = 'Migrim i vjetër: databaza ka tashmë migrimet e reja. Mos i ekzekuto sërish 0001-0004. Për ta rregulluar, ekzekuto sërish 0005 dhe të gjitha migrimet pas tij, me radhë.';
  end if;
end
$guard$;

-- =====================================================================
-- Quiz App - initial schema
-- Run this whole file once in the Supabase SQL Editor (or via the CLI:
-- `supabase db push`). It is safe to re-run: every object is created
-- with IF NOT EXISTS / OR REPLACE, and policies are dropped first.
-- =====================================================================


-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.quizzes (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  title        text not null check (char_length(trim(title)) between 1 and 200),
  description  text not null default '' check (char_length(description) <= 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.questions (
  id              uuid primary key default gen_random_uuid(),
  quiz_id         uuid not null references public.quizzes (id) on delete cascade,
  question_text   text not null check (char_length(trim(question_text)) between 1 and 1000),
  question_type   text not null check (question_type in ('multiple_choice', 'true_false')),
  options         jsonb not null check (
                    jsonb_typeof(options) = 'array'
                    and jsonb_array_length(options) between 2 and 6
                  ),
  correct_answer  text not null,
  position        integer not null default 0,
  created_at      timestamptz not null default now(),
  -- the correct answer must be one of the options
  constraint questions_correct_answer_in_options check (options ? correct_answer)
);

create table if not exists public.quiz_results (
  id               uuid primary key default gen_random_uuid(),
  quiz_id          uuid not null references public.quizzes (id) on delete cascade,
  user_id          uuid references auth.users (id) on delete set null, -- null = guest
  score            integer not null check (score >= 0),
  total_questions  integer not null check (total_questions > 0),
  percentage       numeric(5, 2) not null check (percentage between 0 and 100),
  created_at       timestamptz not null default now(),
  constraint quiz_results_score_lte_total check (score <= total_questions)
);

create index if not exists quizzes_user_created_idx on public.quizzes (user_id, created_at desc);
create index if not exists questions_quiz_position_idx on public.questions (quiz_id, position);
create index if not exists quiz_results_quiz_idx on public.quiz_results (quiz_id, created_at desc);
create index if not exists quiz_results_user_idx on public.quiz_results (user_id);

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

-- Create a profile row automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep quizzes.updated_at current.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists quizzes_set_updated_at on public.quizzes;
create trigger quizzes_set_updated_at
  before update on public.quizzes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- save_quiz: create or update a quiz and all of its questions in a
-- single transaction. Runs with the caller's rights (SECURITY INVOKER),
-- so Row Level Security still applies to every statement.
--
-- p_questions is a JSON array of:
--   { "question_text": text, "question_type": "multiple_choice" | "true_false",
--     "options": [text, ...], "correct_answer": text }
-- ---------------------------------------------------------------------
create or replace function public.save_quiz(
  p_quiz_id     uuid,
  p_title       text,
  p_description text,
  p_questions   jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'You must be signed in to save a quiz.' using errcode = '28000';
  end if;

  if coalesce(trim(p_title), '') = '' then
    raise exception 'Quiz title is required.' using errcode = '22023';
  end if;

  if p_questions is null
     or jsonb_typeof(p_questions) <> 'array'
     or jsonb_array_length(p_questions) = 0 then
    raise exception 'A quiz needs at least one question.' using errcode = '22023';
  end if;

  if p_quiz_id is null then
    insert into public.quizzes (user_id, title, description)
    values (v_uid, trim(p_title), trim(coalesce(p_description, '')))
    returning id into v_id;
  else
    update public.quizzes
       set title = trim(p_title),
           description = trim(coalesce(p_description, ''))
     where id = p_quiz_id
       and user_id = v_uid
    returning id into v_id;

    if v_id is null then
      raise exception 'Quiz not found.' using errcode = 'P0002';
    end if;

    delete from public.questions where quiz_id = v_id;
  end if;

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, position)
  select v_id,
         trim(q ->> 'question_text'),
         q ->> 'question_type',
         q -> 'options',
         q ->> 'correct_answer',
         (ord - 1)::integer
    from jsonb_array_elements(p_questions) with ordinality as t (q, ord);

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------

alter table public.profiles     enable row level security;
alter table public.quizzes      enable row level security;
alter table public.questions    enable row level security;
alter table public.quiz_results enable row level security;

-- profiles: a user can see and update only their own profile.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- quizzes: full CRUD on own quizzes only.
drop policy if exists "quizzes_select_own" on public.quizzes;
create policy "quizzes_select_own" on public.quizzes
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "quizzes_insert_own" on public.quizzes;
create policy "quizzes_insert_own" on public.quizzes
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "quizzes_update_own" on public.quizzes;
create policy "quizzes_update_own" on public.quizzes
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "quizzes_delete_own" on public.quizzes;
create policy "quizzes_delete_own" on public.quizzes
  for delete to authenticated using (user_id = (select auth.uid()));

-- questions: allowed when the parent quiz belongs to the user.
drop policy if exists "questions_select_own" on public.questions;
create policy "questions_select_own" on public.questions
  for select to authenticated using (
    exists (select 1 from public.quizzes q
            where q.id = questions.quiz_id and q.user_id = (select auth.uid()))
  );

drop policy if exists "questions_insert_own" on public.questions;
create policy "questions_insert_own" on public.questions
  for insert to authenticated with check (
    exists (select 1 from public.quizzes q
            where q.id = questions.quiz_id and q.user_id = (select auth.uid()))
  );

drop policy if exists "questions_update_own" on public.questions;
create policy "questions_update_own" on public.questions
  for update to authenticated
  using (
    exists (select 1 from public.quizzes q
            where q.id = questions.quiz_id and q.user_id = (select auth.uid()))
  )
  with check (
    exists (select 1 from public.quizzes q
            where q.id = questions.quiz_id and q.user_id = (select auth.uid()))
  );

drop policy if exists "questions_delete_own" on public.questions;
create policy "questions_delete_own" on public.questions
  for delete to authenticated using (
    exists (select 1 from public.quizzes q
            where q.id = questions.quiz_id and q.user_id = (select auth.uid()))
  );

-- quiz_results: users record and read their own results for their own quizzes.
drop policy if exists "quiz_results_select_own" on public.quiz_results;
create policy "quiz_results_select_own" on public.quiz_results
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "quiz_results_insert_own" on public.quiz_results;
create policy "quiz_results_insert_own" on public.quiz_results
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.quizzes q
                where q.id = quiz_results.quiz_id and q.user_id = (select auth.uid()))
  );

drop policy if exists "quiz_results_delete_own" on public.quiz_results;
create policy "quiz_results_delete_own" on public.quiz_results
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- Privileges (explicit, so the schema works regardless of project defaults)
-- ---------------------------------------------------------------------

revoke all on public.profiles, public.quizzes, public.questions, public.quiz_results from anon;
grant select, update                 on public.profiles     to authenticated;
grant select, insert, update, delete on public.quizzes      to authenticated;
grant select, insert, update, delete on public.questions    to authenticated;
grant select, insert, delete         on public.quiz_results to authenticated;

revoke execute on function public.save_quiz(uuid, text, text, jsonb) from public, anon;
grant  execute on function public.save_quiz(uuid, text, text, jsonb) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
