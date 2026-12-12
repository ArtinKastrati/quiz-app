-- Quizzo: play part of a quiz, and kid-safe random nicknames.
--
--  * host_set_question_count: in the lobby the host can play only N random
--    questions of the quiz (for example 10 out of a bank of 40). The full
--    list is kept, so the host can change the number or go back to all.
--  * host_set_random_names: players get a random friendly nickname
--    (e.g. "ShqiponjaTrim") instead of typing their own. Turning it on also
--    renames players who already joined.
--
-- Run after 0009. Safe to run more than once.

alter table public.live_games add column if not exists question_pool jsonb;
alter table public.live_games add column if not exists random_names boolean not null default false;

-- ---------------------------------------------------------------------
-- Play only some of the questions
-- ---------------------------------------------------------------------
create or replace function public.host_set_question_count(p_game_id uuid, p_count integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
  v_pool jsonb;
begin
  if v_game.mode <> 'live' or v_game.status <> 'lobby' then
    raise exception 'These settings can only be changed before the game starts.' using errcode = '22023';
  end if;
  if p_count is not null and p_count < 1 then
    raise exception 'Choose at least one question.' using errcode = '22023';
  end if;
  v_pool := coalesce(v_game.question_pool, v_game.questions);
  update public.live_games
     set question_pool = v_pool,
         questions = case
           when p_count is null or p_count >= jsonb_array_length(v_pool) then v_pool
           -- A random pick, kept in the quiz's own order.
           else (select jsonb_agg(t.value order by t.ord)
                   from (select q.value, q.ord
                           from jsonb_array_elements(v_pool) with ordinality as q (value, ord)
                          order by random()
                          limit p_count) t)
         end
   where id = p_game_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Random nicknames
-- ---------------------------------------------------------------------
create or replace function public.live_random_nickname(p_game_id uuid)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_first text[] := array['Shqiponja', 'Ylli', 'Rrufeja', 'Ariu', 'Delfini', 'Raketa', 'Luani', 'Dhelpra', 'Kometa', 'Bufi', 'Tigri', 'Flutura', 'Ujku', 'Pinguini', 'Panda', 'Breshka'];
  v_second text[] := array['Trim', 'Shpejtë', 'Zgjuar', 'Gaz', 'Fat', 'Fortë', 'Diell', 'Hënë', 'Shkëlqim', 'Kampion', 'Vrap', 'Zjarr', 'Yjor', 'Qetë', 'Guxim', 'Ëndërr'];
  v_name text;
begin
  for i in 1..60 loop
    v_name := v_first[1 + floor(random() * array_length(v_first, 1))::int]
           || v_second[1 + floor(random() * array_length(v_second, 1))::int];
    if i > 30 then
      v_name := left(v_name, 17) || (10 + floor(random() * 90))::int;
    end if;
    if not exists (select 1 from public.live_players where game_id = p_game_id and lower(nickname) = lower(v_name)) then
      return v_name;
    end if;
  end loop;
  return 'Lojtar' || (1000 + floor(random() * 9000))::int;
end;
$$;

create or replace function public.host_set_random_names(p_game_id uuid, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game   public.live_games := public.live_require_host(p_game_id);
  v_player record;
begin
  if v_game.status not in ('lobby', 'open') then
    raise exception 'These settings can only be changed before the game starts.' using errcode = '22023';
  end if;
  update public.live_games set random_names = coalesce(p_enabled, false) where id = p_game_id;
  if p_enabled and not v_game.random_names then
    for v_player in select id from public.live_players where game_id = p_game_id loop
      update public.live_players set nickname = public.live_random_nickname(p_game_id) where id = v_player.id;
    end loop;
  end if;
end;
$$;

-- The join screen needs to know whether to ask for a nickname.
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
                            'locked', v_game.locked, 'ends_at', v_game.ends_at, 'random_names', v_game.random_names);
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
        insert into public.live_players (game_id, nickname) values (v_game.id, public.live_random_nickname(v_game.id))
        returning * into v_player;
        exit;
      exception when unique_violation then
        if i = 5 then raise; end if;
      end;
    end loop;
  else
    begin
      insert into public.live_players (game_id, nickname) values (v_game.id, trim(v_nickname))
      returning * into v_player;
    exception when unique_violation then
      raise exception 'That nickname is already taken. Try another one.' using errcode = '23505';
    end;
  end if;

  return jsonb_build_object('game_id', v_game.id, 'player_id', v_player.id,
                            'token', v_player.token, 'nickname', v_player.nickname);
end;
$$;

revoke execute on function public.host_set_question_count(uuid, integer) from public, anon;
grant execute on function public.host_set_question_count(uuid, integer) to authenticated;
revoke execute on function public.host_set_random_names(uuid, boolean) from public, anon;
grant execute on function public.host_set_random_names(uuid, boolean) to authenticated;
revoke execute on function public.live_random_nickname(uuid) from public, anon, authenticated;
revoke execute on function public.find_game(text) from public;
grant execute on function public.find_game(text) to anon, authenticated;
revoke execute on function public.join_game(text, text) from public;
grant execute on function public.join_game(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
