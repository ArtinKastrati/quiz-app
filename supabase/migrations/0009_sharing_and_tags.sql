-- Quizzo: share a quiz with other teachers, and tags to organize quizzes.
--
--  * A teacher can turn on a share link for a quiz. Any signed-in teacher
--    who opens the link sees a preview and can add a copy to their own
--    quizzes. The original never changes, and the link can be turned off.
--  * Quizzes get up to 10 short tags (e.g. "Matematikë", "Klasa 5").
--
-- Run after 0008. Safe to run more than once.

-- ---------------------------------------------------------------------
-- Tags
-- ---------------------------------------------------------------------
create or replace function public.quiz_tags_ok(p_tags text[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(p_tags) <= 10
     and coalesce((select bool_and(char_length(trim(t)) between 1 and 30 and t = trim(t)) from unnest(p_tags) as t), true);
$$;

alter table public.quizzes add column if not exists tags text[] not null default '{}';
alter table public.quizzes drop constraint if exists quizzes_tags_check;
alter table public.quizzes add constraint quizzes_tags_check check (public.quiz_tags_ok(tags));

-- ---------------------------------------------------------------------
-- Share links
-- ---------------------------------------------------------------------
alter table public.quizzes add column if not exists share_token uuid;
create unique index if not exists quizzes_share_token_key on public.quizzes (share_token) where share_token is not null;

-- Turn the share link of one of your quizzes on (returns the token) or off (returns null).
create or replace function public.set_quiz_sharing(p_quiz_id uuid, p_enabled boolean)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_token uuid;
begin
  update public.quizzes
     set share_token = case when p_enabled then coalesce(share_token, gen_random_uuid()) else null end
   where id = p_quiz_id and user_id = auth.uid()
  returning share_token into v_token;
  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;
  return v_token;
end;
$$;

-- What a signed-in teacher sees when opening a share link.
create or replace function public.shared_quiz_preview(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz public.quizzes;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  select * into v_quiz from public.quizzes where share_token = p_token and p_token is not null;
  if not found then
    raise exception 'This share link does not work any more.' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'title', v_quiz.title,
    'description', v_quiz.description,
    'mine', v_quiz.user_id = auth.uid(),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'question_text', q.question_text,
               'question_type', q.question_type,
               'options', q.options,
               'correct_answer', q.correct_answer,
               'correct_answers', q.correct_answers,
               'select_all', q.select_all,
               'points', q.points,
               'image_url', q.image_url
             ) order by q.position), '[]'::jsonb)
        from public.questions q
       where q.quiz_id = v_quiz.id));
end;
$$;

-- Add a copy of a shared quiz to your own quizzes. Returns the new quiz id.
create or replace function public.copy_shared_quiz(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quiz public.quizzes;
  v_id   uuid;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.' using errcode = '28000';
  end if;
  select * into v_quiz from public.quizzes where share_token = p_token and p_token is not null;
  if not found then
    raise exception 'This share link does not work any more.' using errcode = 'P0002';
  end if;

  insert into public.quizzes (user_id, title, description, tags)
  values (auth.uid(), v_quiz.title, v_quiz.description, v_quiz.tags)
  returning id into v_id;

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, correct_answers,
                                select_all, position, time_limit, points, image_url)
  select v_id, question_text, question_type, options, correct_answer, correct_answers,
         select_all, position, time_limit, points, image_url
    from public.questions
   where quiz_id = v_quiz.id;

  return v_id;
end;
$$;

revoke execute on function public.quiz_tags_ok(text[]) from public;
grant execute on function public.quiz_tags_ok(text[]) to authenticated;
revoke execute on function public.set_quiz_sharing(uuid, boolean) from public, anon;
grant execute on function public.set_quiz_sharing(uuid, boolean) to authenticated;
revoke execute on function public.shared_quiz_preview(uuid) from public, anon;
grant execute on function public.shared_quiz_preview(uuid) to authenticated;
revoke execute on function public.copy_shared_quiz(uuid) from public, anon;
grant execute on function public.copy_shared_quiz(uuid) to authenticated;

notify pgrst, 'reload schema';
