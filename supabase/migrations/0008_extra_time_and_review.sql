-- Quizzo: extra time for the host, and an answer review for players.
--
--  * host_add_time: during a live question the host can give everyone more
--    time (by default 10 seconds, never more than the full time limit).
--  * player_review: once a player's game is over, they can go through every
--    question again with their answer and the correct one.
--
-- Run after 0007. Safe to run more than once.

-- ---------------------------------------------------------------------
-- More time for the current question
-- ---------------------------------------------------------------------
create or replace function public.host_add_time(p_game_id uuid, p_index integer, p_seconds integer default 10)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if p_seconds is null or p_seconds < 1 or p_seconds > 120 then
    raise exception 'Invalid amount of time.' using errcode = '22023';
  end if;
  -- Only while answering is open (not in the lead-in, not after the reveal).
  if v_game.mode <> 'live' or v_game.status <> 'question' or v_game.current_index <> p_index
     or clock_timestamp() < v_game.question_started_at then
    return;
  end if;
  -- Moving the start forward gives more time. It never moves past now, so a
  -- question never gets more than its full time limit.
  update public.live_games
     set question_started_at = least(question_started_at + make_interval(secs => p_seconds), clock_timestamp())
   where id = p_game_id;
end;
$$;

-- ---------------------------------------------------------------------
-- A player's own answers, after their game is over
-- ---------------------------------------------------------------------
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
             'points', coalesce(a.points, 0)
           ) order by q.ord), '[]'::jsonb)
      from jsonb_array_elements(v_game.questions) with ordinality as q (value, ord)
      left join public.live_answers a
        on a.player_id = v_player.id and a.question_index = q.ord - 1
     where q.ord - 1 <= greatest(v_last, coalesce((select max(question_index) from public.live_answers where player_id = v_player.id), -1))
  );
end;
$$;

revoke execute on function public.host_add_time(uuid, integer, integer) from public, anon;
grant execute on function public.host_add_time(uuid, integer, integer) to authenticated;
revoke execute on function public.player_review(uuid, uuid) from public;
grant execute on function public.player_review(uuid, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
