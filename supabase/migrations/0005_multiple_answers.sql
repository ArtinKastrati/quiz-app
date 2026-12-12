-- =====================================================================
-- Quiz App - multiple correct answers, deleting reports
--  * A multiple-choice question can have several correct answers.
--    With select_all = false, any one of them scores; with
--    select_all = true, players pick every correct answer (and only those).
--  * Live answers remember every option a player picked.
--  * Hosts can delete a game and its results from Reports.
--  * Copies of a quiz are titled "Kopje e …".
-- Run after 0004_game_features.sql. Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Questions: list of correct answers
-- ---------------------------------------------------------------------

alter table public.questions add column if not exists correct_answers jsonb;
alter table public.questions add column if not exists select_all boolean not null default false;

update public.questions set correct_answers = jsonb_build_array(correct_answer) where correct_answers is null;

-- Keeps correct_answer (the first correct option) and correct_answers in step,
-- so older code that only knows correct_answer keeps working.
create or replace function public.questions_sync_correct()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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

drop trigger if exists questions_sync_correct on public.questions;
create trigger questions_sync_correct
  before insert or update on public.questions
  for each row execute function public.questions_sync_correct();

alter table public.questions alter column correct_answers set not null;

alter table public.questions drop constraint if exists questions_correct_answers_check;
alter table public.questions add constraint questions_correct_answers_check
  check (jsonb_typeof(correct_answers) = 'array'
         -- polls (added in 0006) have no correct answer
         and (jsonb_array_length(correct_answers) >= 1 or question_type = 'poll')
         and options @> correct_answers);

-- save_quiz also stores correct_answers and select_all. correct_answer may
-- be left out of the payload; the trigger fills it in.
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

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, correct_answers,
                                select_all, position, time_limit, points, image_url)
  select v_id,
         trim(q ->> 'question_text'),
         q ->> 'question_type',
         q -> 'options',
         coalesce(q ->> 'correct_answer', q -> 'correct_answers' ->> 0),
         case when jsonb_typeof(q -> 'correct_answers') = 'array' then q -> 'correct_answers' end,
         coalesce((q ->> 'select_all')::boolean, false),
         (ord - 1)::integer,
         nullif(q ->> 'time_limit', '')::integer,
         coalesce(nullif(q ->> 'points', '')::integer, 1),
         nullif(trim(coalesce(q ->> 'image_url', '')), '')
    from jsonb_array_elements(p_questions) with ordinality as t (q, ord);

  return v_id;
end;
$$;

