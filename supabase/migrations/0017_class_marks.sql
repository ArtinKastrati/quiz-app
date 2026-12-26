-- Quizzo: results entered by hand.
--
-- A teacher can add a paper or oral test to a class's gradebook, enter a
-- make-up result for a student who missed a quiz, and excuse an absence.
--
-- Needs 0001-0016. Safe to run more than once. Running an older migration
-- again puts older functions back: run this file after it.

create table if not exists public.class_tests (
  id         uuid primary key default gen_random_uuid(),
  class_id   uuid not null references public.classes (id) on delete cascade,
  title      text not null check (char_length(trim(title)) between 1 and 120),
  held_on    date not null,
  max_points numeric(6, 2) not null check (max_points > 0 and max_points <= 1000),
  created_at timestamptz not null default now()
);
create index if not exists class_tests_class_idx on public.class_tests (class_id);

-- One student's mark in a test, or in place of their result in a game.
-- No points: absent, with or without a reason.
create table if not exists public.class_marks (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.class_students (id) on delete cascade,
  test_id    uuid references public.class_tests (id) on delete cascade,
  game_id    uuid references public.live_games (id) on delete cascade,
  points     numeric(6, 2) check (points >= 0),
  -- Only for games: a make-up can be out of another number of points.
  max_points numeric(6, 2) check (max_points > 0 and max_points <= 1000),
  excused    boolean not null default false,
  check ((test_id is null) <> (game_id is null)),
  check (points is null or not excused),
  check (game_id is null or excused or (points is not null and max_points is not null and points <= max_points)),
  unique (student_id, test_id),
  unique (student_id, game_id)
);
create index if not exists class_marks_test_idx on public.class_marks (test_id);
create index if not exists class_marks_game_idx on public.class_marks (game_id);

-- Read through class_gradebook, written through the functions below.
alter table public.class_tests enable row level security;
alter table public.class_marks enable row level security;
revoke all on public.class_tests, public.class_marks from anon, authenticated;

-- Create or change a test with everyone's points.
-- p_marks: [{"student_id": uuid, "points": number or null, "excused": bool}].
-- Students left out have no mark in this test (they joined the class later).
create or replace function public.save_class_test(
  p_class_id uuid, p_test_id uuid, p_title text, p_held_on date, p_max_points numeric, p_marks jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.classes where id = p_class_id and user_id = auth.uid()) then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;
  if char_length(trim(coalesce(p_title, ''))) not between 1 and 120 then
    raise exception 'A test needs a title.' using errcode = '22023';
  end if;
  if p_held_on is null then
    raise exception 'A test needs a date.' using errcode = '22023';
  end if;
  if p_max_points is null or p_max_points <= 0 or p_max_points > 1000 then
    raise exception 'The maximum must be between 1 and 1000 points.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_marks) is distinct from 'array' then
    raise exception 'Invalid marks.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_marks) as t (m)
              where (m ->> 'points')::numeric < 0 or (m ->> 'points')::numeric > p_max_points) then
    raise exception 'Points must be between 0 and the maximum.' using errcode = '22023';
  end if;

  if p_test_id is null then
    insert into public.class_tests (class_id, title, held_on, max_points)
    values (p_class_id, trim(p_title), p_held_on, p_max_points) returning id into v_id;
  else
    update public.class_tests set title = trim(p_title), held_on = p_held_on, max_points = p_max_points
     where id = p_test_id and class_id = p_class_id returning id into v_id;
    if v_id is null then
      raise exception 'Test not found.' using errcode = 'P0002';
    end if;
    delete from public.class_marks where test_id = v_id;
  end if;

  insert into public.class_marks (student_id, test_id, points, excused)
  select distinct on (s.id) s.id, v_id, (m ->> 'points')::numeric,
         (m ->> 'points') is null and coalesce((m ->> 'excused')::boolean, false)
    from jsonb_array_elements(p_marks) as t (m)
    join public.class_students s on s.id::text = m ->> 'student_id' and s.class_id = p_class_id;
  return v_id;
end;
$$;

create or replace function public.delete_class_test(p_test_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.class_tests t
   using public.classes c
   where t.id = p_test_id and c.id = t.class_id and c.user_id = auth.uid();
  if not found then
    raise exception 'Test not found.' using errcode = 'P0002';
  end if;
end;
$$;

-- A student's mark in place of their result in a game. Without points and not
-- excused, the mark is removed and the game's own result counts again.
create or replace function public.set_class_mark(
  p_game_id uuid, p_student_id uuid, p_points numeric, p_max_points numeric, p_excused boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.live_games g
      join public.classes c on c.id = g.class_id and c.user_id = auth.uid()
      join public.class_students s on s.class_id = c.id and s.id = p_student_id
     where g.id = p_game_id and g.host_id = auth.uid()
  ) then
    raise exception 'Class not found.' using errcode = 'P0002';
  end if;

  if p_points is not null then
    if p_max_points is null or p_max_points <= 0 or p_max_points > 1000 then
      raise exception 'The maximum must be between 1 and 1000 points.' using errcode = '22023';
    end if;
    if p_points < 0 or p_points > p_max_points then
      raise exception 'Points must be between 0 and the maximum.' using errcode = '22023';
    end if;
  end if;

  delete from public.class_marks where game_id = p_game_id and student_id = p_student_id;
  if p_points is not null or coalesce(p_excused, false) then
    insert into public.class_marks (student_id, game_id, points, max_points, excused)
    values (p_student_id, p_game_id, p_points, case when p_points is not null then p_max_points end, p_points is null);
  end if;
end;
$$;

-- The gradebook also gets the tests and marks entered by hand.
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
       where g.class_id = v_class.id and g.host_id = v_class.user_id and p.student_id is not null),
    'tests', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', t.id, 'title', t.title, 'held_on', t.held_on, 'max_points', t.max_points
             ) order by t.held_on, t.created_at), '[]'::jsonb)
        from public.class_tests t where t.class_id = v_class.id),
    'marks', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'student_id', m.student_id, 'game_id', m.game_id, 'test_id', m.test_id,
               'points', m.points, 'max_points', m.max_points, 'excused', m.excused
             )), '[]'::jsonb)
        from public.class_marks m
        join public.class_students s on s.id = m.student_id
       where s.class_id = v_class.id)
  );
end;
$$;

revoke execute on function public.save_class_test(uuid, uuid, text, date, numeric, jsonb) from public, anon;
grant execute on function public.save_class_test(uuid, uuid, text, date, numeric, jsonb) to authenticated;
revoke execute on function public.delete_class_test(uuid) from public, anon;
grant execute on function public.delete_class_test(uuid) to authenticated;
revoke execute on function public.set_class_mark(uuid, uuid, numeric, numeric, boolean) from public, anon;
grant execute on function public.set_class_mark(uuid, uuid, numeric, numeric, boolean) to authenticated;
revoke execute on function public.class_gradebook(uuid) from public, anon;
grant execute on function public.class_gradebook(uuid) to authenticated;

notify pgrst, 'reload schema';

-- Should show three rows: delete_class_test, save_class_test and set_class_mark.
select proname from pg_proc
 where pronamespace = 'public'::regnamespace
   and proname in ('delete_class_test', 'save_class_test', 'set_class_mark')
 order by 1;
