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
-- Quiz App - live hosted games
-- A signed-in host starts a game from one of their quizzes. Players join
-- with a 6-digit code and a nickname, without an account.
--
-- Players never touch the tables directly: every player action goes
-- through a SECURITY DEFINER function that checks the player's secret
-- token. Correct answers are only returned after a question is revealed.
-- Run after 0001_initial_schema.sql. Safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.live_games (
  id                   uuid primary key default gen_random_uuid(),
  host_id              uuid not null references auth.users (id) on delete cascade,
  quiz_id              uuid references public.quizzes (id) on delete set null,
  quiz_title           text not null,
  code                 text not null check (code ~ '^[0-9]{6}$'),
  status               text not null default 'lobby'
                         check (status in ('lobby', 'question', 'reveal', 'finished')),
  current_index        integer not null default -1,
  question_started_at  timestamptz,
  time_limit           integer not null default 20 check (time_limit between 5 and 120),
  -- Snapshot of the quiz: [{ text, type, options, correct }]
  questions            jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) > 0),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  finished_at          timestamptz
);

-- A code is unique among games that are still running.
create unique index if not exists live_games_active_code_idx
  on public.live_games (code) where status <> 'finished';
create index if not exists live_games_host_idx on public.live_games (host_id, created_at desc);

create table if not exists public.live_players (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.live_games (id) on delete cascade,
  nickname   text not null check (char_length(nickname) between 1 and 20),
  token      uuid not null default gen_random_uuid(),
  score      integer not null default 0,
  streak     integer not null default 0,
  joined_at  timestamptz not null default now()
);

create unique index if not exists live_players_nickname_idx on public.live_players (game_id, lower(nickname));
create index if not exists live_players_score_idx on public.live_players (game_id, score desc);

create table if not exists public.live_answers (
  id              uuid primary key default gen_random_uuid(),
  game_id         uuid not null references public.live_games (id) on delete cascade,
  player_id       uuid not null references public.live_players (id) on delete cascade,
  question_index  integer not null,
  option_index    integer not null,
  is_correct      boolean not null,
  points          integer not null default 0,
  response_ms     integer not null,
  created_at      timestamptz not null default now(),
  unique (player_id, question_index)
);

create index if not exists live_answers_game_q_idx on public.live_answers (game_id, question_index);

drop trigger if exists live_games_set_updated_at on public.live_games;
create trigger live_games_set_updated_at
  before update on public.live_games
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- Row Level Security: hosts can read their own games, players and answers.
-- Nobody writes directly; all writes go through the functions below.
-- ---------------------------------------------------------------------

alter table public.live_games   enable row level security;
alter table public.live_players enable row level security;
alter table public.live_answers enable row level security;

drop policy if exists "live_games_select_host" on public.live_games;
create policy "live_games_select_host" on public.live_games
  for select to authenticated using (host_id = (select auth.uid()));

drop policy if exists "live_players_select_host" on public.live_players;
create policy "live_players_select_host" on public.live_players
  for select to authenticated using (
    exists (select 1 from public.live_games g
            where g.id = live_players.game_id and g.host_id = (select auth.uid()))
  );

drop policy if exists "live_answers_select_host" on public.live_answers;
create policy "live_answers_select_host" on public.live_answers
  for select to authenticated using (
    exists (select 1 from public.live_games g
            where g.id = live_answers.game_id and g.host_id = (select auth.uid()))
  );

