-- Quizzo: classes.
--
-- A class is a teacher's list of student names. When a game belongs to a
-- class, students pick their name instead of typing one, so their results can
-- be followed from quiz to quiz (class_gradebook).
--
-- Needs 0001-0015. Safe to run more than once. Running an older migration
-- again puts older functions back: run this file after it.

create table if not exists public.classes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists classes_user_idx on public.classes (user_id, created_at);

create table if not exists public.class_students (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);
create index if not exists class_students_class_idx on public.class_students (class_id);

alter table public.classes enable row level security;
alter table public.class_students enable row level security;

drop policy if exists "classes_select_own" on public.classes;
create policy "classes_select_own" on public.classes
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "classes_delete_own" on public.classes;
create policy "classes_delete_own" on public.classes
  for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists "class_students_select_own" on public.class_students;
create policy "class_students_select_own" on public.class_students
  for select to authenticated
  using (exists (select 1 from public.classes c where c.id = class_students.class_id and c.user_id = (select auth.uid())));

-- Everything else goes through save_class.
revoke all on public.classes, public.class_students from anon, authenticated;
grant select, delete on public.classes to authenticated;
grant select on public.class_students to authenticated;

-- Deleting a class or a student keeps the games and their reports.
alter table public.live_games add column if not exists class_id uuid references public.classes (id) on delete set null;
alter table public.live_players add column if not exists student_id uuid references public.class_students (id) on delete set null;
grant select (student_id) on public.live_players to authenticated;
create index if not exists live_games_class_idx on public.live_games (class_id);
create index if not exists live_players_student_idx on public.live_players (student_id);
create unique index if not exists live_players_game_student_idx on public.live_players (game_id, student_id);

-- Full names are longer than nicknames (join_game still cuts those at 20).
alter table public.live_players drop constraint if exists live_players_nickname_check;
alter table public.live_players add constraint live_players_nickname_check check (char_length(nickname) between 1 and 40);

-- Create or change a class. p_students: [{"id": uuid or null, "name": text}].
-- Students keep their id (and so their results) when they are renamed; the
-- ones left out are removed.
create or replace function public.save_class(p_class_id uuid, p_name text, p_students jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid  uuid := auth.uid();
  v_id   uuid;
  v_list jsonb;
begin
  if v_uid is null then
    raise exception 'You must be signed in to save a class.' using errcode = '28000';
  end if;
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 60 then
    raise exception 'A class needs a name.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_students) is distinct from 'array' then
    raise exception 'Invalid student list.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id', nullif(s ->> 'id', ''),
                                               'name', trim(regexp_replace(s ->> 'name', '[[:cntrl:][:space:]]+', ' ', 'g')))), '[]'::jsonb)
    into v_list
    from jsonb_array_elements(p_students) as t (s)
   where trim(regexp_replace(coalesce(s ->> 'name', ''), '[[:cntrl:][:space:]]+', ' ', 'g')) <> '';
  if jsonb_array_length(v_list) = 0 then
    raise exception 'A class needs at least one student.' using errcode = '22023';
  end if;
  if jsonb_array_length(v_list) > 100 then
    raise exception 'A class can have up to 100 students.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_list) as t (s) where char_length(s ->> 'name') > 40) then
    raise exception 'A student name can have up to 40 letters.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(v_list) as t (s) group by lower(s ->> 'name') having count(*) > 1) then
    raise exception 'Two students in the class have the same name.' using errcode = '22023';
  end if;

  if p_class_id is null then
    insert into public.classes (user_id, name) values (v_uid, trim(p_name)) returning id into v_id;
  else
    update public.classes set name = trim(p_name) where id = p_class_id and user_id = v_uid returning id into v_id;
    if v_id is null then
      raise exception 'Class not found.' using errcode = 'P0002';
    end if;
  end if;

  delete from public.class_students c
   where c.class_id = v_id
     and not exists (select 1 from jsonb_array_elements(v_list) as t (s) where s ->> 'id' = c.id::text);
  update public.class_students c set name = s ->> 'name'
    from jsonb_array_elements(v_list) as t (s)
   where c.class_id = v_id and s ->> 'id' = c.id::text;
  -- An id that is not in this class counts as a new student.
  insert into public.class_students (class_id, name)
  select v_id, s ->> 'name'
    from jsonb_array_elements(v_list) as t (s)
   where not exists (select 1 from public.class_students c where c.class_id = v_id and c.id::text = s ->> 'id');
  return v_id;
end;
$$;

