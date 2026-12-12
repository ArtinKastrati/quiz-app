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
-- Quiz App - game features
--  * Per-question time limit, points (none / standard / double) and image
--  * Live games: 3 second "get ready" lead-in, lobby lock, shuffle
--    questions / answers, "points behind" info for players, rejoin by code
--  * Self-paced challenges: players join with a code and play on their own
--    until a deadline (homework style); results land in Reports
-- Run after 0003_reports_and_duplicate.sql. Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Question settings
-- ---------------------------------------------------------------------

alter table public.questions add column if not exists time_limit integer;
alter table public.questions add column if not exists points integer not null default 1;
alter table public.questions add column if not exists image_url text;

alter table public.questions drop constraint if exists questions_time_limit_check;
alter table public.questions add constraint questions_time_limit_check
  check (time_limit is null or time_limit between 5 and 240);
alter table public.questions drop constraint if exists questions_points_check;
alter table public.questions add constraint questions_points_check check (points in (0, 1, 2));
alter table public.questions drop constraint if exists questions_image_url_check;
alter table public.questions add constraint questions_image_url_check
  check (image_url is null or (image_url ~* '^https?://' and char_length(image_url) <= 2000));

-- save_quiz now also stores time_limit, points and image_url.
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

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, position,
                                time_limit, points, image_url)
  select v_id,
         trim(q ->> 'question_text'),
         q ->> 'question_type',
         q -> 'options',
         q ->> 'correct_answer',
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
  values (auth.uid(), left('Copy of ' || v_quiz.title, 200), v_quiz.description)
  returning id into v_id;

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, position,
                                time_limit, points, image_url)
  select v_id, question_text, question_type, options, correct_answer, position, time_limit, points, image_url
    from public.questions
   where quiz_id = v_quiz.id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Live game settings and self-paced challenges
-- ---------------------------------------------------------------------

alter table public.live_games add column if not exists mode text not null default 'live';
alter table public.live_games add column if not exists ends_at timestamptz;
alter table public.live_games add column if not exists locked boolean not null default false;
alter table public.live_games add column if not exists shuffle_questions boolean not null default false;
alter table public.live_games add column if not exists shuffle_answers boolean not null default false;

alter table public.live_games drop constraint if exists live_games_mode_check;
alter table public.live_games add constraint live_games_mode_check check (mode in ('live', 'challenge'));
-- 'open' is the status of a running self-paced challenge.
alter table public.live_games drop constraint if exists live_games_status_check;
alter table public.live_games add constraint live_games_status_check
  check (status in ('lobby', 'question', 'reveal', 'finished', 'open'));

-- In a challenge every player moves through the questions on their own.
alter table public.live_players add column if not exists current_index integer not null default -1;
alter table public.live_players add column if not exists question_started_at timestamptz;
alter table public.live_players add column if not exists finished_at timestamptz;

grant select (current_index, question_started_at, finished_at) on public.live_players to authenticated;