create or replace function public.duplicate_quiz(p_quiz_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_quiz public.quizzes;
  v_id   uuid;
begin
  select * into v_quiz from public.quizzes where id = p_quiz_id and user_id = auth.uid();
  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;

  insert into public.quizzes (user_id, title, description)
  values (auth.uid(), left('Kopje e ' || v_quiz.title, 200), v_quiz.description)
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

-- ---------------------------------------------------------------------
-- Live games
-- ---------------------------------------------------------------------

-- Every option a player picked (sorted). option_index stays the first one.
alter table public.live_answers add column if not exists option_indexes integer[];

-- Correct answers of a question in a game snapshot. Snapshots made before
-- this migration only have "correct".
create or replace function public.live_corrects(p_question jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case when jsonb_typeof(p_question -> 'corrects') = 'array' and jsonb_array_length(p_question -> 'corrects') > 0
              then p_question -> 'corrects'
              else jsonb_build_array(p_question ->> 'correct') end;
$$;

-- Indexes (0-based, sorted) of the correct options of a question.
create or replace function public.live_correct_indexes(p_question jsonb)
returns integer[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg((o.ord - 1)::integer order by o.ord), '{}')
    from jsonb_array_elements_text(p_question -> 'options') with ordinality as o (val, ord)
   where public.live_corrects(p_question) ? o.val;
$$;

-- True when players must pick every correct answer.
create or replace function public.live_select_all(p_question jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce((p_question ->> 'select_all')::boolean, false)
         and jsonb_array_length(public.live_corrects(p_question)) > 1;
$$;

create or replace function public.host_create_game(
  p_quiz_id  uuid,
  p_time_limit integer default 20,
  p_mode     text default 'live',
  p_ends_at  timestamptz default null,
  p_shuffle_questions boolean default false,
  p_shuffle_answers   boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_quiz      public.quizzes;
  v_questions jsonb;
  v_code      text;
  v_id        uuid;
  v_attempt   integer := 0;
  v_mode      text := coalesce(p_mode, 'live');
  v_ends_at   timestamptz;
begin
  if v_uid is null then
    raise exception 'You must be signed in to host a game.' using errcode = '28000';
  end if;
  if v_mode not in ('live', 'challenge') then
    raise exception 'Unknown game mode.' using errcode = '22023';
  end if;

  select * into v_quiz from public.quizzes where id = p_quiz_id and user_id = v_uid;
  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;

  select jsonb_agg(jsonb_build_object(
           'text', q.question_text,
           'type', q.question_type,
           'options', q.options,
           'correct', q.correct_answer,
           'corrects', q.correct_answers,
           'select_all', q.select_all,
           'time_limit', q.time_limit,
           'points', q.points,
           'image_url', q.image_url) order by q.position)
    into v_questions
    from public.questions q
   where q.quiz_id = v_quiz.id;

  if v_questions is null then
    raise exception 'This quiz has no questions.' using errcode = '22023';
  end if;

  if v_mode = 'challenge' then
    v_ends_at := coalesce(p_ends_at, now() + interval '7 days');
    if v_ends_at <= now() + interval '5 minutes' or v_ends_at > now() + interval '60 days' then
      raise exception 'Pick a deadline between 5 minutes and 60 days from now.' using errcode = '22023';
    end if;
    -- A challenge is shuffled once, up front.
    v_questions := public.live_shuffle(v_questions, coalesce(p_shuffle_questions, false), coalesce(p_shuffle_answers, false));
  end if;

  perform public.live_cleanup();

  loop
    v_attempt := v_attempt + 1;
    v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
    begin
      insert into public.live_games (host_id, quiz_id, quiz_title, code, questions, time_limit, mode, status, ends_at,
                                     shuffle_questions, shuffle_answers)
      values (v_uid, v_quiz.id, v_quiz.title, v_code, v_questions,
              least(greatest(coalesce(p_time_limit, 20), 5), 120),
              v_mode,
              case when v_mode = 'challenge' then 'open' else 'lobby' end,
              v_ends_at,
              coalesce(p_shuffle_questions, false), coalesce(p_shuffle_answers, false))
      returning id into v_id;
      return v_id;
    exception when unique_violation then
      if v_attempt >= 20 then
        raise exception 'Could not create a game code. Please try again.';
      end if;
    end;
  end loop;
end;
$$;

-- p_option_index: the one option picked. For a "pick all correct answers"
-- question, p_option_indexes holds every option picked.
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

  select array_agg(distinct i order by i) into v_picked
    from unnest(coalesce(p_option_indexes, '{}'::integer[]) || p_option_index) as t (i)
   where i is not null;

  if v_picked is null
     or exists (select 1 from unnest(v_picked) as t (i) where i < 0 or i >= v_count)
     or (not public.live_select_all(v_question) and cardinality(v_picked) > 1) then
    raise exception 'Invalid answer.' using errcode = '22023';
  end if;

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

-- Everything a player's screen needs, without leaking the correct answer
-- before the question is revealed (live) or answered (challenge).
create or replace function public.player_state(p_player_id uuid, p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player   public.live_players := public.live_require_player(p_player_id, p_token);
  v_game     public.live_games;
  v_status   text;
  v_index    integer;
  v_started  timestamptz;
  v_limit    integer;
  v_question jsonb;
  v_answer   public.live_answers;
  v_rank     integer;
  v_count    integer;
  v_score    integer;
  v_result   jsonb;
  v_hide     boolean;
  v_correct  integer[];
begin
  select * into v_game from public.live_games where id = v_player.game_id;

  if v_game.mode = 'challenge' then
    v_index := v_player.current_index;
    v_started := v_player.question_started_at;
    if v_game.status = 'finished' or v_game.ends_at <= now() or v_player.finished_at is not null then
      v_status := 'finished';
    elsif v_index < 0 then
      v_status := 'lobby';
    else
      select * into v_answer from public.live_answers where player_id = v_player.id and question_index = v_index;
      if v_answer.id is not null
         or clock_timestamp() > v_started + make_interval(secs => public.live_question_limit(v_game, v_index) + 1.5) then
        v_status := 'reveal';
      else
        v_status := 'question';
      end if;
    end if;
    v_hide := false;
  else
    v_status := v_game.status;
    v_index := v_game.current_index;
    v_started := v_game.question_started_at;
    -- While a question is open, show scores from before it, so the score
    -- does not give away whether an answer was right.
    v_hide := v_game.status = 'question';
  end if;

  select r.rank, r.total, r.shown into v_rank, v_count, v_score from (
    select p.id, s.shown, rank() over (order by s.shown desc) as rank, count(*) over () as total
      from public.live_players p
      left join public.live_answers a
        on a.player_id = p.id and a.question_index = v_index and v_hide
      cross join lateral (select p.score - coalesce(a.points, 0) as shown) s
     where p.game_id = v_game.id
  ) r where r.id = v_player.id;

  v_limit := case when v_index >= 0 and v_index < jsonb_array_length(v_game.questions)
                  then public.live_question_limit(v_game, v_index) else v_game.time_limit end;

  v_result := jsonb_build_object(
    'game_id', v_game.id,
    'mode', v_game.mode,
    'ends_at', v_game.ends_at,
    'quiz_title', v_game.quiz_title,
    'status', v_status,
    'current_index', v_index,
    'total_questions', jsonb_array_length(v_game.questions),
    'time_limit', v_limit,
    'question_started_at', v_started,
    'server_now', clock_timestamp(),
    'nickname', v_player.nickname,
    'score', v_score,
    'streak', case when v_hide then null else v_player.streak end,
    'rank', v_rank,
    'player_count', v_count
  );

  -- Who is just ahead, and by how much (not while a live question is open).
  if not v_hide and v_status in ('reveal', 'finished') then
    v_result := v_result || jsonb_build_object('ahead', (
      select jsonb_build_object('nickname', p.nickname, 'gap', p.score - v_player.score)
        from public.live_players p
       where p.game_id = v_game.id and p.score > v_player.score
       order by p.score asc, p.joined_at limit 1));
  end if;

  if v_status in ('question', 'reveal') then
    v_question := v_game.questions -> v_index;
    if v_answer.id is null then
      select * into v_answer from public.live_answers
       where player_id = v_player.id and question_index = v_index;
    end if;

    v_result := v_result || jsonb_build_object(
      'question', jsonb_build_object(
        'text', v_question ->> 'text',
        'type', v_question ->> 'type',
        'options', v_question -> 'options',
        'select_all', public.live_select_all(v_question),
        'points', coalesce(nullif(v_question ->> 'points', '')::integer, 1),
        'image_url', v_question ->> 'image_url'),
      'my_answer', case when v_answer.id is null then null else jsonb_build_object(
        'option_index', v_answer.option_index,
        'option_indexes', to_jsonb(coalesce(v_answer.option_indexes, array[v_answer.option_index])),
        'is_correct', case when v_status = 'reveal' then v_answer.is_correct end,
        'points', case when v_status = 'reveal' then v_answer.points end) end
    );

    if v_status = 'reveal' then
      v_correct := public.live_correct_indexes(v_question);
      v_result := v_result || jsonb_build_object(
        'correct_index', v_correct[1],
        'correct_indexes', to_jsonb(v_correct));
    end if;
  end if;

  if v_status = 'finished' then
    v_result := v_result || jsonb_build_object(
      'game_over', v_game.status = 'finished' or v_game.ends_at <= now(),
      'leaderboard', (
      select coalesce(jsonb_agg(jsonb_build_object('nickname', t.nickname, 'score', t.score, 'rank', t.rank) order by t.rank, t.nickname), '[]'::jsonb)
        from (select nickname, score, rank() over (order by score desc) as rank
                from public.live_players where game_id = v_game.id
               order by score desc limit 10) t));
  end if;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------

create or replace function public.host_game_report(p_game_id uuid)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_game public.live_games;
begin
  select * into v_game from public.live_games where id = p_game_id and host_id = auth.uid();
  if not found then
    raise exception 'Game not found.' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'game', jsonb_build_object(
      'id', v_game.id,
      'quiz_id', v_game.quiz_id,
      'quiz_title', v_game.quiz_title,
      'code', v_game.code,
      'status', v_game.status,
      'mode', v_game.mode,
      'ends_at', v_game.ends_at,
      'time_limit', v_game.time_limit,
      'created_at', v_game.created_at,
      'finished_at', v_game.finished_at,
      'questions_played', case when v_game.mode = 'challenge' then jsonb_array_length(v_game.questions)
                               else greatest(v_game.current_index + 1, 0) end
    ),
    'questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'index', q.ord - 1,
               'text', q.value ->> 'text',
               'type', q.value ->> 'type',
               'options', q.value -> 'options',
               'correct', q.value ->> 'correct',
               'corrects', public.live_corrects(q.value),
               'select_all', public.live_select_all(q.value)
             ) order by q.ord), '[]'::jsonb)
        from jsonb_array_elements(v_game.questions) with ordinality as q (value, ord)
    ),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', p.id,
               'nickname', p.nickname,
               'score', p.score,
               'rank', p.rank,
               'correct', p.correct,
               'answered', p.answered,
               'avg_ms', p.avg_ms
             ) order by p.rank, p.nickname), '[]'::jsonb)
        from (
          select pl.id, pl.nickname, pl.score,
                 rank() over (order by pl.score desc) as rank,
                 (select count(*) from public.live_answers a where a.player_id = pl.id and a.is_correct)::integer as correct,
                 (select count(*) from public.live_answers a where a.player_id = pl.id)::integer as answered,
                 (select round(avg(a.response_ms))::integer from public.live_answers a where a.player_id = pl.id) as avg_ms
            from public.live_players pl
           where pl.game_id = v_game.id
        ) p
    ),
    'answers', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'player_id', a.player_id,
               'question_index', a.question_index,
               'option_index', a.option_index,
               'option_indexes', to_jsonb(coalesce(a.option_indexes, array[a.option_index])),
               'is_correct', a.is_correct,
               'points', a.points,
               'response_ms', a.response_ms
             )), '[]'::jsonb)
        from public.live_answers a
       where a.game_id = v_game.id
    )
  );
end;
$$;

-- Delete a game with its players and answers (they cascade).
create or replace function public.host_delete_game(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.live_require_host(p_game_id);
  delete from public.live_games where id = p_game_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------

revoke execute on function public.questions_sync_correct() from public, anon, authenticated;
revoke execute on function public.live_corrects(jsonb) from public;
revoke execute on function public.live_correct_indexes(jsonb) from public;
revoke execute on function public.live_select_all(jsonb) from public;
-- host_game_report runs with the caller's rights and uses these two.
grant execute on function public.live_corrects(jsonb) to authenticated;
grant execute on function public.live_select_all(jsonb) to authenticated;

revoke execute on function public.submit_answer(uuid, uuid, integer, integer, integer[]) from public;
grant execute on function public.submit_answer(uuid, uuid, integer, integer, integer[]) to anon, authenticated;

revoke execute on function public.host_delete_game(uuid) from public, anon;
grant execute on function public.host_delete_game(uuid) to authenticated;
