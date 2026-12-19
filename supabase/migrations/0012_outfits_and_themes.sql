-- Quizzo: avatar outfits and game themes.
--
--  * set_avatar(): players dress up their animal (hat, glasses, neckwear,
--    background) when they join and while they play. An outfit is saved in
--    live_players.avatar as "<animal>~<4 characters>", one per slot.
--  * live_games.theme: 'classic', 'winter', or null for automatic (winter
--    during the holidays). The host picks it in the lobby.
--
-- player_state() is the version from 0011 with the theme added. Run after
-- 0011. Safe to run more than once.

alter table public.live_games add column if not exists theme text;
alter table public.live_games drop constraint if exists live_games_theme_check;
alter table public.live_games add constraint live_games_theme_check check (theme is null or theme in ('classic', 'winter'));

-- Change the player's own outfit. Returns the saved avatar.
create or replace function public.set_avatar(p_player_id uuid, p_token uuid, p_avatar text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_player public.live_players := public.live_require_player(p_player_id, p_token);
begin
  if p_avatar is null
     or not (split_part(p_avatar, '~', 1) = any (public.live_avatars()))
     or (p_avatar <> split_part(p_avatar, '~', 1)
         and substr(p_avatar, char_length(split_part(p_avatar, '~', 1)) + 1) !~ '^~[0-9a-z]{4}$') then
    raise exception 'That avatar is not available.' using errcode = '22023';
  end if;
  update public.live_players set avatar = p_avatar where id = v_player.id;
  return p_avatar;
end;
$$;

create or replace function public.host_set_theme(p_game_id uuid, p_theme text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if p_theme is not null and p_theme not in ('classic', 'winter') then
    raise exception 'Unknown theme.' using errcode = '22023';
  end if;
  update public.live_games set theme = p_theme where id = v_game.id;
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
    'theme', v_game.theme,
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

revoke execute on function public.set_avatar(uuid, uuid, text) from public;
grant execute on function public.set_avatar(uuid, uuid, text) to anon, authenticated;
revoke execute on function public.host_set_theme(uuid, text) from public;
revoke execute on function public.host_set_theme(uuid, text) from anon;
grant execute on function public.host_set_theme(uuid, text) to authenticated;

notify pgrst, 'reload schema';

-- Should show two rows: host_set_theme and set_avatar.
select proname from pg_proc where pronamespace = 'public'::regnamespace and proname in ('set_avatar', 'host_set_theme') order by 1;
