-- Quizzo: eight more characters for players (dragon, dinosaur, robot, alien,
-- ghost, shark, hedgehog and chick).
--
-- Needs 0011 and 0012. Safe to run more than once. Running 0011 again puts
-- the short list back: run this file after it.

-- The characters players can pick (keep in step with lib/avatars.ts).
create or replace function public.live_avatars()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['🦊', '🐼', '🐯', '🦁', '🐸', '🐵', '🐨', '🐰', '🐻', '🐶', '🐱', '🦄', '🐙', '🐢', '🦉', '🐧',
               '🐲', '🦖', '🤖', '👽', '👻', '🦈', '🦔', '🐥'];
$$;

revoke execute on function public.live_avatars() from public;
grant execute on function public.live_avatars() to anon, authenticated;

notify pgrst, 'reload schema';

-- Should show 24.
select array_length(public.live_avatars(), 1) as characters;
