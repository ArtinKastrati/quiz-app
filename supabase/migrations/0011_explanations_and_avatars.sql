-- Quizzo: explanations for questions, and player avatars.
--
--  * questions.explanation: an optional short text that says why the answer
--    is right. It is shown after the answer is revealed: on the host screen,
--    on the phone (challenges and the end-of-game review) and in solo play.
--    It is never sent to players before the reveal.
--  * live_players.avatar: an animal players pick when they join.
--
-- The functions below are the latest versions from 0005, 0008, 0009 and
-- 0010, with these fields added. Run after 0010. Safe to run more than once.

alter table public.questions add column if not exists explanation text;
alter table public.questions drop constraint if exists questions_explanation_check;
alter table public.questions add constraint questions_explanation_check
  check (explanation is null or char_length(explanation) <= 500);

alter table public.live_players add column if not exists avatar text;
alter table public.live_players drop constraint if exists live_players_avatar_check;
alter table public.live_players add constraint live_players_avatar_check
  check (avatar is null or char_length(avatar) <= 16);
-- Hosts read players column by column (never the token): allow the avatar.
grant select (avatar) on public.live_players to authenticated;

-- The animals players can pick (keep in step with lib/avatars.ts).
create or replace function public.live_avatars()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐨', '🐰', '🐻', '🐶', '🐱', '🦄', '🐙', '🐢', '🦉', '🐧'];
$$;

-- ---------------------------------------------------------------------
-- Quizzes: save, duplicate (now also copies tags), share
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

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, correct_answers,
                                select_all, position, time_limit, points, image_url, explanation)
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
         nullif(trim(coalesce(q ->> 'image_url', '')), ''),
         nullif(trim(coalesce(q ->> 'explanation', '')), '')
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

  insert into public.quizzes (user_id, title, description, tags)
  values (auth.uid(), left('Kopje e ' || v_quiz.title, 200), v_quiz.description, v_quiz.tags)
  returning id into v_id;

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, correct_answers,
                                select_all, position, time_limit, points, image_url, explanation)
  select v_id, question_text, question_type, options, correct_answer, correct_answers,
         select_all, position, time_limit, points, image_url, explanation
    from public.questions
   where quiz_id = v_quiz.id;

  return v_id;
end;
$$;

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
               'image_url', q.image_url,
               'time_limit', q.time_limit,
               'explanation', q.explanation
             ) order by q.position), '[]'::jsonb)
        from public.questions q
       where q.quiz_id = v_quiz.id));
end;
$$;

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
                                select_all, position, time_limit, points, image_url, explanation)
  select v_id, question_text, question_type, options, correct_answer, correct_answers,
         select_all, position, time_limit, points, image_url, explanation
    from public.questions
   where quiz_id = v_quiz.id;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Live games
-- ---------------------------------------------------------------------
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
           'image_url', q.image_url,
           'explanation', q.explanation) order by q.position)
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

-- join_game gets an avatar. The old two-argument version is removed so
-- calls are never ambiguous.
drop function if exists public.join_game(text, text);

create or replace function public.join_game(p_code text, p_nickname text, p_avatar text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game     public.live_games;
  v_nickname text := left(trim(regexp_replace(coalesce(p_nickname, ''), '[[:cntrl:]]|\s+', ' ', 'g')), 20);
  v_player   public.live_players;
  v_avatar   text := case when p_avatar = any (public.live_avatars()) then p_avatar
                          else (public.live_avatars())[1 + floor(random() * array_length(public.live_avatars(), 1))::int] end;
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

  if not v_game.random_names and char_length(trim(v_nickname)) = 0 then
    raise exception 'Please enter a nickname.' using errcode = '22023';
  end if;

  if (select count(*) from public.live_players where game_id = v_game.id) >= 300 then
    raise exception 'This game is full.' using errcode = '22023';
  end if;

  if v_game.random_names then
    -- Two players could draw the same name at the same moment: try again.
    for i in 1..5 loop
      begin
        insert into public.live_players (game_id, nickname, avatar) values (v_game.id, public.live_random_nickname(v_game.id), v_avatar)
        returning * into v_player;
        exit;
      exception when unique_violation then
        if i = 5 then raise; end if;
      end;
    end loop;
  else
    begin
      insert into public.live_players (game_id, nickname, avatar) values (v_game.id, trim(v_nickname), v_avatar)
      returning * into v_player;
    exception when unique_violation then
      raise exception 'That nickname is already taken. Try another one.' using errcode = '23505';
    end;
  end if;

  return jsonb_build_object('game_id', v_game.id, 'player_id', v_player.id,
                            'token', v_player.token, 'nickname', v_player.nickname,
                            'avatar', v_player.avatar);
end;
$$;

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
    'avatar', v_player.avatar,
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
        'correct_indexes', to_jsonb(v_correct),
        'explanation', v_question ->> 'explanation');
    end if;
  end if;

  if v_status = 'finished' then
    v_result := v_result || jsonb_build_object(
      'game_over', v_game.status = 'finished' or v_game.ends_at <= now(),
      'leaderboard', (
      select coalesce(jsonb_agg(jsonb_build_object('nickname', t.nickname, 'avatar', t.avatar, 'score', t.score, 'rank', t.rank) order by t.rank, t.nickname), '[]'::jsonb)
        from (select nickname, avatar, score, rank() over (order by score desc) as rank
                from public.live_players where game_id = v_game.id
               order by score desc limit 10) t));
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
    if not (v_game.status = 'finished' or v_game.ends_at <= now() or v_player.finished_at is not null) then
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
             'explanation', q.value ->> 'explanation'
           ) order by q.ord), '[]'::jsonb)
      from jsonb_array_elements(v_game.questions) with ordinality as q (value, ord)
      left join public.live_answers a
        on a.player_id = v_player.id and a.question_index = q.ord - 1
     where q.ord - 1 <= greatest(v_last, coalesce((select max(question_index) from public.live_answers where player_id = v_player.id), -1))
  );
end;
$$;

revoke execute on function public.live_avatars() from public;
grant execute on function public.live_avatars() to anon, authenticated;
revoke execute on function public.join_game(text, text, text) from public;
grant execute on function public.join_game(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