revoke all on public.live_games, public.live_players, public.live_answers from anon, authenticated;
grant select on public.live_games to authenticated;
-- Hosts may read players, but never their secret tokens.
grant select (id, game_id, nickname, score, streak, joined_at) on public.live_players to authenticated;
grant select on public.live_answers to authenticated;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Points for a correct answer: 1000 when instant, down to 500 at the
-- time limit, plus 100 per consecutive correct answer (max +500).
create or replace function public.live_points(p_response_ms integer, p_time_limit integer, p_streak integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select round(1000 * (1 - least(greatest(p_response_ms, 0), p_time_limit * 1000)::numeric / (p_time_limit * 1000) / 2))::integer
         + least(greatest(p_streak - 1, 0), 5) * 100;
$$;

create or replace function public.live_require_host(p_game_id uuid)
returns public.live_games
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to host a game.' using errcode = '28000';
  end if;
  select * into v_game from public.live_games where id = p_game_id and host_id = auth.uid() for update;
  if not found then
    raise exception 'Game not found.' using errcode = 'P0002';
  end if;
  return v_game;
end;
$$;

create or replace function public.live_require_player(p_player_id uuid, p_token uuid)
returns public.live_players
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player public.live_players;
begin
  select * into v_player from public.live_players where id = p_player_id and token = p_token;
  if not found then
    raise exception 'You are no longer in this game.' using errcode = 'P0002', hint = 'removed';
  end if;
  return v_player;
end;
$$;

-- ---------------------------------------------------------------------
-- Host functions
-- ---------------------------------------------------------------------

create or replace function public.host_create_game(p_quiz_id uuid, p_time_limit integer default 20)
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
begin
  if v_uid is null then
    raise exception 'You must be signed in to host a game.' using errcode = '28000';
  end if;

  select * into v_quiz from public.quizzes where id = p_quiz_id and user_id = v_uid;
  if not found then
    raise exception 'Quiz not found.' using errcode = 'P0002';
  end if;

  select jsonb_agg(jsonb_build_object(
           'text', q.question_text,
           'type', q.question_type,
           'options', q.options,
           'correct', q.correct_answer) order by q.position)
    into v_questions
    from public.questions q
   where q.quiz_id = v_quiz.id;

  if v_questions is null then
    raise exception 'This quiz has no questions.' using errcode = '22023';
  end if;

  -- Close this host's games that were abandoned more than 12 hours ago.
  update public.live_games set status = 'finished', finished_at = now()
   where host_id = v_uid and status <> 'finished' and updated_at < now() - interval '12 hours';

  loop
    v_attempt := v_attempt + 1;
    v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
    begin
      insert into public.live_games (host_id, quiz_id, quiz_title, code, questions, time_limit)
      values (v_uid, v_quiz.id, v_quiz.title, v_code, v_questions,
              least(greatest(coalesce(p_time_limit, 20), 5), 120))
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

create or replace function public.host_set_time_limit(p_game_id uuid, p_time_limit integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if v_game.status <> 'lobby' then
    raise exception 'The time limit can only be changed before the game starts.' using errcode = '22023';
  end if;
  update public.live_games set time_limit = least(greatest(p_time_limit, 5), 120) where id = p_game_id;
end;
$$;

-- Move to the next question (or finish). p_from_index guards against
-- double clicks or two host tabs advancing twice.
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
  if v_game.current_index <> p_from_index or v_game.status in ('finished', 'question') then
    return; -- already advanced
  end if;

  if v_game.current_index + 1 >= v_total then
    update public.live_games set status = 'finished', finished_at = now() where id = p_game_id;
  else
    update public.live_games
       set status = 'question',
           current_index = v_game.current_index + 1,
           question_started_at = clock_timestamp()
     where id = p_game_id;
  end if;
end;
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
  -- Players who did not answer lose their streak.
  update public.live_players p set streak = 0
   where p.game_id = p_game_id
     and not exists (select 1 from public.live_answers a
                     where a.player_id = p.id and a.question_index = p_index);
end;
$$;

create or replace function public.host_end_game(p_game_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if v_game.status <> 'finished' then
    update public.live_games set status = 'finished', finished_at = now() where id = p_game_id;
  end if;
end;
$$;

create or replace function public.host_kick_player(p_player_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game_id uuid;
begin
  select game_id into v_game_id from public.live_players where id = p_player_id;
  if v_game_id is null then return; end if;
  perform public.live_require_host(v_game_id);
  delete from public.live_players where id = p_player_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Player functions (callable without an account)
-- ---------------------------------------------------------------------

create or replace function public.join_game(p_code text, p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game     public.live_games;
  v_nickname text := left(regexp_replace(trim(coalesce(p_nickname, '')), '[[:cntrl:]]|\s+', ' ', 'g'), 20);
  v_player   public.live_players;
begin
  select * into v_game from public.live_games
   where code = trim(coalesce(p_code, ''))
     and status <> 'finished'
     and updated_at > now() - interval '12 hours';
  if not found then
    raise exception 'No game found with that code. Check the code and try again.' using errcode = 'P0002';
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
  v_ms       integer;
  v_correct  boolean;
  v_streak   integer;
  v_points   integer := 0;
  v_inserted uuid;
begin
  select * into v_game from public.live_games where id = v_player.game_id;

  if v_game.status <> 'question' or v_game.current_index <> p_question_index then
    return jsonb_build_object('accepted', false, 'reason', 'closed');
  end if;

  v_ms := (extract(epoch from (clock_timestamp() - v_game.question_started_at)) * 1000)::integer;
  -- 1.5 s grace for network latency.
  if v_ms > v_game.time_limit * 1000 + 1500 then
    return jsonb_build_object('accepted', false, 'reason', 'late');
  end if;

  v_question := v_game.questions -> p_question_index;
  if p_option_index is null or p_option_index < 0 or p_option_index >= jsonb_array_length(v_question -> 'options') then
    raise exception 'Invalid answer.' using errcode = '22023';
  end if;

  v_correct := (v_question -> 'options' ->> p_option_index) = (v_question ->> 'correct');
  v_streak := case when v_correct then v_player.streak + 1 else 0 end;
  if v_correct then
    v_points := public.live_points(least(v_ms, v_game.time_limit * 1000), v_game.time_limit, v_streak);
  end if;

  insert into public.live_answers (game_id, player_id, question_index, option_index, is_correct, points, response_ms)
  values (v_game.id, v_player.id, p_question_index, p_option_index, v_correct, v_points, greatest(v_ms, 0))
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
-- before the question is revealed.
create or replace function public.player_state(p_player_id uuid, p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player   public.live_players := public.live_require_player(p_player_id, p_token);
  v_game     public.live_games;
  v_question jsonb;
  v_answer   public.live_answers;
  v_rank     integer;
  v_count    integer;
  v_score    integer;
  v_result   jsonb;
begin
  select * into v_game from public.live_games where id = v_player.game_id;

  -- While a question is open, show scores from before it, so the score
  -- does not give away whether an answer was right.
  select r.rank, r.total, r.shown into v_rank, v_count, v_score from (
    select p.id, s.shown, rank() over (order by s.shown desc) as rank, count(*) over () as total
      from public.live_players p
      left join public.live_answers a
        on a.player_id = p.id and a.question_index = v_game.current_index and v_game.status = 'question'
      cross join lateral (select p.score - coalesce(a.points, 0) as shown) s
     where p.game_id = v_game.id
  ) r where r.id = v_player.id;

  v_result := jsonb_build_object(
    'game_id', v_game.id,
    'quiz_title', v_game.quiz_title,
    'status', v_game.status,
    'current_index', v_game.current_index,
    'total_questions', jsonb_array_length(v_game.questions),
    'time_limit', v_game.time_limit,
    'question_started_at', v_game.question_started_at,
    'server_now', clock_timestamp(),
    'nickname', v_player.nickname,
    'score', v_score,
    'streak', case when v_game.status = 'question' then null else v_player.streak end,
    'rank', v_rank,
    'player_count', v_count
  );

  if v_game.status in ('question', 'reveal') then
    v_question := v_game.questions -> v_game.current_index;
    select * into v_answer from public.live_answers
     where player_id = v_player.id and question_index = v_game.current_index;

    v_result := v_result || jsonb_build_object(
      'question', jsonb_build_object(
        'text', v_question ->> 'text',
        'type', v_question ->> 'type',
        'options', v_question -> 'options'),
      'my_answer', case when v_answer.id is null then null else jsonb_build_object(
        'option_index', v_answer.option_index,
        'is_correct', case when v_game.status = 'reveal' then v_answer.is_correct end,
        'points', case when v_game.status = 'reveal' then v_answer.points end) end
    );

    if v_game.status = 'reveal' then
      v_result := v_result || jsonb_build_object(
        'correct_index',
        (select (o.ord - 1)::integer
           from jsonb_array_elements_text(v_question -> 'options') with ordinality as o (val, ord)
          where o.val = v_question ->> 'correct' limit 1));
    end if;
  end if;

  if v_game.status = 'finished' then
    v_result := v_result || jsonb_build_object('leaderboard', (
      select coalesce(jsonb_agg(jsonb_build_object('nickname', t.nickname, 'score', t.score, 'rank', t.rank) order by t.rank, t.nickname), '[]'::jsonb)
        from (select nickname, score, rank() over (order by score desc) as rank
                from public.live_players where game_id = v_game.id
               order by score desc limit 10) t));
  end if;

  return v_result;
end;
$$;

-- Lets clients line up their countdown timers with the database clock.
create or replace function public.server_now()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select clock_timestamp(); $$;

-- ---------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------

revoke execute on function public.live_points(integer, integer, integer) from public;
revoke execute on function public.live_require_host(uuid) from public, anon, authenticated;
revoke execute on function public.live_require_player(uuid, uuid) from public, anon, authenticated;

revoke execute on function public.host_create_game(uuid, integer) from public, anon;
revoke execute on function public.host_set_time_limit(uuid, integer) from public, anon;
revoke execute on function public.host_next(uuid, integer) from public, anon;
revoke execute on function public.host_reveal(uuid, integer) from public, anon;
revoke execute on function public.host_end_game(uuid) from public, anon;
revoke execute on function public.host_kick_player(uuid) from public, anon;
grant execute on function public.host_create_game(uuid, integer) to authenticated;
grant execute on function public.host_set_time_limit(uuid, integer) to authenticated;
grant execute on function public.host_next(uuid, integer) to authenticated;
grant execute on function public.host_reveal(uuid, integer) to authenticated;
grant execute on function public.host_end_game(uuid) to authenticated;
grant execute on function public.host_kick_player(uuid) to authenticated;

revoke execute on function public.server_now() from public;
grant execute on function public.server_now() to anon, authenticated;
revoke execute on function public.join_game(text, text) from public;
revoke execute on function public.submit_answer(uuid, uuid, integer, integer) from public;
revoke execute on function public.player_state(uuid, uuid) from public;
grant execute on function public.join_game(text, text) to anon, authenticated;
grant execute on function public.submit_answer(uuid, uuid, integer, integer) to anon, authenticated;
grant execute on function public.player_state(uuid, uuid) to anon, authenticated;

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
