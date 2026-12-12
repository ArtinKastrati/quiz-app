-- Quizzo: simpler live scoring.
--
-- A correct answer scores 1000 points when instant, falling to 500 at the
-- time limit. Double-points questions score twice that, so the most a
-- question can give is 1000 (or 2000 on double points). Answer streaks are
-- still counted and shown, but no longer add bonus points.
--
-- Safe to run more than once.

create or replace function public.live_points(p_response_ms integer, p_time_limit integer, p_streak integer)
returns integer
language sql
immutable
set search_path = ''
as $$
  select round(1000 * (1 - least(greatest(p_response_ms, 0), p_time_limit * 1000)::numeric / (p_time_limit * 1000) / 2))::integer;
$$;

revoke execute on function public.live_points(integer, integer, integer) from public;

notify pgrst, 'reload schema';
