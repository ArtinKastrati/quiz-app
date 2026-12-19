-- Quizzo: the public library.
--
--  * A teacher can publish a quiz. Every signed-in teacher can then find it,
--    preview it and add a copy to their own quizzes. The original stays with
--    its owner, who can take it out of the library at any time.
--  * quizzes.copied_from remembers which quiz a copy was made from (also for
--    share links), so the library can say how many teachers use a quiz.
--  * Teachers can report a quiz. Three different teachers reporting it hide
--    it from the library until the site owner looks at it:
--      update public.quiz_publications set hidden = false where quiz_id = '...';
--
-- Only totals are shown: never who copied a quiz, nor anyone's email.
-- Run after 0012. Safe to run more than once.

-- No foreign key on purpose: deleting an original must not touch the copies.
alter table public.quizzes add column if not exists copied_from uuid;
create index if not exists quizzes_copied_from_idx on public.quizzes (copied_from) where copied_from is not null;

create table if not exists public.quiz_publications (
  quiz_id      uuid primary key references public.quizzes (id) on delete cascade,
  active       boolean not null default true,
  -- The name shown in the library, chosen by the teacher.
  author_name  text not null check (char_length(trim(author_name)) between 2 and 40),
  subject      text not null check (subject in ('matematike', 'shqip', 'anglisht', 'gjuhe', 'histori', 'gjeografi', 'biologji', 'fizike',
                                                'kimi', 'informatike', 'qytetari', 'arte', 'sport', 'tjeter')),
  level        text check (level in ('1-5', '6-9', '10-12', 'uni')),
  hidden       boolean not null default false,
  published_at timestamptz not null default now()
);

