-- =====================================================================
-- Quiz App - polls and image uploads
--  * New question type 'poll' (Sondazh): no correct answer and no points.
--    Players pick what they think; the class sees the results. A poll
--    never breaks an answer streak.
--  * Storage bucket "quiz-images" so teachers can upload pictures instead
--    of pasting links. Each teacher writes only to their own folder; the
--    pictures are public so players can see them.
-- Run after 0005_multiple_answers.sql. Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Questions: poll type
-- ---------------------------------------------------------------------

alter table public.questions drop constraint if exists questions_question_type_check;
alter table public.questions add constraint questions_question_type_check
  check (question_type in ('multiple_choice', 'true_false', 'poll'));

-- A poll has no correct answer.
alter table public.questions alter column correct_answer drop not null;
alter table public.questions alter column correct_answers set default '[]'::jsonb;

alter table public.questions drop constraint if exists questions_correct_answer_in_options;
alter table public.questions add constraint questions_correct_answer_in_options
  check ((question_type = 'poll' and correct_answer is null)
      or (question_type <> 'poll' and correct_answer is not null and options ? correct_answer));

alter table public.questions drop constraint if exists questions_correct_answers_check;
alter table public.questions add constraint questions_correct_answers_check
  check (jsonb_typeof(correct_answers) = 'array'
         and options @> correct_answers
         and ((question_type = 'poll' and jsonb_array_length(correct_answers) = 0)
           or (question_type <> 'poll' and jsonb_array_length(correct_answers) >= 1)));

create or replace function public.questions_sync_correct()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.question_type = 'poll' then
    new.correct_answers := '[]'::jsonb;
    new.correct_answer := null;
    new.select_all := false;
    new.points := 0;
    return new;
  end if;

  if new.correct_answers is null
     or jsonb_typeof(new.correct_answers) <> 'array'
     or jsonb_array_length(new.correct_answers) = 0 then
    new.correct_answers := jsonb_build_array(new.correct_answer);
  else
    -- Drop duplicates, keep the order.
    new.correct_answers := (
      select jsonb_agg(v order by ord)
        from (select distinct on (v) v, ord
                from jsonb_array_elements(new.correct_answers) with ordinality as t (v, ord)
               order by v, ord) d);
  end if;
  new.correct_answer := new.correct_answers ->> 0;

  if new.question_type = 'true_false' and jsonb_array_length(new.correct_answers) > 1 then
    raise exception 'A true/false question has exactly one correct answer.' using errcode = '22023';
  end if;
  if new.question_type <> 'multiple_choice' or jsonb_array_length(new.correct_answers) < 2 then
    new.select_all := false;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Live games
-- ---------------------------------------------------------------------

-- Poll answers are neither right nor wrong.
alter table public.live_answers alter column is_correct drop not null;

create or replace function public.live_is_poll(p_question jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_question ->> 'type', '') = 'poll';
$$;

create or replace function public.live_corrects(p_question jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when public.live_is_poll(p_question) then '[]'::jsonb
              when jsonb_typeof(p_question -> 'corrects') = 'array' and jsonb_array_length(p_question -> 'corrects') > 0
              then p_question -> 'corrects'
              else jsonb_build_array(p_question ->> 'correct') end;
$$;

-- Answer options of polls can be shuffled too.
create or replace function public.live_shuffle(p_questions jsonb, p_shuffle_questions boolean, p_shuffle_answers boolean)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           case when p_shuffle_answers and q.value ->> 'type' in ('multiple_choice', 'poll')
                then jsonb_set(q.value, '{options}',
                       (select jsonb_agg(o.value order by random()) from jsonb_array_elements(q.value -> 'options') o))
                else q.value end
           order by case when p_shuffle_questions then random() else q.ord::double precision end), '[]'::jsonb)
    from jsonb_array_elements(p_questions) with ordinality as q (value, ord);
$$;

