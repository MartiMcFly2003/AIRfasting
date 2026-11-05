-- The running fast lived in localStorage. That survives a refresh and a closed tab, which is
-- what it was built for, and nothing else: a fast begun on a phone was invisible on a laptop,
-- clearing site data ended it, and a lost or replaced phone lost a fast mid-way with no record
-- that it had ever started. For a fast that can run three days, the device is the wrong place
-- to keep it.
--
-- Four columns rather than a table: a person has at most one fast running, the row already
-- exists, and a one-row-per-user table is a join to say the same thing.
--
-- Deliberately not the same as fast_logs. A log is what happened; these say what is happening,
-- and the row is cleared the moment the fast ends and becomes a log.

alter table public.user_profiles add column if not exists active_fast_started_at timestamptz;
alter table public.user_profiles add column if not exists active_fast_type text;
alter table public.user_profiles add column if not exists active_fast_plan_id uuid;
-- Null is a real answer here: an open-ended fast has no goal, which the brief treats as a
-- choice rather than a missing value.
alter table public.user_profiles add column if not exists active_fast_goal_hours numeric;

-- Writable from the browser, unlike the billing columns locked in 20260930140000. This is the
-- person's own fasting data, the same as their track or cycle length: starting and stopping
-- happens in the app, and somebody mis-stating their own start time harms nobody but their own
-- history. RLS still confines each write to that person's row.
grant update (
  active_fast_started_at,
  active_fast_type,
  active_fast_plan_id,
  active_fast_goal_hours
) on public.user_profiles to authenticated;