create table if not exists public.quiz_reports (
  quiz_id    uuid not null references public.quiz_publications (quiz_id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  reason     text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (quiz_id, user_id)
);

-- Owners read the state of their own quizzes; everything else goes through
-- the functions below.
alter table public.quiz_publications enable row level security;
alter table public.quiz_reports enable row level security;
revoke all on public.quiz_publications from anon, authenticated;
revoke all on public.quiz_reports from anon, authenticated;
grant select on public.quiz_publications to authenticated;
drop policy if exists "Owners read their publications" on public.quiz_publications;
create policy "Owners read their publications" on public.quiz_publications
  for select to authenticated
  using (exists (select 1 from public.quizzes q where q.id = quiz_id and q.user_id = auth.uid()));

-- Lower case, and without ë and ç, so "gjeometri e siperfaqes" is found too.
create or replace function public.search_text(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(coalesce(p_text, '')), 'ëçËÇ', 'ecec');
$$;

-- A quiz's content without ids, to tell whether a copy was changed.
create or replace function public.quiz_fingerprint(p_quiz_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select md5(coalesce(string_agg(concat_ws('|', question_text, question_type, options::text, correct_answers::text), '§' order by position), ''))
    from public.questions where quiz_id = p_quiz_id;
$$;

-- ---------------------------------------------------------------------
-- Publishing
-- ---------------------------------------------------------------------
create or replace function public.publish_quiz(p_quiz_id uuid, p_author text, p_subject text, p_level text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz   public.quizzes;
  v_author text := trim(regexp_replace(coalesce(p_author, ''), '[[:cntrl:]]|\s+', ' ', 'g'));
begin
  select * into v_quiz from public.quizzes where id = p_quiz_id and user_id = auth.uid();
  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;
  if char_length(v_author) not between 2 and 40 or position('@' in v_author) > 0 then
    raise exception 'Enter the name to show in the library.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.questions where quiz_id = v_quiz.id) then
    raise exception 'This quiz has no questions.' using errcode = '22023';
  end if;
  -- Someone else's quiz, unchanged, would only fill the library with doubles.
  if v_quiz.copied_from is not null
     and exists (select 1 from public.quizzes where id = v_quiz.copied_from and user_id <> auth.uid())
     and public.quiz_fingerprint(v_quiz.id) = public.quiz_fingerprint(v_quiz.copied_from) then
    raise exception 'This is an unchanged copy of another teacher''s quiz.' using errcode = '22023';
  end if;

  insert into public.quiz_publications as p (quiz_id, author_name, subject, level)
  values (v_quiz.id, v_author, p_subject, nullif(p_level, ''))
  on conflict (quiz_id) do update
     set author_name = excluded.author_name, subject = excluded.subject, level = excluded.level,
         published_at = case when p.active then p.published_at else now() end,
         active = true;
end;
$$;

create or replace function public.unpublish_quiz(p_quiz_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- The row stays, so taking a quiz down and up again keeps its reports.
  update public.quiz_publications set active = false
   where quiz_id = p_quiz_id
     and exists (select 1 from public.quizzes where id = p_quiz_id and user_id = auth.uid());
  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- The library
-- ---------------------------------------------------------------------
create or replace function public.public_quizzes(
  p_search  text default '',
  p_subject text default null,
  p_level   text default null,
  p_sort    text default 'popular',
  p_offset  integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_like text := '%' || replace(replace(replace(public.search_text(left(trim(coalesce(p_search, '')), 80)), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  return (
    with found as (
      select q.id, q.title, q.description, q.tags, q.user_id, p.author_name, p.subject, p.level, p.published_at,
             (select count(*) from public.questions x where x.quiz_id = q.id) as question_count,
             (select count(distinct c.user_id) from public.quizzes c where c.copied_from = q.id and c.user_id <> q.user_id) as uses
        from public.quiz_publications p
        join public.quizzes q on q.id = p.quiz_id
       where p.active and not p.hidden
         and not exists (select 1 from public.quiz_reports r where r.quiz_id = q.id and r.user_id = auth.uid())
         and (p_subject is null or p.subject = p_subject)
         -- A quiz without a level suits every level.
         and (p_level is null or p.level = p_level or p.level is null)
         and (v_like = '%%'
              or public.search_text(q.title) like v_like
              or public.search_text(q.description) like v_like
              or public.search_text(p.author_name) like v_like
              or public.search_text(array_to_string(q.tags, ' ')) like v_like
              or exists (select 1 from public.questions x where x.quiz_id = q.id and public.search_text(x.question_text) like v_like))
    ), page as (
      select * from found
       where question_count > 0
       order by case when p_sort = 'new' then null else uses end desc nulls last, published_at desc, id
       limit 24 offset greatest(coalesce(p_offset, 0), 0)
    )
    select jsonb_build_object(
      'total', (select count(*) from found where question_count > 0),
      'items', coalesce((select jsonb_agg(jsonb_build_object(
                 'id', id, 'title', title, 'description', description, 'tags', tags,
                 'author', author_name, 'subject', subject, 'level', level, 'published_at', published_at,
                 'question_count', question_count, 'uses', uses, 'mine', user_id = auth.uid()
               ) order by case when p_sort = 'new' then null else uses end desc nulls last, published_at desc, id) from page), '[]'::jsonb))
  );
end;
$$;

-- A published quiz this teacher may open (their own also while hidden).
create or replace function public.require_public_quiz(p_quiz_id uuid)
returns public.quizzes
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_quiz public.quizzes;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  select q.* into v_quiz
    from public.quizzes q
    join public.quiz_publications p on p.quiz_id = q.id
   where q.id = p_quiz_id and p.active and (not p.hidden or q.user_id = auth.uid());
  if not found then
    raise exception 'This quiz is not in the library any more.' using errcode = 'P0002';
  end if;
  return v_quiz;
end;
$$;

create or replace function public.public_quiz_preview(p_quiz_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_quiz public.quizzes := public.require_public_quiz(p_quiz_id);
  v_pub  public.quiz_publications;
begin
  select * into v_pub from public.quiz_publications where quiz_id = v_quiz.id;
  return jsonb_build_object(
    'title', v_quiz.title,
    'description', v_quiz.description,
    'tags', v_quiz.tags,
    'author', v_pub.author_name,
    'subject', v_pub.subject,
    'level', v_pub.level,
    'published_at', v_pub.published_at,
    'mine', v_quiz.user_id = auth.uid(),
    'uses', (select count(distinct c.user_id) from public.quizzes c where c.copied_from = v_quiz.id and c.user_id <> v_quiz.user_id),
    -- The copy this teacher already has, if any.
    'my_copy', (select c.id from public.quizzes c where c.copied_from = v_quiz.id and c.user_id = auth.uid() and v_quiz.user_id <> auth.uid()
                 order by c.created_at desc limit 1),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'question_text', q.question_text,
               'question_type', q.question_type,
               'options', q.options,
               'correct_answer', q.correct_answer,
               'correct_answers', q.correct_answers,
               'select_all', q.select_all,
               'points', q.points,
               'image_url', q.image_url,
               'time_limit', q.time_limit,
               'explanation', q.explanation
             ) order by q.position), '[]'::jsonb)
        from public.questions q
       where q.quiz_id = v_quiz.id));
end;
$$;

-- ---------------------------------------------------------------------
-- Copies. Internal: the callers below check that the copy is allowed.
-- ---------------------------------------------------------------------
create or replace function public.copy_quiz_to_me(p_source uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.quizzes (user_id, title, description, tags, copied_from)
  select auth.uid(), title, description, tags, id from public.quizzes where id = p_source
  returning id into v_id;

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, correct_answers,
                                select_all, position, time_limit, points, image_url, explanation)
  select v_id, question_text, question_type, options, correct_answer, correct_answers,
         select_all, position, time_limit, points, image_url, explanation
    from public.questions
   where quiz_id = p_source;
  return v_id;
end;
$$;

create or replace function public.copy_public_quiz(p_quiz_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz public.quizzes := public.require_public_quiz(p_quiz_id);
begin
  return public.copy_quiz_to_me(v_quiz.id);
end;
$$;

create or replace function public.copy_shared_quiz(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_source uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  select id into v_source from public.quizzes where share_token = p_token and p_token is not null;
  if not found then
    raise exception 'This share link does not work any more.' using errcode = 'P0002';
  end if;
  return public.copy_quiz_to_me(v_source);
end;
$$;

-- ---------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------
create or replace function public.report_public_quiz(p_quiz_id uuid, p_reason text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz public.quizzes := public.require_public_quiz(p_quiz_id);
begin
  if v_quiz.user_id = auth.uid() then
    raise exception 'You cannot report your own quiz.' using errcode = '22023';
  end if;
  insert into public.quiz_reports (quiz_id, user_id, reason)
  values (v_quiz.id, auth.uid(), left(trim(coalesce(p_reason, '')), 500))
  on conflict (quiz_id, user_id) do update set reason = excluded.reason;
  update public.quiz_publications set hidden = true
   where quiz_id = v_quiz.id and (select count(*) from public.quiz_reports where quiz_id = v_quiz.id) >= 3;
end;
$$;

revoke execute on function public.search_text(text) from public, anon, authenticated;
revoke execute on function public.quiz_fingerprint(uuid) from public, anon, authenticated;
revoke execute on function public.require_public_quiz(uuid) from public, anon, authenticated;
revoke execute on function public.copy_quiz_to_me(uuid) from public, anon, authenticated;
revoke execute on function public.publish_quiz(uuid, text, text, text) from public, anon;
revoke execute on function public.unpublish_quiz(uuid) from public, anon;
revoke execute on function public.public_quizzes(text, text, text, text, integer) from public, anon;
revoke execute on function public.public_quiz_preview(uuid) from public, anon;
revoke execute on function public.copy_public_quiz(uuid) from public, anon;
revoke execute on function public.copy_shared_quiz(uuid) from public, anon;
revoke execute on function public.report_public_quiz(uuid, text) from public, anon;
grant execute on function public.publish_quiz(uuid, text, text, text) to authenticated;
grant execute on function public.unpublish_quiz(uuid) to authenticated;
grant execute on function public.public_quizzes(text, text, text, text, integer) to authenticated;
grant execute on function public.public_quiz_preview(uuid) to authenticated;
grant execute on function public.copy_public_quiz(uuid) to authenticated;
grant execute on function public.copy_shared_quiz(uuid) to authenticated;
grant execute on function public.report_public_quiz(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Should show three rows: copy_public_quiz, public_quizzes and publish_quiz.
select proname from pg_proc
 where pronamespace = 'public'::regnamespace and proname in ('publish_quiz', 'public_quizzes', 'copy_public_quiz')
 order by 1;