-- Time limit of one question: its own, or the game default.
create or replace function public.live_question_limit(p_game public.live_games, p_index integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(nullif(p_game.questions -> p_index ->> 'time_limit', '')::integer, p_game.time_limit);
$$;

-- Reorder questions and / or the options of multiple-choice questions.
create or replace function public.live_shuffle(p_questions jsonb, p_shuffle_questions boolean, p_shuffle_answers boolean)
returns jsonb
language sql
volatile
set search_path = ''
as $$
  select coalesce(jsonb_agg(
           case when p_shuffle_answers and q.value ->> 'type' = 'multiple_choice'
                then jsonb_set(q.value, '{options}',
                       (select jsonb_agg(o.value order by random()) from jsonb_array_elements(q.value -> 'options') o))
                else q.value end
           order by case when p_shuffle_questions then random() else q.ord::double precision end), '[]'::jsonb)
    from jsonb_array_elements(p_questions) with ordinality as q (value, ord);
$$;

-- Close games nobody will use again so their codes are freed.
create or replace function public.live_cleanup()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.live_games set status = 'finished', finished_at = coalesce(ends_at, now())
   where status <> 'finished'
     and ((mode = 'live' and updated_at < now() - interval '12 hours')
       or (mode = 'challenge' and ends_at < now()));
$$;

drop function if exists public.host_create_game(uuid, integer);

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

-- Lobby settings. A null argument leaves that setting unchanged.
create or replace function public.host_set_options(
  p_game_id uuid,
  p_time_limit integer default null,
  p_locked boolean default null,
  p_shuffle_questions boolean default null,
  p_shuffle_answers boolean default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if v_game.status = 'finished' then
    raise exception 'This game has ended.' using errcode = '22023';
  end if;
  if (p_time_limit is not null or p_shuffle_questions is not null or p_shuffle_answers is not null)
     and v_game.status <> 'lobby' then
    raise exception 'These settings can only be changed before the game starts.' using errcode = '22023';
  end if;
  update public.live_games
     set time_limit = case when p_time_limit is null then time_limit
                           else least(greatest(p_time_limit, 5), 120) end,
         locked = coalesce(p_locked, locked),
         shuffle_questions = coalesce(p_shuffle_questions, shuffle_questions),
         shuffle_answers = coalesce(p_shuffle_answers, shuffle_answers)
   where id = p_game_id;
end;
$$;

-- Next question (or finish). Each question opens after a 3 second lead-in
-- so everyone can read it before the answers appear.
create or replace function public.host_next(p_game_id uuid, p_from_index integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game  public.live_games := public.live_require_host(p_game_id);
  v_total integer := jsonb_array_length(v_game.questions);
begin
  if v_game.mode <> 'live' or v_game.current_index <> p_from_index or v_game.status in ('finished', 'question') then
    return; -- already advanced
  end if;

  if v_game.current_index = -1 and (v_game.shuffle_questions or v_game.shuffle_answers) then
    update public.live_games
       set questions = public.live_shuffle(questions, shuffle_questions, shuffle_answers)
     where id = p_game_id;
  end if;

  if v_game.current_index + 1 >= v_total then
    update public.live_games set status = 'finished', finished_at = now() where id = p_game_id;
  else
    update public.live_games
       set status = 'question',
           current_index = v_game.current_index + 1,
           question_started_at = clock_timestamp() + interval '3 seconds'
     where id = p_game_id;
  end if;
end;
$$;

-- Look up a running game by its code (used to rejoin and to show the
-- quiz title before asking for a nickname).
create or replace function public.find_game(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games;
begin
  select * into v_game from public.live_games
   where code = trim(coalesce(p_code, ''))
     and status <> 'finished'
     and ((mode = 'live' and updated_at > now() - interval '12 hours')
       or (mode = 'challenge' and ends_at > now()))
   limit 1;
  if not found then
    raise exception 'No game found with that code. Check the code and try again.' using errcode = 'P0002';
  end if;
  return jsonb_build_object('game_id', v_game.id, 'quiz_title', v_game.quiz_title, 'mode', v_game.mode,
                            'locked', v_game.locked, 'ends_at', v_game.ends_at);
end;
$$;

create or replace function public.join_game(p_code text, p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game     public.live_games;
  v_nickname text := left(trim(regexp_replace(coalesce(p_nickname, ''), '[[:cntrl:]]|\s+', ' ', 'g')), 20);
  v_player   public.live_players;
begin
  select * into v_game from public.live_games
   where code = trim(coalesce(p_code, ''))
     and status <> 'finished'
     and ((mode = 'live' and updated_at > now() - interval '12 hours')
       or (mode = 'challenge' and ends_at > now()))
   limit 1;
  if not found then
    raise exception 'No game found with that code. Check the code and try again.' using errcode = 'P0002';
  end if;

  if v_game.locked then
    raise exception 'The host has locked this game. Ask them to unlock it.' using errcode = '22023';
  end if;

  if char_length(trim(v_nickname)) = 0 then
    raise exception 'Please enter a nickname.' using errcode = '22023';
  end if;

  if (select count(*) from public.live_players where game_id = v_game.id) >= 300 then
    raise exception 'This game is full.' using errcode = '22023';
  end if;

  begin
    insert into public.live_players (game_id, nickname) values (v_game.id, trim(v_nickname))
    returning * into v_player;
  exception when unique_violation then
    raise exception 'That nickname is already taken. Try another one.' using errcode = '23505';
  end;

  return jsonb_build_object('game_id', v_game.id, 'player_id', v_player.id,
                            'token', v_player.token, 'nickname', v_player.nickname);
end;
$$;

-- Challenge: start the first question, or move on once the current one
-- was answered or ran out of time.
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
      update public.live_players set streak = 0 where id = v_player.id;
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

create or replace function public.submit_answer(p_player_id uuid, p_token uuid, p_question_index integer, p_option_index integer)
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
  if p_option_index is null or p_option_index < 0 or p_option_index >= jsonb_array_length(v_question -> 'options') then
    raise exception 'Invalid answer.' using errcode = '22023';
  end if;

  v_correct := (v_question -> 'options' ->> p_option_index) = (v_question ->> 'correct');
  v_streak := case when v_correct then v_player.streak + 1 else 0 end;
  if v_correct then
    v_points := public.live_points(least(v_ms, v_limit * 1000), v_limit, v_streak)
                * coalesce(nullif(v_question ->> 'points', '')::integer, 1);
  end if;

  insert into public.live_answers (game_id, player_id, question_index, option_index, is_correct, points, response_ms)
  values (v_game.id, v_player.id, p_question_index, p_option_index, v_correct, v_points, v_ms)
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
        'points', coalesce(nullif(v_question ->> 'points', '')::integer, 1),
        'image_url', v_question ->> 'image_url'),
      'my_answer', case when v_answer.id is null then null else jsonb_build_object(
        'option_index', v_answer.option_index,
        'is_correct', case when v_status = 'reveal' then v_answer.is_correct end,
        'points', case when v_status = 'reveal' then v_answer.points end) end
    );

    if v_status = 'reveal' then
      v_result := v_result || jsonb_build_object(
        'correct_index',
        (select (o.ord - 1)::integer
           from jsonb_array_elements_text(v_question -> 'options') with ordinality as o (val, ord)
          where o.val = v_question ->> 'correct' limit 1));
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
-- Reports: include the game mode and deadline
-- ---------------------------------------------------------------------

create or replace function public.host_game_history()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.created_at desc), '[]'::jsonb)
    from (
      select g.id,
             g.quiz_id,
             g.quiz_title,
             g.code,
             g.status,
             g.mode,
             g.ends_at,
             g.created_at,
             g.finished_at,
             jsonb_array_length(g.questions) as question_count,
             (select count(*) from public.live_players p where p.game_id = g.id)::integer as player_count,
             (select p.nickname from public.live_players p where p.game_id = g.id
               order by p.score desc, p.joined_at limit 1) as winner,
             (select max(p.score) from public.live_players p where p.game_id = g.id) as top_score
        from public.live_games g
       where g.host_id = auth.uid()
    ) t;
$$;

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
               'correct', q.value ->> 'correct'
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

-- ---------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------

revoke execute on function public.live_question_limit(public.live_games, integer) from public;
revoke execute on function public.live_shuffle(jsonb, boolean, boolean) from public;
revoke execute on function public.live_cleanup() from public, anon, authenticated;

revoke execute on function public.host_create_game(uuid, integer, text, timestamptz, boolean, boolean) from public, anon;
grant execute on function public.host_create_game(uuid, integer, text, timestamptz, boolean, boolean) to authenticated;
revoke execute on function public.host_set_options(uuid, integer, boolean, boolean, boolean) from public, anon;
grant execute on function public.host_set_options(uuid, integer, boolean, boolean, boolean) to authenticated;

revoke execute on function public.find_game(text) from public;
revoke execute on function public.challenge_next(uuid, uuid) from public;
grant execute on function public.find_game(text) to anon, authenticated;
grant execute on function public.challenge_next(uuid, uuid) to anon, authenticated;

-- If a newer migration (0005 or later) already added the 5-argument
-- submit_answer, keep only that one: two versions make every call fail with
-- "Could not choose the best candidate function".
do $$
begin
  if to_regprocedure('public.submit_answer(uuid, uuid, integer, integer, integer[])') is not null then
    drop function if exists public.submit_answer(uuid, uuid, integer, integer);
  end if;
end;
$$;
