-- The calendar's first-run walkthrough needs somewhere to record that it has been shown.
--
-- Not localStorage: that is per browser, so the same woman gets the introduction again on her
-- laptop, and again after clearing site data, and never again on a phone she replaces. This
-- follows notifications_prompt_answered_at -- a nullable timestamp rather than a boolean, so
-- the row also says *when*, which is the difference between "she has seen it" and "she saw it
-- before the screen was redesigned" if the walkthrough is ever revised.

alter table public.user_profiles
  add column if not exists calendar_intro_seen_at timestamptz;

-- Written from the browser the moment she finishes or skips the walkthrough, so it needs an
-- explicit column privilege: the blanket update grant was revoked in
-- 20260930140000_lock_billing_columns, and a new column is locked until somebody decides it
-- should not be. See that migration for why.
grant insert (calendar_intro_seen_at) on public.user_profiles to authenticated;
grant update (calendar_intro_seen_at) on public.user_profiles to authenticated;