create or replace function public.host_reveal(p_game_id uuid, p_index integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if v_game.status <> 'question' or v_game.current_index <> p_index then
    return;
  end if;
  update public.live_games set status = 'reveal' where id = p_game_id;
  -- Players who did not answer lose their streak (not on a poll).
  if not public.live_is_poll(v_game.questions -> p_index) then
    update public.live_players p set streak = 0
     where p.game_id = p_game_id
       and not exists (select 1 from public.live_answers a
                       where a.player_id = p.id and a.question_index = p_index);
  end if;
end;
$$;

create or replace function public.challenge_next(p_player_id uuid, p_token uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player public.live_players := public.live_require_player(p_player_id, p_token);
  v_game   public.live_games;
  v_total  integer;
  v_answered boolean;
begin
  select * into v_game from public.live_games where id = v_player.game_id;
  if v_game.mode <> 'challenge' or v_game.status <> 'open' or v_game.ends_at <= now() or v_player.finished_at is not null then
    return;
  end if;
  v_total := jsonb_array_length(v_game.questions);

  if v_player.current_index >= 0 then
    v_answered := exists (select 1 from public.live_answers
                          where player_id = v_player.id and question_index = v_player.current_index);
    if not v_answered then
      if clock_timestamp() < v_player.question_started_at
           + make_interval(secs => public.live_question_limit(v_game, v_player.current_index)) then
        return; -- still answering
      end if;
      if not public.live_is_poll(v_game.questions -> v_player.current_index) then
        update public.live_players set streak = 0 where id = v_player.id;
      end if;
    end if;
  end if;

  if v_player.current_index + 1 >= v_total then
    update public.live_players set finished_at = now() where id = v_player.id;
  else
    update public.live_players
       set current_index = v_player.current_index + 1,
           question_started_at = clock_timestamp()
     where id = v_player.id;
  end if;
end;
$$;

-- Only the 5-argument version may exist (see 0005).
drop function if exists public.submit_answer(uuid, uuid, integer, integer);

create or replace function public.submit_answer(
  p_player_id      uuid,
  p_token          uuid,
  p_question_index integer,
  p_option_index   integer default null,
  p_option_indexes integer[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player   public.live_players := public.live_require_player(p_player_id, p_token);
  v_game     public.live_games;
  v_question jsonb;
  v_started  timestamptz;
  v_limit    integer;
  v_ms       integer;
  v_count    integer;
  v_picked   integer[];
  v_poll     boolean;
  v_correct  boolean;
  v_streak   integer;
  v_points   integer := 0;
  v_inserted uuid;
begin
  select * into v_game from public.live_games where id = v_player.game_id;

  if v_game.mode = 'challenge' then
    if v_game.status <> 'open' or v_game.ends_at <= now() or v_player.finished_at is not null
       or v_player.current_index <> p_question_index then
      return jsonb_build_object('accepted', false, 'reason', 'closed');
    end if;
    v_started := v_player.question_started_at;
  else
    if v_game.status <> 'question' or v_game.current_index <> p_question_index then
      return jsonb_build_object('accepted', false, 'reason', 'closed');
    end if;
    v_started := v_game.question_started_at;
  end if;

  v_limit := public.live_question_limit(v_game, p_question_index);
  v_ms := (extract(epoch from (clock_timestamp() - v_started)) * 1000)::integer;
  -- Answers only open after the lead-in (with a little slack for clocks).
  if v_ms < -500 then
    return jsonb_build_object('accepted', false, 'reason', 'early');
  end if;
  -- 1.5 s grace for network latency.
  if v_ms > v_limit * 1000 + 1500 then
    return jsonb_build_object('accepted', false, 'reason', 'late');
  end if;
  v_ms := greatest(v_ms, 0);

  v_question := v_game.questions -> p_question_index;
  v_count := jsonb_array_length(v_question -> 'options');
  v_poll := public.live_is_poll(v_question);

  select array_agg(distinct i order by i) into v_picked
    from unnest(coalesce(p_option_indexes, '{}'::integer[]) || p_option_index) as t (i)
   where i is not null;

  if v_picked is null
     or exists (select 1 from unnest(v_picked) as t (i) where i < 0 or i >= v_count)
     or (not public.live_select_all(v_question) and cardinality(v_picked) > 1) then
    raise exception 'Invalid answer.' using errcode = '22023';
  end if;

  if v_poll then
    v_correct := null;
    v_streak := v_player.streak; -- a poll neither builds nor breaks a streak
  else
    if public.live_select_all(v_question) then
      v_correct := v_picked = public.live_correct_indexes(v_question);
    else
      v_correct := v_picked[1] = any (public.live_correct_indexes(v_question));
    end if;
    v_streak := case when v_correct then v_player.streak + 1 else 0 end;
    if v_correct then
      v_points := public.live_points(least(v_ms, v_limit * 1000), v_limit, v_streak)
                  * coalesce(nullif(v_question ->> 'points', '')::integer, 1);
    end if;
  end if;

  insert into public.live_answers (game_id, player_id, question_index, option_index, option_indexes, is_correct, points, response_ms)
  values (v_game.id, v_player.id, p_question_index, v_picked[1], v_picked, v_correct, v_points, v_ms)
  on conflict (player_id, question_index) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('accepted', false, 'reason', 'already_answered');
  end if;

  update public.live_players set score = score + v_points, streak = v_streak where id = v_player.id;

  return jsonb_build_object('accepted', true);
end;
$$;

revoke execute on function public.live_is_poll(jsonb) from public;
grant execute on function public.live_is_poll(jsonb) to authenticated;
revoke execute on function public.submit_answer(uuid, uuid, integer, integer, integer[]) from public;
grant execute on function public.submit_answer(uuid, uuid, integer, integer, integer[]) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Image uploads (Supabase Storage). Skipped where there is no storage
-- schema, e.g. a plain Postgres used for tests.
-- ---------------------------------------------------------------------

do $storage$
begin
  if to_regclass('storage.buckets') is null or to_regclass('storage.objects') is null then
    raise notice 'No Supabase Storage here: skipping the quiz-images bucket.';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('quiz-images', 'quiz-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
  on conflict (id) do update
    set public = true,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

  -- Teachers upload into a folder named after their user id.
  execute 'drop policy if exists "quiz_images_insert_own" on storage.objects';
  execute $p$create policy "quiz_images_insert_own" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'quiz-images' and (storage.foldername(name))[1] = (select auth.uid())::text)$p$;

  execute 'drop policy if exists "quiz_images_select_own" on storage.objects';
  execute $p$create policy "quiz_images_select_own" on storage.objects
    for select to authenticated
    using (bucket_id = 'quiz-images' and (storage.foldername(name))[1] = (select auth.uid())::text)$p$;

  execute 'drop policy if exists "quiz_images_delete_own" on storage.objects';
  execute $p$create policy "quiz_images_delete_own" on storage.objects
    for delete to authenticated
    using (bucket_id = 'quiz-images' and (storage.foldername(name))[1] = (select auth.uid())::text)$p$;
end;
$storage$;

-- Make the API pick up the changed functions right away.
notify pgrst, 'reload schema';
