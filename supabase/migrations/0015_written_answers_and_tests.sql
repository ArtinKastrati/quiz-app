-- Quizzo: written answers and test mode.
--
-- * "short_answer" questions: students type the answer. Capitals, extra
--   spaces, a final full stop and writing e for ë or c for ç do not matter. The teacher
--   can accept (or refuse) an answer afterwards and the points follow.
-- * Test mode: every right answer is worth the same however fast it was, and
--   nobody sees a ranking. A test done at home shows its results only once it
--   closes, so the first to finish cannot pass on the answers.
--
-- Needs 0001-0012. Safe to run more than once. Running an older migration
-- again puts older functions back: run this file after it.

-- ---------------------------------------------------------------------
-- Questions
-- ---------------------------------------------------------------------
alter table public.questions drop constraint if exists questions_question_type_check;
alter table public.questions add constraint questions_question_type_check
  check (question_type in ('multiple_choice', 'true_false', 'poll', 'short_answer'));

-- A written question can have a single accepted answer.
alter table public.questions drop constraint if exists questions_options_check;
alter table public.questions add constraint questions_options_check
  check (jsonb_typeof(options) = 'array'
         and jsonb_array_length(options) between (case when question_type = 'short_answer' then 1 else 2 end) and 6);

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

  -- Every accepted answer of a written question is correct.
  if new.question_type = 'short_answer' then
    new.correct_answers := new.options;
    new.correct_answer := new.options ->> 0;
    new.select_all := false;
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
-- Written answers (keep in step with lib/written.ts)
-- ---------------------------------------------------------------------
alter table public.live_answers add column if not exists answer_text text;
alter table public.live_games add column if not exists test_mode boolean not null default false;

