-- A planned fast could not say whether it was the week's deep fast or a lighter support fast
-- hung off it, and the weekly rhythm needs the difference.
--
-- Protocol 3 derives the whole shape of a week from the plans in it: the deep-fast day, the
-- nourish day after it, and now the prep day before it. It had nothing to go on but "a plan
-- exists on this date", so planning a support fast on Wednesday promoted Wednesday to a second
-- deep-fast day, moved the nourish day to Thursday, and made "+ Add a 2nd deep-fast day"
-- impossible -- that action requires a week with exactly one, and the week now had two.
--
-- Defaulted true rather than left null, because true is what every existing row already means:
-- before this column there was no such thing as a support fast, so every plan ever made was a
-- fast in its own right. No backfill, and no behaviour changes for anybody until a support fast
-- is planned.
--
-- Meaningful only on the weekly rhythm. Protocols 1 and 2 hang their fasts off the cycle rather
-- than off each other, so every plan there is true and nothing reads it.
--
-- No column grant needed: the blanket insert/update grants were revoked on user_profiles only
-- (20260930140000_lock_billing_columns), and fast_plans is still governed by RLS alone -- a row
-- a person may write at all, they may write every column of.

alter table public.fast_plans
  add column if not exists is_deep_fast boolean not null default true;
