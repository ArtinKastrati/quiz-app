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
-- Quiz App - live game reports and quiz duplication
-- Both functions run with the caller's rights (SECURITY INVOKER), so the
-- existing Row Level Security policies decide what the caller can see.
-- Run after 0002_live_games.sql. Safe to re-run.
-- =====================================================================

-- Summary of the signed-in host's live games, newest first.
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

-- Full report of one live game: players, per-question stats and every answer.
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
      'time_limit', v_game.time_limit,
      'created_at', v_game.created_at,
      'finished_at', v_game.finished_at,
      'questions_played', greatest(v_game.current_index + 1, 0)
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

-- Copy one of the caller's quizzes (with all questions). Returns the new id.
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

  insert into public.questions (quiz_id, question_text, question_type, options, correct_answer, position)
  select v_id, question_text, question_type, options, correct_answer, position
    from public.questions
   where quiz_id = v_quiz.id;

  return v_id;
end;
$$;

revoke execute on function public.host_game_history() from public, anon;
revoke execute on function public.host_game_report(uuid) from public, anon;
revoke execute on function public.duplicate_quiz(uuid) from public, anon;
grant execute on function public.host_game_history() to authenticated;
grant execute on function public.host_game_report(uuid) to authenticated;
grant execute on function public.duplicate_quiz(uuid) to authenticated;