-- What is compared: "  Prishtinë. " and "prishtine" are the same answer.
create or replace function public.live_answer_key(p_text text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := lower(translate(coalesce(p_text, ''), U&'\00EB\00E7\00CB\00C7\2019\2018\201C\201D\201E', 'ecec''''"""'));
  v_short text;
begin
  v := trim(regexp_replace(v, '[[:space:]]+', ' ', 'g'));
  -- "x = 5" is "x=5", and "3,5" is "3.5".
  v := regexp_replace(v, ' ?([-=+*/<>(){}\[\],;:"'']) ?', '\1', 'g');
  v := regexp_replace(v, '([0-9]),([0-9])', '\1.\2', 'g');
  v_short := regexp_replace(v, '[ .!?]+$', '');
  return case when v_short = '' then v else v_short end;
end;
$$;

create or replace function public.live_is_written(p_question jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_question ->> 'type', '') = 'short_answer';
$$;

-- Index of the accepted answer that matches, or -1.
create or replace function public.live_match_written(p_question jsonb, p_text text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select coalesce(min(o.ord)::integer - 1, -1)
    from jsonb_array_elements_text(p_question -> 'options') with ordinality as o (value, ord)
   where public.live_answer_key(o.value) = public.live_answer_key(p_text);
$$;

-- Points for a right answer; in a test, speed does not count.
create or replace function public.live_answer_points(p_game public.live_games, p_question jsonb, p_ms integer, p_limit integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select (case when p_game.test_mode then 1000 else public.live_points(least(p_ms, p_limit * 1000), p_limit, 0) end)
         * coalesce(nullif(p_question ->> 'points', '')::integer, 1);
$$;

-- Internal: checks and stores an answer of any kind.
create or replace function public.live_record_answer(
  p_player_id      uuid,
  p_token          uuid,
  p_question_index integer,
  p_option_index   integer,
  p_option_indexes integer[],
  p_text           text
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
  v_written  boolean;
  v_text     text;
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
  v_written := public.live_is_written(v_question);

  select array_agg(distinct i order by i) into v_picked
    from unnest(coalesce(p_option_indexes, '{}'::integer[]) || p_option_index) as t (i)
   where i is not null;

  if v_written then
    v_text := left(trim(coalesce(p_text, '')), 200);
    if v_text = '' or v_picked is not null then
      raise exception 'Invalid answer.' using errcode = '22023';
    end if;
    -- The accepted answer it matches, or -1.
    v_picked := array[public.live_match_written(v_question, v_text)];
  elsif p_text is not null
     or v_picked is null
     or exists (select 1 from unnest(v_picked) as t (i) where i < 0 or i >= v_count)
     or (not public.live_select_all(v_question) and cardinality(v_picked) > 1) then
    raise exception 'Invalid answer.' using errcode = '22023';
  end if;

  if v_poll then
    v_correct := null;
    v_streak := v_player.streak; -- a poll neither builds nor breaks a streak
  else
    if v_written then
      v_correct := v_picked[1] >= 0;
    elsif public.live_select_all(v_question) then
      v_correct := v_picked = public.live_correct_indexes(v_question);
    else
      v_correct := v_picked[1] = any (public.live_correct_indexes(v_question));
    end if;
    v_streak := case when v_correct then v_player.streak + 1 else 0 end;
    if v_correct then
      v_points := public.live_answer_points(v_game, v_question, v_ms, v_limit);
    end if;
  end if;

  insert into public.live_answers (game_id, player_id, question_index, option_index, option_indexes, is_correct, points, response_ms, answer_text)
  values (v_game.id, v_player.id, p_question_index, v_picked[1], v_picked, v_correct, v_points, v_ms, v_text)
  on conflict (player_id, question_index) do nothing
  returning id into v_inserted;

  if v_inserted is null then
    return jsonb_build_object('accepted', false, 'reason', 'already_answered');
  end if;

  update public.live_players set score = score + v_points, streak = v_streak where id = v_player.id;

  return jsonb_build_object('accepted', true);
end;
$$;

create or replace function public.submit_answer(
  p_player_id      uuid,
  p_token          uuid,
  p_question_index integer,
  p_option_index   integer default null,
  p_option_indexes integer[] default null
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select public.live_record_answer(p_player_id, p_token, p_question_index, p_option_index, p_option_indexes, null);
$$;

create or replace function public.submit_written_answer(p_player_id uuid, p_token uuid, p_question_index integer, p_text text)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select public.live_record_answer(p_player_id, p_token, p_question_index, null, null, coalesce(p_text, ''));
$$;

-- The teacher accepts a written answer as right, or takes that back. Everyone
-- who wrote it gets (or loses) the points.
create or replace function public.host_mark_written(p_game_id uuid, p_index integer, p_text text, p_right boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game     public.live_games := public.live_require_host(p_game_id);
  v_question jsonb;
  v_options  jsonb;
  v_key      text := public.live_answer_key(p_text);
  v_answer   public.live_answers;
  v_points   integer;
begin
  select * into v_game from public.live_games where id = p_game_id for update;
  v_question := v_game.questions -> p_index;
  if v_question is null or not public.live_is_written(v_question) or v_key = '' then
    raise exception 'Invalid answer.' using errcode = '22023';
  end if;
  if v_game.mode = 'live' and v_game.status = 'question' and v_game.current_index = p_index then
    raise exception 'Wait until the question is over.' using errcode = '22023';
  end if;

  if p_right then
    v_options := v_question -> 'options';
    if public.live_match_written(v_question, p_text) < 0 then
      v_options := v_options || to_jsonb(left(trim(p_text), 200));
    end if;
  else
    select coalesce(jsonb_agg(o.value order by o.ord), '[]'::jsonb) into v_options
      from jsonb_array_elements(v_question -> 'options') with ordinality as o (value, ord)
     where public.live_answer_key(o.value #>> '{}') <> v_key;
    if jsonb_array_length(v_options) = 0 then
      raise exception 'A question needs at least one accepted answer.' using errcode = '22023';
    end if;
  end if;
  v_question := v_question || jsonb_build_object('options', v_options, 'corrects', v_options, 'correct', v_options ->> 0);
  update public.live_games set questions = jsonb_set(questions, array[p_index::text], v_question) where id = p_game_id;

  for v_answer in
    select * from public.live_answers
     where game_id = p_game_id and question_index = p_index and public.live_answer_key(answer_text) = v_key
       and is_correct is distinct from p_right
     for update
  loop
    v_points := case when p_right
      then public.live_answer_points(v_game, v_question, v_answer.response_ms, coalesce(nullif(v_question ->> 'time_limit', '')::integer, v_game.time_limit))
      else 0 end;
    update public.live_answers
       set is_correct = p_right, points = v_points
     where id = v_answer.id;
    update public.live_players set score = score - v_answer.points + v_points where id = v_answer.player_id;
  end loop;

  -- The list of accepted answers changed, so point every answer at it again.
  update public.live_answers a
     set option_index = m.i, option_indexes = array[m.i]
    from (select id, public.live_match_written(v_question, answer_text) as i
            from public.live_answers where game_id = p_game_id and question_index = p_index) m
   where a.id = m.id;
end;
$$;

-- ---------------------------------------------------------------------
-- Test mode
-- ---------------------------------------------------------------------
create or replace function public.host_set_test_mode(p_game_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if v_game.status not in ('lobby', 'open') or exists (select 1 from public.live_answers where game_id = v_game.id) then
    raise exception 'These settings can only be changed before the game starts.' using errcode = '22023';
  end if;
  update public.live_games set test_mode = coalesce(p_enabled, false) where id = v_game.id;
end;
$$;

-- ---------------------------------------------------------------------
-- What phones and reports read
-- ---------------------------------------------------------------------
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
  v_over     boolean;
  v_secret   boolean;
begin
  select * into v_game from public.live_games where id = v_player.game_id;

  v_over := v_game.status = 'finished' or (v_game.mode = 'challenge' and v_game.ends_at <= now());
  -- A test done at home keeps its results until it closes for everyone.
  v_secret := v_game.test_mode and v_game.mode = 'challenge' and not v_over;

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
    'theme', v_game.theme,
    'status', v_status,
    'current_index', v_index,
    'total_questions', jsonb_array_length(v_game.questions),
    'time_limit', v_limit,
    'question_started_at', v_started,
    'server_now', clock_timestamp(),
    'nickname', v_player.nickname,
    'avatar', v_player.avatar,
    'score', case when v_secret then 0 else v_score end,
    'test_mode', v_game.test_mode,
    'results_hidden', v_secret,
    'streak', case when v_hide or v_secret then null else v_player.streak end,
    'rank', case when v_game.test_mode then 0 else v_rank end,
    'player_count', v_count
  );

  -- Who is just ahead, and by how much (not while a live question is open).
  if not v_hide and not v_game.test_mode and v_status in ('reveal', 'finished') then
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
        -- The accepted answers of a written question are its solution.
        'options', case when public.live_is_written(v_question) and (v_status = 'question' or v_secret)
                        then '[]'::jsonb else v_question -> 'options' end,
        'select_all', public.live_select_all(v_question),
        'points', coalesce(nullif(v_question ->> 'points', '')::integer, 1),
        'image_url', v_question ->> 'image_url'),
      'my_answer', case when v_answer.id is null then null else jsonb_build_object(
        'option_index', v_answer.option_index,
        'option_indexes', to_jsonb(coalesce(v_answer.option_indexes, array[v_answer.option_index])),
        'text', v_answer.answer_text,
        'is_correct', case when v_status = 'reveal' and not v_secret then v_answer.is_correct end,
        'points', case when v_status = 'reveal' and not v_secret then v_answer.points end) end
    );

    if v_status = 'reveal' and not v_secret then
      v_correct := public.live_correct_indexes(v_question);
      v_result := v_result || jsonb_build_object(
        'correct_index', v_correct[1],
        'correct_indexes', to_jsonb(v_correct),
        'explanation', v_question ->> 'explanation');
    end if;
  end if;

  if v_status = 'finished' then
    v_result := v_result || jsonb_build_object(
      'game_over', v_over,
      'correct_count', case when v_secret then null else (
        select count(*) from public.live_answers a where a.player_id = v_player.id and a.is_correct) end,
      'scored_count', (
        select count(*) from jsonb_array_elements(v_game.questions) with ordinality as q (value, ord)
         where not public.live_is_poll(q.value)
           and (v_game.mode = 'challenge' or q.ord - 1 <= v_game.current_index)),
      'leaderboard', case when v_game.test_mode then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('nickname', t.nickname, 'avatar', t.avatar, 'score', t.score, 'rank', t.rank) order by t.rank, t.nickname), '[]'::jsonb)
        from (select nickname, avatar, score, rank() over (order by score desc) as rank
                from public.live_players where game_id = v_game.id
               order by score desc limit 10) t) end);
  end if;

  return v_result;
end;
$$;

create or replace function public.player_review(p_player_id uuid, p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player public.live_players := public.live_require_player(p_player_id, p_token);
  v_game   public.live_games;
  v_last   integer;
begin
  select * into v_game from public.live_games where id = v_player.game_id;

  if v_game.mode = 'challenge' then
    if not (v_game.status = 'finished' or v_game.ends_at <= now() or (v_player.finished_at is not null and not v_game.test_mode)) then
      raise exception 'The review opens when your game is over.' using errcode = '42501';
    end if;
    v_last := v_player.current_index;
  else
    if v_game.status <> 'finished' then
      raise exception 'The review opens when your game is over.' using errcode = '42501';
    end if;
    v_last := v_game.current_index;
  end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'index', q.ord - 1,
             'text', q.value ->> 'text',
             'type', q.value ->> 'type',
             'options', q.value -> 'options',
             'select_all', public.live_select_all(q.value),
             'correct_indexes', to_jsonb(public.live_correct_indexes(q.value)),
             'picked', case when a.id is null then null
                            else to_jsonb(coalesce(a.option_indexes, array[a.option_index])) end,
             'is_correct', a.is_correct,
             'points', coalesce(a.points, 0),
             'explanation', q.value ->> 'explanation',
             'image_url', q.value ->> 'image_url',
             'answer_text', a.answer_text
           ) order by q.ord), '[]'::jsonb)
      from jsonb_array_elements(v_game.questions) with ordinality as q (value, ord)
      left join public.live_answers a
        on a.player_id = v_player.id and a.question_index = q.ord - 1
     where q.ord - 1 <= greatest(v_last, coalesce((select max(question_index) from public.live_answers where player_id = v_player.id), -1))
  );
end;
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
      'test_mode', v_game.test_mode,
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
               'text', a.answer_text,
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

revoke execute on function public.live_answer_key(text) from public, anon, authenticated;
revoke execute on function public.live_is_written(jsonb) from public, anon, authenticated;
revoke execute on function public.live_match_written(jsonb, text) from public, anon, authenticated;
revoke execute on function public.live_answer_points(public.live_games, jsonb, integer, integer) from public, anon, authenticated;
revoke execute on function public.live_record_answer(uuid, uuid, integer, integer, integer[], text) from public, anon, authenticated;
revoke execute on function public.submit_answer(uuid, uuid, integer, integer, integer[]) from public;
grant execute on function public.submit_answer(uuid, uuid, integer, integer, integer[]) to anon, authenticated;
revoke execute on function public.submit_written_answer(uuid, uuid, integer, text) from public;
grant execute on function public.submit_written_answer(uuid, uuid, integer, text) to anon, authenticated;
revoke execute on function public.host_mark_written(uuid, integer, text, boolean) from public, anon;
grant execute on function public.host_mark_written(uuid, integer, text, boolean) to authenticated;
revoke execute on function public.host_set_test_mode(uuid, boolean) from public, anon;
grant execute on function public.host_set_test_mode(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

-- Should show three rows: host_mark_written, host_set_test_mode and submit_written_answer.
select proname from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('host_mark_written', 'host_set_test_mode', 'submit_written_answer')
 order by 1;