-- Choose the class of a game (or none), before anyone joins.
create or replace function public.host_set_class(p_game_id uuid, p_class_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game public.live_games := public.live_require_host(p_game_id);
begin
  if v_game.status not in ('lobby', 'open') or exists (select 1 from public.live_players where game_id = v_game.id) then
    raise exception 'The class can only be changed before anyone joins.' using errcode = '22023';
  end if;
  if p_class_id is not null and not exists (select 1 from public.classes where id = p_class_id and user_id = v_game.host_id) then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;
  update public.live_games
     set class_id = p_class_id,
         random_names = random_names and p_class_id is null
   where id = v_game.id;
end;
$$;

-- The join screen also gets the class list.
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
                            'locked', v_game.locked, 'ends_at', v_game.ends_at, 'random_names', v_game.random_names and v_game.class_id is null,
                            'class_name', (select c.name from public.classes c where c.id = v_game.class_id),
                            -- Only someone with the code of an open game gets the names.
                            'students', case when v_game.class_id is null or v_game.locked then null else (
                              select coalesce(jsonb_agg(jsonb_build_object(
                                       'id', s.id, 'name', s.name,
                                       'taken', exists (select 1 from public.live_players p
                                                         where p.game_id = v_game.id and p.student_id = s.id)
                                     ) order by s.name), '[]'::jsonb)
                                from public.class_students s where s.class_id = v_game.class_id) end);
end;
$$;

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

  if v_game.class_id is not null then
    raise exception 'Pick your name from the class list.' using errcode = '22023';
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

-- Join a class game as one of its students.
create or replace function public.join_class_game(p_code text, p_student_id uuid, p_avatar text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_game   public.live_games;
  v_name   text;
  v_player public.live_players;
  v_avatar text := case when p_avatar = any (public.live_avatars()) then p_avatar else (public.live_avatars())[1] end;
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

  select s.name into v_name from public.class_students s where s.id = p_student_id and s.class_id = v_game.class_id;
  if v_name is null then
    raise exception 'Pick your name from the class list.' using errcode = '22023';
  end if;

  begin
    insert into public.live_players (game_id, nickname, avatar, student_id)
    values (v_game.id, v_name, v_avatar, p_student_id)
    returning * into v_player;
  exception when unique_violation then
    raise exception 'Someone already joined with this name. Tell your teacher.' using errcode = '23505';
  end;

  return jsonb_build_object('game_id', v_game.id, 'player_id', v_player.id,
                            'token', v_player.token, 'nickname', v_player.nickname,
                            'avatar', v_player.avatar);
end;
$$;

-- Every student's result in every game of the class.
create or replace function public.class_gradebook(p_class_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_class public.classes;
begin
  select * into v_class from public.classes where id = p_class_id and user_id = auth.uid();
  if not found then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'id', v_class.id,
    'name', v_class.name,
    'students', (
      select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'created_at', s.created_at) order by s.name), '[]'::jsonb)
        from public.class_students s where s.class_id = v_class.id),
    'games', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', g.id, 'quiz_title', g.quiz_title, 'created_at', g.created_at, 'mode', g.mode,
               'test_mode', g.test_mode,
               'open', g.status <> 'finished' and (g.mode = 'live' or g.ends_at > now()),
               'scored', (select count(*) from jsonb_array_elements(g.questions) with ordinality as q (value, ord)
                           where not public.live_is_poll(q.value)
                             and (g.mode = 'challenge' or q.ord - 1 <= g.current_index))
             ) order by g.created_at), '[]'::jsonb)
        from public.live_games g
       where g.class_id = v_class.id and g.host_id = v_class.user_id
         and exists (select 1 from public.live_players p where p.game_id = g.id)),
    'results', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'student_id', p.student_id, 'game_id', p.game_id, 'finished', p.finished_at is not null,
               'correct', (select count(*) from public.live_answers a where a.player_id = p.id and a.is_correct)
             )), '[]'::jsonb)
        from public.live_players p
        join public.live_games g on g.id = p.game_id
       where g.class_id = v_class.id and g.host_id = v_class.user_id and p.student_id is not null)
  );
end;
$$;

revoke execute on function public.save_class(uuid, text, jsonb) from public, anon;
grant execute on function public.save_class(uuid, text, jsonb) to authenticated;
revoke execute on function public.host_set_class(uuid, uuid) from public, anon;
grant execute on function public.host_set_class(uuid, uuid) to authenticated;
revoke execute on function public.class_gradebook(uuid) from public, anon;
grant execute on function public.class_gradebook(uuid) to authenticated;
revoke execute on function public.find_game(text) from public;
grant execute on function public.find_game(text) to anon, authenticated;
revoke execute on function public.join_game(text, text, text) from public;
grant execute on function public.join_game(text, text, text) to anon, authenticated;
revoke execute on function public.join_class_game(text, uuid, text) from public;
grant execute on function public.join_class_game(text, uuid, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- Should show four rows: class_gradebook, host_set_class, join_class_game and save_class.
select proname from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('class_gradebook', 'host_set_class', 'join_class_game', 'save_class')
 order by 1;
